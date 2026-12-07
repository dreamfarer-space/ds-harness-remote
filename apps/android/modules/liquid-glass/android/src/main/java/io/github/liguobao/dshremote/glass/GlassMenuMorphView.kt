package io.github.liguobao.dshremote.glass

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.view.animation.DecelerateInterpolator
import androidx.annotation.RequiresApi
import androidx.dynamicanimation.animation.FloatValueHolder
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Anchored liquid glass menu morph container.
 *
 * Morphs directly from an anchor button's capsule geometry to the menu card using
 * independent X/Y/Width/Height/CornerRadius physics [SpringAnimation]s (width blooms
 * slightly ahead of height for organic liquid unfurling), while menu children reveal
 * with a duration-eased opacity and blur-to-sharp transition (API 31+).
 */
class GlassMenuMorphView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext) {

  private val onMorphCloseComplete by EventDispatcher()
  private val density: Float = context.resources.displayMetrics.density

  private var openState: Boolean = false
  private var initializedGeometry: Boolean = false
  private var closingInFlight: Boolean = false
  private var pendingEndCallbacks: Int = 0

  private var anchorX: Float = 0f
  private var anchorY: Float = 0f
  private var anchorWidth: Float = 44f
  private var anchorHeight: Float = 44f
  private var targetX: Float = 0f
  private var targetY: Float = 0f
  private var targetWidth: Float = 240f
  private var targetHeight: Float = 220f
  private var anchorRadiusDp: Float = 22f
  private var targetRadiusDp: Float = 22f

  private var backdropId: String = ""
  private var tier: Int = 1
  private var reduceMotion: Boolean = false
  private var darkMode: Boolean = false
  private var tintColor: Int = Color.argb(215, 255, 255, 255)
  private var accentColor: Int = Color.argb(44, 77, 107, 254)
  private var canvasColor: Int = Color.rgb(248, 248, 248)
  private var borderColor: Int = Color.argb(72, 255, 255, 255)

  // Current animated morph geometry in px relative to this overlay's top-left.
  private var curX: Float = 0f
  private var curY: Float = 0f
  private var curW: Float = 44f
  private var curH: Float = 44f
  private var curRadiusPx: Float = 22f
  private var contentProgress: Float = 0f
  private var lastAppliedBlurPx: Float = -1f

  private val xHolder = FloatValueHolder(0f)
  private val yHolder = FloatValueHolder(0f)
  private val wHolder = FloatValueHolder(44f)
  private val hHolder = FloatValueHolder(44f)
  private val rHolder = FloatValueHolder(22f)

  // Independent spring stiffness/damping: width blooms slightly faster than height.
  private val xSpring = createSpring(xHolder, stiffness = 430f, damping = 0.80f) { curX = it }
  private val ySpring = createSpring(yHolder, stiffness = 400f, damping = 0.80f) { curY = it }
  private val wSpring = createSpring(wHolder, stiffness = 490f, damping = 0.74f) { curW = max(2f, it) }
  private val hSpring = createSpring(hHolder, stiffness = 360f, damping = 0.78f) { curH = max(2f, it) }
  private val rSpring = createSpring(rHolder, stiffness = 420f, damping = 0.84f) { curRadiusPx = max(0f, it) }

  private var contentAnimator: ValueAnimator? = null
  private val easeOut = DecelerateInterpolator()

  private var glassNode: RenderNode? = null
  private var fullShader: RuntimeShader? = null
  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val clipPath = Path()
  private val rectF = RectF()
  private val overlayLoc = IntArray(2)
  private val hostLoc = IntArray(2)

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

  private fun createSpring(
    holder: FloatValueHolder,
    stiffness: Float,
    damping: Float,
    setter: (Float) -> Unit,
  ): SpringAnimation = SpringAnimation(holder).apply {
    spring = SpringForce().apply {
      this.stiffness = stiffness
      this.dampingRatio = damping
    }
    minimumVisibleChange = 0.5f
    addUpdateListener { _, value, _ ->
      setter(value)
      invalidate()
    }
    addEndListener { _, canceled, _, _ ->
      if (!canceled && closingInFlight) {
        pendingEndCallbacks = max(0, pendingEndCallbacks - 1)
        if (pendingEndCallbacks == 0) {
          closingInFlight = false
          onMorphCloseComplete(emptyMap())
        }
      }
    }
  }

