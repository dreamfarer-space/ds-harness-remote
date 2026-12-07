package io.github.liguobao.dshremote.glass

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.roundToInt

/**
 * Zero-`saveLayer` multi-stop smoothstep edge feather band.
 *
 * Blends directly into the screen's canvas background color using a precomputed
 * 9-stop Hermite smoothstep gradient. When `overflowProgress <= 0.001` (e.g., list
 * resting at the newest message), skips drawing completely with zero overdraw.
 */
class GlassEdgeFeatherView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext) {

  private var edge: String = "bottom"
  private var baseColor: Int = Color.rgb(248, 248, 248)
  private var overflowProgress: Float = 0f
  private var maxOpacity: Float = 0.96f

  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private var gradientDirty: Boolean = true

  init {
    setWillNotDraw(false)
  }

  fun setEdge(nextEdge: String) {
    val normalized = if (nextEdge == "top") "top" else "bottom"
    if (edge == normalized) return
    edge = normalized
    gradientDirty = true
    invalidate()
  }

  fun setColor(color: Int) {
    if (baseColor == color) return
    baseColor = color
    gradientDirty = true
    invalidate()
  }

  fun setOverflowProgress(progress: Float) {
    val clamped = GlassMath.clamp(progress, 0f, 1f)
    if (kotlin.math.abs(overflowProgress - clamped) < 0.002f) return
    overflowProgress = clamped
    invalidate()
  }

  fun setMaxOpacity(opacity: Float) {
    val clamped = GlassMath.clamp(opacity, 0f, 1f)
    if (kotlin.math.abs(maxOpacity - clamped) < 0.002f) return
    maxOpacity = clamped
    gradientDirty = true
    invalidate()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    gradientDirty = true
  }

  override fun onDraw(canvas: Canvas) {
    val w = width
    val h = height
    if (w <= 0 || h <= 0 || overflowProgress <= 0.001f) {
      // Idle / zero-overflow fast skip: zero draw calls and zero grey wash.
      return
    }
    if (gradientDirty) {
      rebuildGradient(h.toFloat())
      gradientDirty = false
    }
    paint.alpha = (overflowProgress * 255f).roundToInt().coerceIn(0, 255)
    canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
  }

  private fun rebuildGradient(heightPx: Float) {
    val alphas = GlassMath.generateSmoothstepAlphas(stops = 9, maxAlpha = maxOpacity)
    val r = Color.red(baseColor)
    val g = Color.green(baseColor)
    val b = Color.blue(baseColor)
    val colors = IntArray(alphas.size) { idx ->
      Color.argb((alphas[idx] * 255f).roundToInt().coerceIn(0, 255), r, g, b)
    }
    val positions = FloatArray(alphas.size) { idx ->
      idx.toFloat() / (alphas.size - 1).toFloat()
    }
    // For bottom edge: transparent at top (y=0) -> canvas color at bottom (y=h).
    // For top edge: canvas color at top (y=0) -> transparent at bottom (y=h).
    val y0 = if (edge == "top") heightPx else 0f
    val y1 = if (edge == "top") 0f else heightPx
    paint.shader = LinearGradient(0f, y0, 0f, y1, colors, positions, Shader.TileMode.CLAMP)
  }
}
