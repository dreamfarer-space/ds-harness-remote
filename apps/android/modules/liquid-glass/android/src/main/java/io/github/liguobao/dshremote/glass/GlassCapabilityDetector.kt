package io.github.liguobao.dshremote.glass

import android.app.ActivityManager
import android.content.Context
import android.os.Build

/**
 * Probes runtime Android graphics capabilities to drive the 3-tier Liquid Glass
 * degradation policy exposed to React Native.
 */
object GlassCapabilityDetector {
  fun probe(context: Context?): Map<String, Any> {
    val apiLevel = Build.VERSION.SDK_INT
    val activityManager = context?.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
    val isLowRam = activityManager?.isLowRamDevice ?: false
    // Expo Activities run with hardware acceleration enabled by default on API 26+.
    // Individual views still verify Canvas.isHardwareAccelerated at draw time.
    val hardwareAccelerated = true
    val supportsRenderEffect = apiLevel >= Build.VERSION_CODES.S && hardwareAccelerated
    val supportsRuntimeShader = apiLevel >= Build.VERSION_CODES.TIRAMISU && hardwareAccelerated
    val maxTier = GlassMath.classifyMaxTier(apiLevel, hardwareAccelerated)

    return mapOf(
      "platform" to "android",
      "apiLevel" to apiLevel,
      "hardwareAccelerated" to hardwareAccelerated,
      "supportsRuntimeShader" to supportsRuntimeShader,
      "supportsRenderEffect" to supportsRenderEffect,
      "isLowRamDevice" to isLowRam,
      "maxTier" to maxTier,
    )
  }
}
