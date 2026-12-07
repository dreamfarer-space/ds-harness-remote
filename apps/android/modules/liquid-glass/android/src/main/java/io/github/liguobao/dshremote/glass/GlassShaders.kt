package io.github.liguobao.dshremote.glass

import android.graphics.Color
import android.graphics.RuntimeShader
import android.os.Build
import androidx.annotation.RequiresApi

/**
 * Clean-room AGSL optical shaders (Android API 33+).
 *
 * All SDF geometry, refraction bevel falloff, luminance tone-mapping, specular rim,
 * soft in-shader shadows, and smooth-min metaball blending are written independently
 * from standard computer graphics math.
 */
@RequiresApi(Build.VERSION_CODES.TIRAMISU)
object GlassShaders {

  /**
   * Full-pass liquid glass surface shader.
   * Used for compact controls (chips, buttons) and full-res fallback panels.
   * Renders backdrop edge refraction, adaptive tone mapping, directional specular rim,
   * finger-tracking highlight glow, and soft outer contact shadow in a single pass.
   */
  const val SURFACE_FULL_AGSL: String = """
    uniform shader backdrop;
    uniform float2 resolution;
    uniform float2 contentSize;
    uniform float cornerRadius;
    uniform float shadowPad;
    uniform float bevelWidth;
    uniform float refractionStrength;
    uniform float chromaticStrength;
    uniform float darkMode;
    uniform float roleLarge;
    uniform float solidFastPath;
    uniform float2 touchPos;
    uniform float touchIntensity;
    uniform float4 tintColor;
    uniform float4 accentColor;
    uniform float4 canvasColor;
    uniform float4 borderColor;

    float sdSmoothRoundedBox(float2 p, float2 halfSize, float r) {
      float clampedR = min(r, min(halfSize.x, halfSize.y));
      float2 q = abs(p) - halfSize + float2(clampedR);
      float outer = length(max(q, float2(0.0)));
      float inner = min(max(q.x, q.y), 0.0);
      return outer + inner - clampedR;
    }

    float2 sdfNormal(float2 p, float2 halfSize, float r) {
      float eps = 1.0;
      float dx = sdSmoothRoundedBox(p + float2(eps, 0.0), halfSize, r)
               - sdSmoothRoundedBox(p - float2(eps, 0.0), halfSize, r);
      float dy = sdSmoothRoundedBox(p + float2(0.0, eps), halfSize, r)
               - sdSmoothRoundedBox(p - float2(0.0, eps), halfSize, r);
      float2 g = float2(dx, dy);
      float len = max(length(g), 1e-4);
      return g / len;
    }

    half3 adaptiveToneMap(half3 rgb, float isDark, float isLarge) {
      half luma = dot(rgb, half3(0.2126, 0.7152, 0.0722));
      half satBoost = half(mix(1.14, 1.06, isLarge));
      half3 sat = clamp(mix(half3(luma), rgb, satBoost), half3(0.0), half3(1.0));
      if (isDark > 0.5) {
        // Compress bright backdrop spikes in dark mode so light typography stays readable.
        half3 compressed = sat * half(0.72) + half3(0.045, 0.052, 0.068);
        return mix(compressed, clamp(compressed, half3(0.03), half3(0.32)), half(0.45 + 0.35 * isLarge));
      } else {
        // Gently lift deep shadows in light mode to avoid muddy grey glass.
        half3 lifted = mix(sat, half3(0.97, 0.98, 0.995), half(0.24 + 0.18 * isLarge));
        return clamp(lifted, half3(0.55), half3(1.0));
      }
    }

    half4 main(float2 fragCoord) {
      float2 center = resolution * 0.5;
      float2 halfSize = contentSize * 0.5;
      float2 p = fragCoord - center;
      float d = sdSmoothRoundedBox(p, halfSize, cornerRadius);

      // Soft outer shadow rendered in-shader to eliminate native elevation outline lag.
      if (d > 0.75) {
        float edgeDist = min(
          min(fragCoord.x, resolution.x - fragCoord.x),
          min(fragCoord.y, resolution.y - fragCoord.y)
        );
        float edgeTaper = smoothstep(0.0, max(shadowPad * 0.42, 4.0), edgeDist);
        float2 shadowOffset = float2(0.0, mix(2.5, 5.0, roleLarge));
        float dShadow = sdSmoothRoundedBox(p - shadowOffset, halfSize, cornerRadius);
        float spread = max(shadowPad * 0.36, 3.5);
        float ambientAlpha = exp(-max(d, 0.0) / (spread * 0.68)) * mix(0.065, 0.15, darkMode);
        float dropAlpha = exp(-max(dShadow, 0.0) / spread) * mix(0.085, 0.21, darkMode);
        float sa = clamp((ambientAlpha + dropAlpha) * edgeTaper, 0.0, 0.34);
        half3 shadowRgb = darkMode > 0.5 ? half3(0.0, 0.0, 0.0) : half3(0.07, 0.11, 0.18);
        return half4(shadowRgb * half(sa), half(sa));
      }

      float2 n = sdfNormal(p, halfSize, cornerRadius);
      float rim = smoothstep(-max(bevelWidth, 2.0), 0.0, d);
      float lensCurve = rim * rim;

      half3 baseRgb;
      if (solidFastPath > 0.5) {
        baseRgb = half3(canvasColor.rgb);
      } else {
        float2 refracted = fragCoord - n * (refractionStrength * lensCurve);
        float2 minCoord = float2(1.0);
        float2 maxCoord = max(resolution - float2(1.0), float2(1.0));
        float2 safeCoord = clamp(refracted, minCoord, maxCoord);
        half3 centerSample = backdrop.eval(safeCoord).rgb;

        float disp = chromaticStrength * lensCurve * (1.0 - roleLarge * 0.85);
        if (disp > 0.05) {
          float2 rCoord = clamp(safeCoord - n * disp, minCoord, maxCoord);
          float2 bCoord = clamp(safeCoord + n * disp, minCoord, maxCoord);
          baseRgb = half3(backdrop.eval(rCoord).r, centerSample.g, backdrop.eval(bCoord).b);
        } else {
          baseRgb = centerSample;
        }
      }

      half3 toned = adaptiveToneMap(baseRgb, darkMode, roleLarge);
      float tintMix = clamp(tintColor.a * mix(0.76, 1.0, roleLarge), 0.08, 0.92);
      half3 bodyRgb = mix(toned, half3(tintColor.rgb), half(tintMix));

      // Subtle vertical optical sheen across the glass face.
      float gradY = clamp(0.5 - p.y / max(contentSize.y, 1.0), 0.0, 1.0);
      half sheen = half(gradY * mix(0.06, 0.04, darkMode));
      bodyRgb = clamp(bodyRgb + half3(sheen), half3(0.0), half3(1.0));

      // Directional specular rim highlight + accent whisper.
      float edgeBand = exp(-abs(d) / max(1.35, bevelWidth * 0.14));
      float topLight = clamp(dot(n, normalize(float2(-0.35, -0.94))), 0.0, 1.0);
      float bottomBounce = clamp(dot(n, normalize(float2(0.28, 0.96))), 0.0, 1.0);
      float specular = edgeBand * (0.20 + 0.62 * topLight + 0.22 * bottomBounce);
      half3 rimHighlight = mix(
        half3(borderColor.rgb),
        half3(1.0, 1.0, 1.0),
        half(mix(0.68, 0.34, darkMode))
      );
      half rimStrength = half(specular * mix(0.52, 0.28, darkMode));
      bodyRgb = mix(bodyRgb, rimHighlight, clamp(rimStrength, half(0.0), half(0.75)));

      // Subtle theme accent tint along the bevel.
      bodyRgb = mix(bodyRgb, half3(accentColor.rgb), half(edgeBand * accentColor.a * 0.18));

      // Finger-tracking surface and rim glow during interactive press/drag.
      if (touchIntensity > 0.005) {
        float2 localTouch = touchPos - center;
        float glowRadius = max(min(contentSize.x, contentSize.y) * 0.72, 42.0);
        float distTouch = length(p - localTouch);
        float glow = exp(-(distTouch * distTouch) / (glowRadius * glowRadius)) * touchIntensity;
        half3 glowColor = mix(half3(1.0, 1.0, 1.0), half3(accentColor.rgb), half(0.24));
        bodyRgb = clamp(
          bodyRgb + glowColor * half(glow * mix(0.22, 0.16, darkMode) * (1.0 + edgeBand * 0.9)),
          half3(0.0),
          half3(1.0)
        );
      }

      // Anti-aliased boundary blended over the outer shadow tail.
      float mask = smoothstep(0.75, -0.75, d);
      float tailShadow = exp(-max(d, 0.0) / max(shadowPad * 0.45, 4.0)) * mix(0.11, 0.22, darkMode);
      half3 shadowRgb = darkMode > 0.5 ? half3(0.0) : half3(0.07, 0.11, 0.18);
      half outAlpha = half(clamp(mask + (1.0 - mask) * tailShadow, 0.0, 1.0));
      half3 outRgb = bodyRgb * half(mask) + shadowRgb * half((1.0 - mask) * tailShadow);
      return half4(outRgb, outAlpha);
    }
  """