  fun setOpen(open: Boolean) {
    if (openState == open && initializedGeometry) return
    openState = open
    if (isAttachedToWindow) {
      applyMorphState(animate = true)
    }
  }

  fun setAnchorRect(x: Float, y: Float, w: Float, h: Float) {
    anchorX = x
    anchorY = y
    anchorWidth = max(16f, w)
    anchorHeight = max(16f, h)
  }

  fun setTargetRect(x: Float, y: Float, w: Float, h: Float) {
    targetX = x
    targetY = y
    targetWidth = max(60f, w)
    targetHeight = max(48f, h)
  }

  fun setAnchorRadiusDp(r: Float) {
    anchorRadiusDp = max(0f, r)
  }

  fun setTargetRadiusDp(r: Float) {
    targetRadiusDp = max(0f, r)
  }

  fun setBackdropId(id: String) {
    backdropId = id
    invalidate()
  }

  fun setTier(nextTier: Int) {
    tier = nextTier.coerceIn(1, 3)
    invalidate()
  }

  fun setReduceMotion(reduce: Boolean) {
    reduceMotion = reduce
  }

  fun setDarkMode(dark: Boolean) {
    darkMode = dark
    invalidate()
  }

  fun setTintColor(color: Int) {
    tintColor = color
    invalidate()
  }

  fun setAccentColor(color: Int) {
    accentColor = color
    invalidate()
  }

  fun setCanvasColor(color: Int) {
    canvasColor = color
    invalidate()
  }

  fun setBorderColor(color: Int) {
    borderColor = color
    invalidate()
  }

  fun onPropsUpdated() {
    if (!initializedGeometry && targetWidth > 0f && targetHeight > 0f) {
      snapToAnchor()
      initializedGeometry = true
      applyMorphState(animate = true)
    } else if (openState && initializedGeometry) {
      applyMorphState(animate = true)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (!initializedGeometry) {
      snapToAnchor()
      initializedGeometry = true
    }
    applyMorphState(animate = true)
  }

  override fun onDetachedFromWindow() {
    cancelAllAnimations()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      glassNode?.discardDisplayList()
    }
    glassNode = null
    super.onDetachedFromWindow()
  }

  private fun snapToAnchor() {
    val ax = anchorX * density
    val ay = anchorY * density
    val aw = anchorWidth * density
    val ah = anchorHeight * density
    val ar = anchorRadiusDp * density
    curX = ax
    curY = ay
    curW = aw
    curH = ah
    curRadiusPx = ar
    xHolder.value = ax
    yHolder.value = ay
    wHolder.value = aw
    hHolder.value = ah
    rHolder.value = ar
    contentProgress = 0f
    applyContentVisuals(0f)
  }

  private fun applyMorphState(animate: Boolean) {
    val destX = (if (openState) targetX else anchorX) * density
    val destY = (if (openState) targetY else anchorY) * density
    val destW = (if (openState) targetWidth else anchorWidth) * density
    val destH = (if (openState) targetHeight else anchorHeight) * density
    val destR = (if (openState) targetRadiusDp else anchorRadiusDp) * density

    if (!animate || reduceMotion) {
      cancelAllAnimations()
      curX = destX
      curY = destY
      curW = destW
      curH = destH
      curRadiusPx = destR
      xHolder.value = destX
      yHolder.value = destY
      wHolder.value = destW
      hHolder.value = destH
      rHolder.value = destR
      contentProgress = if (openState) 1f else 0f
      applyContentVisuals(contentProgress)
      invalidate()
      if (!openState) {
        closingInFlight = false
        post { onMorphCloseComplete(emptyMap()) }
      }
      return
    }

    closingInFlight = !openState
    pendingEndCallbacks = if (closingInFlight) 5 else 0

    // Tighter closing springs so dismissal feels immediate while melting back into the anchor.
    val stiffnessScale = if (openState) 1f else 1.32f
    xSpring.spring.stiffness = 430f * stiffnessScale
    ySpring.spring.stiffness = 400f * stiffnessScale
    wSpring.spring.stiffness = 490f * stiffnessScale
    hSpring.spring.stiffness = 360f * stiffnessScale
    rSpring.spring.stiffness = 420f * stiffnessScale

    xSpring.animateToFinalPosition(destX)
    ySpring.animateToFinalPosition(destY)
    wSpring.animateToFinalPosition(destW)
    hSpring.animateToFinalPosition(destH)
    rSpring.animateToFinalPosition(destR)

    contentAnimator?.cancel()
    val startP = contentProgress
    val targetP = if (openState) 1f else 0f
    contentAnimator = ValueAnimator.ofFloat(startP, targetP).apply {
      duration = if (openState) 210L else 120L
      interpolator = easeOut
      addUpdateListener { anim ->
        contentProgress = anim.animatedValue as Float
        applyContentVisuals(contentProgress)
        invalidate()
      }
      start()
    }
  }

