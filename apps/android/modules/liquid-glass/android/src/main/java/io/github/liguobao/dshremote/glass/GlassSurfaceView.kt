package io.github.liguobao.dshremote.glass

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.os.Build
import android.view.MotionEvent
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Multi-tier optical liquid glass container view.
 *
 * - Tier 1 (API 33+ hwAccel): AGSL RuntimeShader refraction + adaptive tone mapping +
 *   directional specular rim + interactive touch glow + in-shader soft shadow.
 *   Large panels/composers/menus (>60,000 px^2) automatically split into 0.5x interior
 *   RenderNode + 1:1 full-resolution crisp rim/shadow pass.
 *   When `backdropActive == false` (overflow == 0), uses zero-sampling solid fast path.
 * - Tier 2 (API 31-32 hwAccel): Live RenderNode blur slice + translucent tint + rim stroke.
 * - Tier 3 (API 26-30 or software canvas): Lightweight translucent rounded surface + border.
 */
class GlassSurfaceView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext), GlassBackdropRegistry.GlassConsumer {

  companion object {
    private const val LARGE_PANEL_AREA_PX = 60_000f
  }

  private val density: Float = context.resources.displayMetrics.density
  private val hostLoc = IntArray(2)
  private val selfLoc = IntArray(2)

  private var backdropId: String = ""
  private var role: String = "chip"
  private var tier: Int = 1
  private var cornerRadiusDp: Float = 22f
  private var backdropActive: Boolean = false
  private var darkMode: Boolean = false
  private var tintColor: Int = Color.argb(180, 255, 255, 255)
  private var accentColor: Int = Color.argb(40, 77, 107, 254)
  private var canvasColor: Int = Color.rgb(248, 248, 248)
  private var borderColor: Int = Color.argb(64, 255, 255, 255)
  private var shadowPadDp: Float = 10f

  private val pressController = GlassPressController(this) {
    invalidate()
    (parent as? GlassGroupView)?.invalidate()
  }

  // API 31+ / 33+ cached hardware resources (allocated lazily, zero per-frame allocs).
  private var surfaceNode: RenderNode? = null
  private var interiorHalfNode: RenderNode? = null
  private var fullShader: RuntimeShader? = null
  private var interiorHalfShader: RuntimeShader? = null
  private var rimShadowShader: RuntimeShader? = null
  private val rimShadowPaint = Paint(Paint.ANTI_ALIAS_FLAG)

  // Tier 2 / Tier 3 fallback paints and paths.
  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val clipPath = Path()
  private val boundsRect = RectF()

  override val isSamplingBackdrop: Boolean
    get() = isAttachedToWindow &&
      visibility == VISIBLE &&
      tier < 3 &&
      backdropActive &&
      backdropId.isNotEmpty()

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

  fun getCornerRadiusPx(): Float {
    val maxR = min(width, height) * 0.5f
    return min(cornerRadiusDp * density, max(0f, maxR))
  }

  fun setBackdropId(nextId: String) {
    if (backdropId == nextId) return
    if (backdropId.isNotEmpty()) {
      GlassBackdropRegistry.unregisterConsumer(backdropId, this)
    }
    backdropId = nextId
    if (isAttachedToWindow && backdropId.isNotEmpty()) {
      GlassBackdropRegistry.registerConsumer(backdropId, this)
    }
    invalidate()
  }

  fun setRole(nextRole: String) {
    if (role == nextRole) return
    role = nextRole
    invalidate()
  }

  fun setTier(nextTier: Int) {
    val clamped = nextTier.coerceIn(1, 3)
    if (tier == clamped) return
    tier = clamped
    if (tier >= 3) releaseRenderNodes()
    GlassBackdropRegistry.notifyConsumerDemandChanged(backdropId)
    invalidate()
  }

  fun setCornerRadiusDp(radiusDp: Float) {
    if (cornerRadiusDp == radiusDp) return
    cornerRadiusDp = max(0f, radiusDp)
    invalidate()
  }

  fun setBackdropActive(active: Boolean) {
    if (backdropActive == active) return
    backdropActive = active
    GlassBackdropRegistry.notifyConsumerDemandChanged(backdropId)
    invalidate()
  }

  fun setInteractive(interactive: Boolean) {
    pressController.enabled = interactive
  }