  /**
   * 0.5x interior fill shader for large panels/composers/menus.
   * Performs backdrop edge refraction + adaptive tone mapping + tint at quarter pixel count.
   */
  const val PANEL_INTERIOR_HALF_AGSL: String = """
    uniform shader backdrop;
    uniform float2 resolution;
    uniform float cornerRadius;
    uniform float bevelWidth;
    uniform float refractionStrength;
    uniform float darkMode;
    uniform float solidFastPath;
    uniform float4 tintColor;
    uniform float4 canvasColor;

    float sdRoundedBox(float2 p, float2 halfSize, float r) {
      float clampedR = min(r, min(halfSize.x, halfSize.y));
      float2 q = abs(p) - halfSize + float2(clampedR);
      return length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0) - clampedR;
    }

    float2 sdfNormal(float2 p, float2 halfSize, float r) {
      float eps = 1.0;
      float dx = sdRoundedBox(p + float2(eps, 0.0), halfSize, r) - sdRoundedBox(p - float2(eps, 0.0), halfSize, r);
      float dy = sdRoundedBox(p + float2(0.0, eps), halfSize, r) - sdRoundedBox(p - float2(0.0, eps), halfSize, r);
      return float2(dx, dy) / max(length(float2(dx, dy)), 1e-4);
    }

    half4 main(float2 fragCoord) {
      float2 halfSize = resolution * 0.5;
      float2 p = fragCoord - halfSize;
      float d = sdRoundedBox(p, halfSize, cornerRadius);
      float2 n = sdfNormal(p, halfSize, cornerRadius);
      float rim = smoothstep(-max(bevelWidth, 1.5), 0.0, d);

      half3 baseRgb;
      if (solidFastPath > 0.5) {
        baseRgb = half3(canvasColor.rgb);
      } else {
        float2 sampleCoord = clamp(fragCoord - n * (refractionStrength * rim * rim), float2(1.0), max(resolution - float2(1.0), float2(1.0)));
        baseRgb = backdrop.eval(sampleCoord).rgb;
      }

      half luma = dot(baseRgb, half3(0.2126, 0.7152, 0.0722));
      half3 sat = clamp(mix(half3(luma), baseRgb, half(1.06)), half3(0.0), half3(1.0));
      half3 toned = darkMode > 0.5
        ? clamp(sat * half(0.70) + half3(0.048, 0.055, 0.072), half3(0.03), half3(0.30))
        : clamp(mix(sat, half3(0.97, 0.98, 0.995), half(0.38)), half3(0.60), half3(1.0));

      half3 bodyRgb = mix(toned, half3(tintColor.rgb), half(clamp(tintColor.a, 0.14, 0.92)));
      float gradY = clamp(0.5 - p.y / max(resolution.y, 1.0), 0.0, 1.0);
      bodyRgb = clamp(bodyRgb + half3(half(gradY * mix(0.05, 0.03, darkMode))), half3(0.0), half3(1.0));
      return half4(bodyRgb, half(1.0));
    }
  """

