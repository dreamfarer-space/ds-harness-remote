package io.github.liguobao.dshremote.glass

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt
import kotlin.math.tanh

/**
 * Pure mathematical utilities for optical glass geometry, edge feathering,
 * spring press physics, and API tier classification.
 *
 * Designed from first principles (zero external shader/constant dependencies)
 * and kept free of Android runtime calls so JVM unit tests run directly.
 */
object GlassMath {
  data class StretchResult(val scaleX: Float, val scaleY: Float)
  data class PlacedRect(val x: Float, val y: Float, val width: Float, val height: Float)

  fun clamp(value: Float, minValue: Float, maxValue: Float): Float {
    if (!value.isFinite()) return minValue
    return max(minValue, min(maxValue, value))
  }

  /** Standard Hermite smoothstep interpolation in [0, 1]. */
  fun smoothstep(edge0: Float, edge1: Float, x: Float): Float {
    if (edge1 <= edge0) return if (x < edge0) 0f else 1f
    val t = clamp((x - edge0) / (edge1 - edge0), 0f, 1f)
    return t * t * (3f - 2f * t)
  }

  /**
   * Generates [stops] monotonically increasing smoothstep alpha multipliers
   * from 0.0 (transparent edge) to [maxAlpha] (opaque canvas blend).
   */
  fun generateSmoothstepAlphas(stops: Int = 9, maxAlpha: Float = 0.96f): FloatArray {
    val count = max(2, stops)
    val safeMax = clamp(maxAlpha, 0f, 1f)
    return FloatArray(count) { index ->
      val t = index.toFloat() / (count - 1).toFloat()
      smoothstep(0f, 1f, t) * safeMax
    }
  }

  /**
   * Aspect-ratio adaptive press expansion:
   * circular/square controls expand visibly (~1.065x), while elongated pills
   * and composer bars stay restrained (~1.015x-1.025x) so they never clip neighbors.
   */
  fun computePressScale(widthPx: Float, heightPx: Float, baseBoost: Float = 0.068f): Float {
    if (widthPx <= 0f || heightPx <= 0f) return 1f
    val aspect = max(widthPx, heightPx) / max(1f, min(widthPx, heightPx))
    val boost = clamp(baseBoost / sqrt(aspect), 0.012f, 0.085f)
    return 1f + boost
  }

  /**
   * Soft rubber-band displacement following finger drag using hyperbolic tangent
   * saturation so the glass capsule shifts subtly without detaching from layout.
   */
  fun computeElasticOffset(deltaPx: Float, maxShiftPx: Float, sensitivityPx: Float): Float {
    if (!deltaPx.isFinite() || maxShiftPx <= 0f || sensitivityPx <= 0f) return 0f
    return (maxShiftPx * tanh((deltaPx / sensitivityPx).toDouble())).toFloat()
  }

  /**
   * Subtle area-preserving directional stretch along the active drag vector.
   */
  fun computeDirectionalStretch(
    dxPx: Float,
    dyPx: Float,
    widthPx: Float,
    heightPx: Float,
    maxStretch: Float = 0.032f,
  ): StretchResult {
    if (widthPx <= 0f || heightPx <= 0f || maxStretch <= 0f) return StretchResult(1f, 1f)
    val aspect = max(widthPx, heightPx) / max(1f, min(widthPx, heightPx))
    val damp = clamp(1f / sqrt(aspect), 0.25f, 1f)
    val nx = clamp(abs(dxPx) / max(48f, widthPx), 0f, 1f)
    val ny = clamp(abs(dyPx) / max(48f, heightPx), 0f, 1f)
    val sx = 1f + (nx - ny * 0.45f) * maxStretch * damp
    val sy = 1f + (ny - nx * 0.45f) * maxStretch * damp
    return StretchResult(clamp(sx, 0.96f, 1.06f), clamp(sy, 0.96f, 1.06f))
  }

  /**
   * C2-continuous cubic polynomial smooth-min for metaball SDF blending
   * between adjacent glass controls.
   */
  fun smoothMinCubic(d1: Float, d2: Float, k: Float): Float {
    if (k <= 0f) return min(d1, d2)
    val h = max(k - abs(d1 - d2), 0f) / k
    return min(d1, d2) - h * h * h * k * (1f / 6f)
  }

  /**
   * Places an anchored morphing menu inside the viewport while preserving a
   * visual connection to [anchor].
   */
  fun clampMenuTarget(
    anchorX: Float,
    anchorY: Float,
    anchorW: Float,
    anchorH: Float,
    targetW: Float,
    targetH: Float,
    viewportW: Float,
    viewportH: Float,
    margin: Float,
  ): PlacedRect {
    val safeW = clamp(targetW, 120f, max(120f, viewportW - margin * 2f))
    val safeH = clamp(targetH, 80f, max(80f, viewportH - margin * 2f))
    val anchorCenterX = anchorX + anchorW * 0.5f
    val anchorCenterY = anchorY + anchorH * 0.5f

    val preferredX = if (anchorCenterX > viewportW * 0.5f) {
      anchorX + anchorW - safeW
    } else {
      anchorX
    }
    val preferredY = if (anchorCenterY > viewportH * 0.55f) {
      anchorY + anchorH - safeH
    } else {
      anchorY
    }

    val clampedX = clamp(preferredX, margin, max(margin, viewportW - margin - safeW))
    val clampedY = clamp(preferredY, margin, max(margin, viewportH - margin - safeH))
    return PlacedRect(clampedX, clampedY, safeW, safeH)
  }

  /**
   * Classifies the maximum supported Android Liquid Glass tier:
   * - Tier 1: API 33+ with hardware acceleration (AGSL RuntimeShader + RenderNode)
   * - Tier 2: API 31-32 with hardware acceleration (RenderEffect blur)
   * - Tier 3: API 26-30 or software rendering (translucent tinted surface)
   */
  fun classifyMaxTier(
    apiLevel: Int,
    hardwareAccelerated: Boolean,
  ): Int {
    if (!hardwareAccelerated) return 3
    return when {
      apiLevel >= 33 -> 1
      apiLevel >= 31 -> 2
      else -> 3
    }
  }
}
