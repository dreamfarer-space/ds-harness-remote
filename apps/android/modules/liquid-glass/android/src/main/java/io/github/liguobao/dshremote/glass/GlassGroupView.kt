package io.github.liguobao.dshremote.glass

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RuntimeShader
import android.os.Build
import android.view.View
import android.view.ViewGroup
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * Container for adjacent floating glass surfaces (e.g., TopBar chip groups or
 * bottom composer + jump-to-latest pill).
 *
 * On API 33+ Tier 1, renders a smooth-min metaball liquid meniscus connecting nearby
 * child [GlassSurfaceView] capsules as they approach or expand under spring press.
 */
class GlassGroupView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext) {

  private val density: Float = context.resources.displayMetrics.density
  private var tier: Int = 1
  private var mergeRadiusDp: Float = 14f
  private var darkMode: Boolean = false
  private var tintColor: Int = Color.argb(180, 255, 255, 255)
  private var borderColor: Int = Color.argb(64, 255, 255, 255)

  private var bridgeShader: RuntimeShader? = null
  private val bridgePaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val collectedSurfaces = ArrayList<GlassSurfaceView>(4)
  private val groupLoc = IntArray(2)
  private val childLoc = IntArray(2)

  init {
    setWillNotDraw(false)
    clipChildren = false
    clipToPadding = false
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(
      MeasureSpec.getSize(widthMeasureSpec),
      MeasureSpec.getSize(heightMeasureSpec),
    )
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    // React Native Yoga owns child layout; prevent LinearLayout from overwriting child frames.
  }

  fun setTier(nextTier: Int) {
    val clamped = nextTier.coerceIn(1, 3)
    if (tier == clamped) return
    tier = clamped
    invalidate()
  }

  fun setMergeRadiusDp(radiusDp: Float) {
    val next = GlassMath.clamp(radiusDp, 0f, 32f)
    if (mergeRadiusDp == next) return
    mergeRadiusDp = next
    invalidate()
  }

  fun setDarkMode(dark: Boolean) {
    if (darkMode == dark) return
    darkMode = dark
    invalidate()
  }

  fun setTintColor(color: Int) {
    if (tintColor == color) return
    tintColor = color
    invalidate()
  }

  fun setBorderColor(color: Int) {
    if (borderColor == color) return
    borderColor = color
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      tier != 1 ||
      !canvas.isHardwareAccelerated ||
      mergeRadiusDp <= 0.5f ||
      width <= 0 ||
      height <= 0
    ) {
      return
    }
    drawMetaballBridges(canvas)
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun drawMetaballBridges(canvas: Canvas) {
    collectedSurfaces.clear()
    collectSurfaces(this, depth = 0)
    if (collectedSurfaces.size < 2) return

    getLocationInWindow(groupLoc)
    val shader = bridgeShader ?: GlassShaders.createGroupMetaballShader().also { bridgeShader = it }

    val count = minOf(4, collectedSurfaces.size)
    val radii = FloatArray(4) { 0f }
    val rectNames = arrayOf("rect0", "rect1", "rect2", "rect3")

    for (i in 0 until 4) {
      if (i < count) {
        val surface = collectedSurfaces[i]
        surface.getLocationInWindow(childLoc)
        val scaledW = surface.width * surface.scaleX
        val scaledH = surface.height * surface.scaleY
        val cx = (childLoc[0] - groupLoc[0]) + scaledW * 0.5f
        val cy = (childLoc[1] - groupLoc[1]) + scaledH * 0.5f
        shader.setFloatUniform(rectNames[i], cx, cy, scaledW * 0.5f, scaledH * 0.5f)
        radii[i] = surface.getCornerRadiusPx() * minOf(surface.scaleX, surface.scaleY)
      } else {
        shader.setFloatUniform(rectNames[i], -10000f, -10000f, 1f, 1f)
      }
    }

    shader.setIntUniform("count", count)
    shader.setFloatUniform("smoothK", mergeRadiusDp * density)
    shader.setFloatUniform("darkMode", if (darkMode) 1f else 0f)
    shader.setFloatUniform("radii", radii[0], radii[1], radii[2], radii[3])
    GlassShaders.setColorUniform4(shader, "tintColor", tintColor)
    GlassShaders.setColorUniform4(shader, "borderColor", borderColor)

    bridgePaint.shader = shader
    canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bridgePaint)
  }

  private fun collectSurfaces(view: View, depth: Int) {
    if (collectedSurfaces.size >= 4 || depth > 4) return
    if (view !== this && view is GlassSurfaceView && view.visibility == VISIBLE && view.width > 0 && view.height > 0) {
      collectedSurfaces.add(view)
      return
    }
    if (view is ViewGroup) {
      for (i in 0 until view.childCount) {
        collectSurfaces(view.getChildAt(i), depth + 1)
        if (collectedSurfaces.size >= 4) return
      }
    }
  }
}