  /**
   * 1:1 full-resolution crisp rim, interactive touch glow, and soft outer shadow overlay
   * composited over the 0.5x panel interior. Zero backdrop texture sampling.
   */
  const val PANEL_RIM_SHADOW_AGSL: String = """
    uniform float2 resolution;
    uniform float2 contentSize;
    uniform float cornerRadius;
    uniform float shadowPad;
    uniform float darkMode;
    uniform float2 touchPos;
    uniform float touchIntensity;
    uniform float4 accentColor;
    uniform float4 borderColor;

    float sdRoundedBox(float2 p, float2 halfSize, float r) {
      float clampedR = min(r, min(halfSize.x, halfSize.y));
      float2 q = abs(p) - halfSize + float2(clampedR);
      return length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0) - clampedR;
    }

    float2 sdfNormal(float2 p, float2 halfSize, float r) {
      float eps = 1.0;
      float dx = sdRoundedBox(p + float2(eps, 0.0), halfSize, r) - sdRoundedBox(p - float2(eps, 0.0), halfSize, r);
      float dy = sdRoundedBox(p + float2(0.0, eps), halfSize, r) - sdRoundedBox(p - float2(0.0, eps), halfSize, r);
      return float2(dx, dy) / max(length(float2(dx, dy)), 1e-4);
    }

    half4 main(float2 fragCoord) {
      float2 center = resolution * 0.5;
      float2 halfSize = contentSize * 0.5;
      float2 p = fragCoord - center;
      float d = sdRoundedBox(p, halfSize, cornerRadius);

      if (d > 0.5) {
        float edgeDist = min(
          min(fragCoord.x, resolution.x - fragCoord.x),
          min(fragCoord.y, resolution.y - fragCoord.y)
        );
        float edgeTaper = smoothstep(0.0, max(shadowPad * 0.42, 4.0), edgeDist);
        float2 shadowOffset = float2(0.0, 4.5);
        float dShadow = sdRoundedBox(p - shadowOffset, halfSize, cornerRadius);
        float spread = max(shadowPad * 0.38, 4.0);
        float sa = clamp(
          (exp(-max(d, 0.0) / (spread * 0.68)) * mix(0.06, 0.14, darkMode)
          + exp(-max(dShadow, 0.0) / spread) * mix(0.08, 0.20, darkMode)) * edgeTaper,
          0.0,
          0.32
        );
        half3 shadowRgb = darkMode > 0.5 ? half3(0.0) : half3(0.07, 0.11, 0.18);
        return half4(shadowRgb * half(sa), half(sa));
      }

      float2 n = sdfNormal(p, halfSize, cornerRadius);
      float rimLine = exp(-abs(d) / 1.45);
      float topLight = clamp(dot(n, normalize(float2(-0.32, -0.95))), 0.0, 1.0);
      float bottomBounce = clamp(dot(n, normalize(float2(0.25, 0.97))), 0.0, 1.0);
      float rimAlpha = rimLine * (0.18 + 0.56 * topLight + 0.18 * bottomBounce) * mix(0.56, 0.30, darkMode);

      half3 rimColor = mix(half3(borderColor.rgb), half3(1.0), half(mix(0.65, 0.32, darkMode)));
      rimColor = mix(rimColor, half3(accentColor.rgb), half(accentColor.a * 0.16));

      float glowAlpha = 0.0;
      half3 glowColor = mix(half3(1.0), half3(accentColor.rgb), half(0.25));
      if (touchIntensity > 0.005) {
        float2 localTouch = touchPos - center;
        float glowRadius = max(min(contentSize.x, contentSize.y) * 0.78, 56.0);
        float distTouch = length(p - localTouch);
        glowAlpha = exp(-(distTouch * distTouch) / (glowRadius * glowRadius))
                  * touchIntensity * mix(0.18, 0.14, darkMode) * (1.0 + rimLine * 0.75);
      }

      float insideMask = smoothstep(0.5, -0.75, d);
      float totalAlpha = clamp((rimAlpha + glowAlpha) * insideMask, 0.0, 0.85);
      half3 outRgb = (rimColor * half(rimAlpha) + glowColor * half(glowAlpha)) * half(insideMask);
      return half4(outRgb, half(totalAlpha));
    }
  """