  fun setReduceMotion(reduce: Boolean) {
    pressController.reduceMotion = reduce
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

  fun setAccentColor(color: Int) {
    if (accentColor == color) return
    accentColor = color
    invalidate()
  }

  fun setCanvasColor(color: Int) {
    if (canvasColor == color) return
    canvasColor = color
    invalidate()
  }

  fun setBorderColor(color: Int) {
    if (borderColor == color) return
    borderColor = color
    invalidate()
  }

  fun setShadowPadDp(padDp: Float) {
    val next = GlassMath.clamp(padDp, 0f, 24f)
    if (shadowPadDp == next) return
    shadowPadDp = next
    invalidate()
  }

  override fun onBackdropUpdated() {
    if (isSamplingBackdrop) {
      invalidate()
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (backdropId.isNotEmpty()) {
      GlassBackdropRegistry.registerConsumer(backdropId, this)
    }
  }

  override fun onDetachedFromWindow() {
    pressController.cancel()
    if (backdropId.isNotEmpty()) {
      GlassBackdropRegistry.unregisterConsumer(backdropId, this)
    }
    releaseRenderNodes()
    super.onDetachedFromWindow()
  }

  override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
    pressController.observeTouchEvent(ev)
    return super.dispatchTouchEvent(ev)
  }

  override fun onDraw(canvas: Canvas) {
    val w = width
    val h = height
    if (w <= 0 || h <= 0) return

    val effectiveTier = when {
      !canvas.isHardwareAccelerated -> 3
      tier == 1 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> 1
      tier <= 2 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> 2
      else -> 3
    }

    when (effectiveTier) {
      1 -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) drawTier1(canvas, w, h)
      2 -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) drawTier2(canvas, w, h)
      else -> drawTier3(canvas, w, h)
    }
  }

  private fun resolveBackdropHost(): GlassBackdropHostView? {
    if (!backdropActive || backdropId.isEmpty()) return null
    val host = GlassBackdropRegistry.getHost(backdropId) ?: return null
    if (host.containsDescendant(this)) return null
    return host
  }

  private fun isLargeRole(): Boolean = role == "composer" || role == "panel" || role == "menu"

  private fun computeHostOffset(host: GlassBackdropHostView): Pair<Float, Float> {
    host.getLocationInWindow(hostLoc)
    this.getLocationInWindow(selfLoc)
    return Pair((selfLoc[0] - hostLoc[0]).toFloat(), (selfLoc[1] - hostLoc[1]).toFloat())
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun drawTier1(canvas: Canvas, w: Int, h: Int) {
    val largeRole = isLargeRole()
    val useSplitHalfRes = largeRole && (w.toFloat() * h.toFloat() > LARGE_PANEL_AREA_PX)
    if (useSplitHalfRes) {
      drawTier1LargeSplit(canvas, w, h)
    } else {
      drawTier1Full(canvas, w, h, largeRole)
    }
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun drawTier1Full(canvas: Canvas, w: Int, h: Int, largeRole: Boolean) {
    val pad = (shadowPadDp * density).roundToInt()
    val totalW = w + pad * 2
    val totalH = h + pad * 2
    val node = surfaceNode ?: RenderNode("DshGlassSurface").also { surfaceNode = it }
    node.setPosition(0, 0, totalW, totalH)

    val host = resolveBackdropHost()
    var sampledBackdrop = false
    val rec = node.beginRecording(totalW, totalH)
    try {
      if (host != null) {
        val (offsetX, offsetY) = computeHostOffset(host)
        sampledBackdrop = host.drawBlurredBackdropInto(
          canvas = rec,
          useQuarterRes = largeRole,
          offsetInHostX = offsetX,
          offsetInHostY = offsetY,
          padLeft = pad.toFloat(),
          padTop = pad.toFloat(),
          outputScale = 1f,
        )
      }
      if (!sampledBackdrop) {
        rec.drawColor(canvasColor)
      }
    } finally {
      node.endRecording()
    }

    val shader = fullShader ?: GlassShaders.createSurfaceFullShader().also { fullShader = it }
    val radiusPx = getCornerRadiusPx()
    val bevelPx = (if (largeRole) 14f else 11f) * density
    val refractionPx = (if (largeRole) 5.5f else 7.5f) * density
    val chromaticPx = if (largeRole || !sampledBackdrop) 0f else 0.75f * density

    shader.setFloatUniform("resolution", totalW.toFloat(), totalH.toFloat())
    shader.setFloatUniform("contentSize", w.toFloat(), h.toFloat())
    shader.setFloatUniform("cornerRadius", radiusPx)
    shader.setFloatUniform("shadowPad", max(pad.toFloat(), 4f * density))
    shader.setFloatUniform("bevelWidth", bevelPx)
    shader.setFloatUniform("refractionStrength", refractionPx)
    shader.setFloatUniform("chromaticStrength", chromaticPx)
    shader.setFloatUniform("darkMode", if (darkMode) 1f else 0f)
    shader.setFloatUniform("roleLarge", if (largeRole) 1f else 0f)
    shader.setFloatUniform("solidFastPath", if (sampledBackdrop) 0f else 1f)
    shader.setFloatUniform("touchPos", pressController.touchX + pad, pressController.touchY + pad)
    shader.setFloatUniform("touchIntensity", pressController.touchIntensity)
    GlassShaders.setColorUniform4(shader, "tintColor", tintColor)
    GlassShaders.setColorUniform4(shader, "accentColor", accentColor)
    GlassShaders.setColorUniform4(shader, "canvasColor", canvasColor)
    GlassShaders.setColorUniform4(shader, "borderColor", borderColor)

    node.setRenderEffect(RenderEffect.createRuntimeShaderEffect(shader, "backdrop"))

    val saveCount = canvas.save()
    try {
      canvas.translate(-pad.toFloat(), -pad.toFloat())
      canvas.drawRenderNode(node)
    } finally {
      canvas.restoreToCount(saveCount)
    }
  }

  /**
   * Performance optimization for large panels (> 60,000 px^2):
   * renders interior refraction + tone mapping at 0.5x resolution (25% fragment count)
   * and composites a 1:1 full-resolution specular rim, touch glow, and soft outer shadow.
   */
  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun drawTier1LargeSplit(canvas: Canvas, w: Int, h: Int) {
    val halfW = max(1, (w * 0.5f).roundToInt())
    val halfH = max(1, (h * 0.5f).roundToInt())
    val interiorNode = interiorHalfNode ?: RenderNode("DshGlassInteriorHalf").also { interiorHalfNode = it }
    interiorNode.setPosition(0, 0, halfW, halfH)

    val host = resolveBackdropHost()
    var sampledBackdrop = false
    val rec = interiorNode.beginRecording(halfW, halfH)
    try {
      if (host != null) {
        val (offsetX, offsetY) = computeHostOffset(host)
        sampledBackdrop = host.drawBlurredBackdropInto(
          canvas = rec,
          useQuarterRes = true,
          offsetInHostX = offsetX,
          offsetInHostY = offsetY,
          padLeft = 0f,
          padTop = 0f,
          outputScale = 0.5f,
        )
      }
      if (!sampledBackdrop) {
        rec.drawColor(canvasColor)
      }
    } finally {
      interiorNode.endRecording()
    }

    val radiusPx = getCornerRadiusPx()
    val interiorShader = interiorHalfShader ?: GlassShaders.createPanelInteriorHalfShader().also { interiorHalfShader = it }
    interiorShader.setFloatUniform("resolution", halfW.toFloat(), halfH.toFloat())
    interiorShader.setFloatUniform("cornerRadius", radiusPx * 0.5f)
    interiorShader.setFloatUniform("bevelWidth", 7f * density)
    interiorShader.setFloatUniform("refractionStrength", 2.8f * density)
    interiorShader.setFloatUniform("darkMode", if (darkMode) 1f else 0f)
    interiorShader.setFloatUniform("solidFastPath", if (sampledBackdrop) 0f else 1f)
    GlassShaders.setColorUniform4(interiorShader, "tintColor", tintColor)
    GlassShaders.setColorUniform4(interiorShader, "canvasColor", canvasColor)
    interiorNode.setRenderEffect(RenderEffect.createRuntimeShaderEffect(interiorShader, "backdrop"))

    // 1. Draw 0.5x interior clipped cleanly at 1:1 rounded-rect bounds.
    boundsRect.set(0f, 0f, w.toFloat(), h.toFloat())
    clipPath.reset()
    clipPath.addRoundRect(boundsRect, radiusPx, radiusPx, Path.Direction.CW)
    val interiorSave = canvas.save()
    try {
      canvas.clipPath(clipPath)
      canvas.scale(w.toFloat() / halfW.toFloat(), h.toFloat() / halfH.toFloat())
      canvas.drawRenderNode(interiorNode)
    } finally {
      canvas.restoreToCount(interiorSave)
    }

    // 2. Draw 1:1 crisp specular rim, touch glow, and soft outer shadow (zero texture reads).
    val pad = (shadowPadDp * density).roundToInt()
    val totalW = w + pad * 2
    val totalH = h + pad * 2
    val rimShader = rimShadowShader ?: GlassShaders.createPanelRimShadowShader().also { rimShadowShader = it }
    rimShader.setFloatUniform("resolution", totalW.toFloat(), totalH.toFloat())
    rimShader.setFloatUniform("contentSize", w.toFloat(), h.toFloat())
    rimShader.setFloatUniform("cornerRadius", radiusPx)
    rimShader.setFloatUniform("shadowPad", max(pad.toFloat(), 4f * density))
    rimShader.setFloatUniform("darkMode", if (darkMode) 1f else 0f)
    rimShader.setFloatUniform("touchPos", pressController.touchX + pad, pressController.touchY + pad)
    rimShader.setFloatUniform("touchIntensity", pressController.touchIntensity)
    GlassShaders.setColorUniform4(rimShader, "accentColor", accentColor)
    GlassShaders.setColorUniform4(rimShader, "borderColor", borderColor)
    rimShadowPaint.shader = rimShader

    val rimSave = canvas.save()
    try {
      canvas.translate(-pad.toFloat(), -pad.toFloat())
      canvas.drawRect(0f, 0f, totalW.toFloat(), totalH.toFloat(), rimShadowPaint)
    } finally {
      canvas.restoreToCount(rimSave)
    }
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun drawTier2(canvas: Canvas, w: Int, h: Int) {
    val radiusPx = getCornerRadiusPx()
    boundsRect.set(0f, 0f, w.toFloat(), h.toFloat())
    clipPath.reset()
    clipPath.addRoundRect(boundsRect, radiusPx, radiusPx, Path.Direction.CW)

    val host = resolveBackdropHost()
    if (host != null) {
      val saveCount = canvas.save()
      try {
        canvas.clipPath(clipPath)
        val (offsetX, offsetY) = computeHostOffset(host)
        val drawn = host.drawBlurredBackdropInto(
          canvas = canvas,
          useQuarterRes = isLargeRole(),
          offsetInHostX = offsetX,
          offsetInHostY = offsetY,
          padLeft = 0f,
          padTop = 0f,
          outputScale = 1f,
        )
        if (!drawn) {
          fillPaint.color = canvasColor
          canvas.drawRoundRect(boundsRect, radiusPx, radiusPx, fillPaint)
        }
      } finally {
        canvas.restoreToCount(saveCount)
      }
    } else {
      fillPaint.color = canvasColor
      canvas.drawRoundRect(boundsRect, radiusPx, radiusPx, fillPaint)
    }

    // Translucent surface tint + subtle touch brighten.
    val baseAlpha = Color.alpha(tintColor)
    val glowBoost = (pressController.touchIntensity * 18f).roundToInt()
    fillPaint.color = Color.argb(
      min(255, baseAlpha + glowBoost),
      Color.red(tintColor),
      Color.green(tintColor),
      Color.blue(tintColor),
    )
    canvas.drawRoundRect(boundsRect, radiusPx, radiusPx, fillPaint)

    strokePaint.color = borderColor
    strokePaint.strokeWidth = max(1f, 0.75f * density)
    canvas.drawRoundRect(boundsRect, radiusPx, radiusPx, strokePaint)
  }

  private fun drawTier3(canvas: Canvas, w: Int, h: Int) {
    val radiusPx = getCornerRadiusPx()
    boundsRect.set(0f, 0f, w.toFloat(), h.toFloat())

    val boostAlpha = max(Color.alpha(tintColor), if (darkMode) 224 else 238)
    fillPaint.color = Color.argb(
      boostAlpha,
      Color.red(tintColor),
      Color.green(tintColor),
      Color.blue(tintColor),
    )
    canvas.drawRoundRect(boundsRect, radiusPx, radiusPx, fillPaint)

    strokePaint.color = borderColor
    strokePaint.strokeWidth = max(1f, 0.75f * density)
    canvas.drawRoundRect(boundsRect, radiusPx, radiusPx, strokePaint)
  }

  private fun releaseRenderNodes() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      surfaceNode?.discardDisplayList()
      interiorHalfNode?.discardDisplayList()
    }
    surfaceNode = null
    interiorHalfNode = null
  }
}