  private fun applyContentVisuals(progress: Float) {
    val childAlpha = GlassMath.smoothstep(0.18f, 0.92f, progress)
    val rawBlurPx = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !reduceMotion && tier <= 2) {
      (1f - GlassMath.smoothstep(0.15f, 0.95f, progress)) * 7f * density
    } else {
      0f
    }
    val quantizedBlurPx = if (rawBlurPx > 0.75f) (rawBlurPx * 2f).roundToInt() * 0.5f else 0f
    val blurChanged = quantizedBlurPx != lastAppliedBlurPx
    if (blurChanged) {
      lastAppliedBlurPx = quantizedBlurPx
    }
    val sharedEffect = if (blurChanged && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && quantizedBlurPx > 0f) {
      RenderEffect.createBlurEffect(quantizedBlurPx, quantizedBlurPx, Shader.TileMode.CLAMP)
    } else {
      null
    }
    for (i in 0 until childCount) {
      val child = getChildAt(i)
      child.alpha = childAlpha
      if (blurChanged && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        child.setRenderEffect(sharedEffect)
      }
    }
  }

  private fun cancelAllAnimations() {
    xSpring.cancel()
    ySpring.cancel()
    wSpring.cancel()
    hSpring.cancel()
    rSpring.cancel()
    contentAnimator?.cancel()
    contentAnimator = null
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (curW <= 1f || curH <= 1f) return
    val clampedR = min(curRadiusPx, min(curW, curH) * 0.5f)

    // 1. Draw liquid glass morph card background.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && tier == 1 && canvas.isHardwareAccelerated) {
      drawMorphGlassTier1(canvas, clampedR)
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && tier <= 2 && canvas.isHardwareAccelerated) {
      drawMorphGlassTier2(canvas, clampedR)
    } else {
      drawMorphGlassTier3(canvas, clampedR)
    }

    // 2. Clip and align RN menu children into the morphing capsule.
    rectF.set(curX, curY, curX + curW, curY + curH)
    clipPath.reset()
    clipPath.addRoundRect(rectF, clampedR, clampedR, Path.Direction.CW)

    val targetPxW = max(1f, targetWidth * density)
    val targetPxH = max(1f, targetHeight * density)
    val sx = GlassMath.clamp(curW / targetPxW, 0.35f, 1.05f)
    val sy = GlassMath.clamp(curH / targetPxH, 0.35f, 1.05f)

    val save = canvas.save()
    try {
      canvas.clipPath(clipPath)
      canvas.translate(curX - targetX * density, curY - targetY * density)
      canvas.scale(sx, sy, targetX * density + targetPxW * 0.5f, targetY * density + targetPxH * 0.5f)
      super.dispatchDraw(canvas)
    } finally {
      canvas.restoreToCount(save)
    }
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun drawMorphGlassTier1(canvas: Canvas, radiusPx: Float) {
    val pad = (14f * density).roundToInt()
    val w = max(2, curW.roundToInt())
    val h = max(2, curH.roundToInt())
    val totalW = w + pad * 2
    val totalH = h + pad * 2

    val node = glassNode ?: RenderNode("DshGlassMenuMorph").also { glassNode = it }
    node.setPosition(0, 0, totalW, totalH)

    val rawHost = GlassBackdropRegistry.getHost(backdropId)
    val host = if (rawHost != null && !rawHost.containsDescendant(this)) rawHost else null
    var sampled = false
    val rec = node.beginRecording(totalW, totalH)
    try {
      if (host != null) {
        getLocationInWindow(overlayLoc)
        host.getLocationInWindow(hostLoc)
        val offsetX = (overlayLoc[0] - hostLoc[0]) + curX
        val offsetY = (overlayLoc[1] - hostLoc[1]) + curY
        sampled = host.drawBlurredBackdropInto(
          canvas = rec,
          useQuarterRes = true,
          offsetInHostX = offsetX,
          offsetInHostY = offsetY,
          padLeft = pad.toFloat(),
          padTop = pad.toFloat(),
          outputScale = 1f,
        )
      }
      if (!sampled) {
        rec.drawColor(canvasColor)
      }
    } finally {
      node.endRecording()
    }

    val shader = fullShader ?: GlassShaders.createSurfaceFullShader().also { fullShader = it }
    shader.setFloatUniform("resolution", totalW.toFloat(), totalH.toFloat())
    shader.setFloatUniform("contentSize", w.toFloat(), h.toFloat())
    shader.setFloatUniform("cornerRadius", radiusPx)
    shader.setFloatUniform("shadowPad", pad.toFloat())
    shader.setFloatUniform("bevelWidth", 14f * density)
    shader.setFloatUniform("refractionStrength", 6.5f * density)
    shader.setFloatUniform("chromaticStrength", 0f)
    shader.setFloatUniform("darkMode", if (darkMode) 1f else 0f)
    shader.setFloatUniform("roleLarge", 1f)
    shader.setFloatUniform("solidFastPath", if (sampled) 0f else 1f)
    shader.setFloatUniform("touchPos", totalW * 0.5f, totalH * 0.5f)
    shader.setFloatUniform("touchIntensity", 0f)
    GlassShaders.setColorUniform4(shader, "tintColor", tintColor)
    GlassShaders.setColorUniform4(shader, "accentColor", accentColor)
    GlassShaders.setColorUniform4(shader, "canvasColor", canvasColor)
    GlassShaders.setColorUniform4(shader, "borderColor", borderColor)

    node.setRenderEffect(RenderEffect.createRuntimeShaderEffect(shader, "backdrop"))

    val save = canvas.save()
    try {
      canvas.translate(curX - pad, curY - pad)
      canvas.drawRenderNode(node)
    } finally {
      canvas.restoreToCount(save)
    }
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun drawMorphGlassTier2(canvas: Canvas, radiusPx: Float) {
    rectF.set(curX, curY, curX + curW, curY + curH)
    clipPath.reset()
    clipPath.addRoundRect(rectF, radiusPx, radiusPx, Path.Direction.CW)

    val rawHost = GlassBackdropRegistry.getHost(backdropId)
    val host = if (rawHost != null && !rawHost.containsDescendant(this)) rawHost else null
    if (host != null) {
      val save = canvas.save()
      try {
        canvas.clipPath(clipPath)
        getLocationInWindow(overlayLoc)
        host.getLocationInWindow(hostLoc)
        val offsetX = (overlayLoc[0] - hostLoc[0]) + curX
        val offsetY = (overlayLoc[1] - hostLoc[1]) + curY
        val drawn = host.drawBlurredBackdropInto(
          canvas = canvas,
          useQuarterRes = true,
          offsetInHostX = offsetX,
          offsetInHostY = offsetY,
          padLeft = curX,
          padTop = curY,
          outputScale = 1f,
        )
        if (!drawn) {
          fillPaint.color = canvasColor
          canvas.drawRoundRect(rectF, radiusPx, radiusPx, fillPaint)
        }
      } finally {
        canvas.restoreToCount(save)
      }
    } else {
      fillPaint.color = canvasColor
      canvas.drawRoundRect(rectF, radiusPx, radiusPx, fillPaint)
    }

    fillPaint.color = tintColor
    canvas.drawRoundRect(rectF, radiusPx, radiusPx, fillPaint)
    strokePaint.color = borderColor
    strokePaint.strokeWidth = max(1f, 0.75f * density)
    canvas.drawRoundRect(rectF, radiusPx, radiusPx, strokePaint)
  }

  private fun drawMorphGlassTier3(canvas: Canvas, radiusPx: Float) {
    rectF.set(curX, curY, curX + curW, curY + curH)
    fillPaint.color = Color.argb(
      max(Color.alpha(tintColor), 235),
      Color.red(tintColor),
      Color.green(tintColor),
      Color.blue(tintColor),
    )
    canvas.drawRoundRect(rectF, radiusPx, radiusPx, fillPaint)
    strokePaint.color = borderColor
    strokePaint.strokeWidth = max(1f, 0.75f * density)
    canvas.drawRoundRect(rectF, radiusPx, radiusPx, strokePaint)
  }
}