  /**
   * Smooth-min metaball liquid bridge shader for up to 4 sibling glass capsules in a [GlassGroupView].
   * Draws only the smooth liquid neck connecting nearby capsules without overdrawing their interiors.
   */
  const val GROUP_METABALL_BRIDGE_AGSL: String = """
    uniform int count;
    uniform float smoothK;
    uniform float darkMode;
    uniform float4 rect0;
    uniform float4 rect1;
    uniform float4 rect2;
    uniform float4 rect3;
    uniform float4 radii;
    uniform float4 tintColor;
    uniform float4 borderColor;

    float sdBox(float2 p, float4 r, float rad) {
      float2 c = r.xy;
      float2 hs = r.zw;
      float cr = min(rad, min(hs.x, hs.y));
      float2 q = abs(p - c) - hs + float2(cr);
      return length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0) - cr;
    }

    float sminCubic(float a, float b, float k) {
      float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
      return min(a, b) - h * h * h * k * (1.0 / 6.0);
    }

    half4 main(float2 fragCoord) {
      if (count < 2) return half4(0.0);
      float dHard = sdBox(fragCoord, rect0, radii.x);
      float dSmooth = dHard;

      float d1 = sdBox(fragCoord, rect1, radii.y);
      dHard = min(dHard, d1);
      dSmooth = sminCubic(dSmooth, d1, smoothK);

      if (count >= 3) {
        float d2 = sdBox(fragCoord, rect2, radii.z);
        dHard = min(dHard, d2);
        dSmooth = sminCubic(dSmooth, d2, smoothK);
      }
      if (count >= 4) {
        float d3 = sdBox(fragCoord, rect3, radii.w);
        dHard = min(dHard, d3);
        dSmooth = sminCubic(dSmooth, d3, smoothK);
      }

      // Render only the liquid meniscus outside hard capsules where smin pulls the surface together.
      float bridgeMask = smoothstep(0.75, -0.75, dSmooth) * smoothstep(-0.5, 1.5, dHard);
      if (bridgeMask <= 0.004) return half4(0.0);

      float edgeLine = exp(-abs(dSmooth) / 1.5);
      half3 fillRgb = mix(half3(tintColor.rgb), half3(borderColor.rgb), half(edgeLine * 0.45));
      float alpha = bridgeMask * clamp(tintColor.a * mix(0.82, 0.72, darkMode), 0.18, 0.78);
      return half4(fillRgb * half(alpha), half(alpha));
    }
  """

  fun createSurfaceFullShader(): RuntimeShader = RuntimeShader(SURFACE_FULL_AGSL)
  fun createPanelInteriorHalfShader(): RuntimeShader = RuntimeShader(PANEL_INTERIOR_HALF_AGSL)
  fun createPanelRimShadowShader(): RuntimeShader = RuntimeShader(PANEL_RIM_SHADOW_AGSL)
  fun createGroupMetaballShader(): RuntimeShader = RuntimeShader(GROUP_METABALL_BRIDGE_AGSL)

  fun setColorUniform4(shader: RuntimeShader, name: String, argb: Int) {
    shader.setFloatUniform(
      name,
      Color.red(argb) / 255f,
      Color.green(argb) / 255f,
      Color.blue(argb) / 255f,
      Color.alpha(argb) / 255f,
    )
  }
}
