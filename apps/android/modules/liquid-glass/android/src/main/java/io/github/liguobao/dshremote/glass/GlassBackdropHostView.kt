package io.github.liguobao.dshremote.glass

import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewParent
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Single-pass backdrop recording host.
 *
 * Records scrollable screen content once into a full-resolution [RenderNode] and
 * maintains a packed two-level downsampled blur atlas (0.5x for compact chips/pills
 * and 0.25x for larger panels/menus). When idle or when no floating consumer is
 * sampling (e.g., `overflow == 0`), bypasses offscreen blur passes completely.
 */
class GlassBackdropHostView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext) {

  private var backdropId: String = ""
  private var activeTier: Int = 1

  private var backdropDirty: Boolean = true
  private var hasRecordedFrame: Boolean = false
  private var isRecordingBackdrop: Boolean = false
  private var consumerNotifyScheduled: Boolean = false

  // Allocated lazily only on API 31+ when hardware-accelerated blur is active.
  private var backdropNode: RenderNode? = null
  private var halfBlurNode: RenderNode? = null
  private var quarterBlurNode: RenderNode? = null

  private var halfWidth: Int = 0
  private var halfHeight: Int = 0
  private var quarterWidth: Int = 0
  private var quarterHeight: Int = 0

  private val density: Float = context.resources.displayMetrics.density

  private val notifyConsumersRunnable = Runnable {
    consumerNotifyScheduled = false
    if (isAttachedToWindow && backdropId.isNotEmpty()) {
      GlassBackdropRegistry.notifyConsumers(backdropId)
    }
  }

  fun setBackdropId(nextId: String) {
    if (backdropId == nextId) return
    if (backdropId.isNotEmpty()) {
      GlassBackdropRegistry.unregisterHost(backdropId, this)
    }
    backdropId = nextId
    backdropDirty = true
    if (isAttachedToWindow && backdropId.isNotEmpty()) {
      GlassBackdropRegistry.registerHost(backdropId, this)
    }
  }

  fun setTier(tier: Int) {
    val clamped = tier.coerceIn(1, 3)
    if (activeTier == clamped) return
    activeTier = clamped
    backdropDirty = true
    if (activeTier >= 3) {
      releaseRenderNodes()
    }
    invalidate()
  }

  fun onConsumerDemandChanged() {
    if (!isAttachedToWindow) return
    if (GlassBackdropRegistry.hasActiveConsumer(backdropId) && (!hasRecordedFrame || backdropDirty)) {
      backdropDirty = true
      invalidate()
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (backdropId.isNotEmpty()) {
      GlassBackdropRegistry.registerHost(backdropId, this)
    }
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(notifyConsumersRunnable)
    consumerNotifyScheduled = false
    if (backdropId.isNotEmpty()) {
      GlassBackdropRegistry.unregisterHost(backdropId, this)
    }
    releaseRenderNodes()
    super.onDetachedFromWindow()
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

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    backdropDirty = true
    hasRecordedFrame = false
  }

  override fun onDescendantInvalidated(child: View, target: View) {
    super.onDescendantInvalidated(child, target)
    if (activeTier < 3 && GlassBackdropRegistry.hasActiveConsumer(backdropId)) {
      backdropDirty = true
    }
  }

  @Suppress("DEPRECATION")
  override fun invalidateChildInParent(location: IntArray?, dirty: android.graphics.Rect?): ViewParent? {
    if (activeTier < 3 && GlassBackdropRegistry.hasActiveConsumer(backdropId)) {
      backdropDirty = true
    }
    return super.invalidateChildInParent(location, dirty)
  }

  override fun dispatchDraw(canvas: Canvas) {
    val canCapture = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      canvas.isHardwareAccelerated &&
      activeTier < 3 &&
      width > 0 &&
      height > 0 &&
      backdropId.isNotEmpty() &&
      GlassBackdropRegistry.hasActiveConsumer(backdropId)

    if (!canCapture) {
      hasRecordedFrame = false
      super.dispatchDraw(canvas)
      return
    }

    dispatchDrawCaptured(canvas)
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun dispatchDrawCaptured(canvas: Canvas) {
    val node = backdropNode ?: RenderNode("DshGlassBackdrop").also { backdropNode = it }
    node.setPosition(0, 0, width, height)
    val recordingCanvas = node.beginRecording(width, height)
    isRecordingBackdrop = true
    try {
      super.dispatchDraw(recordingCanvas)
    } finally {
      isRecordingBackdrop = false
      node.endRecording()
    }
    canvas.drawRenderNode(node)
    hasRecordedFrame = true

    if (backdropDirty) {
      updateBlurAtlas(node)
      backdropDirty = false
      if (!consumerNotifyScheduled) {
        consumerNotifyScheduled = true
        postOnAnimation(notifyConsumersRunnable)
      }
    }
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun updateBlurAtlas(sourceNode: RenderNode) {
    // Cascaded low-res blur pyramid:
    // 1) Primary 0.25x node replays sourceNode ONCE (4x fewer pixels than 0.5x) for crisp small controls.
    // 2) Secondary 0.125x node downsamples the primary node as a single GPU quad (zero sourceNode replay)
    //    for deeper creamy frosted blur on large panels/composers/menus.
    val nextPrimaryW = max(1, (width * 0.25f).roundToInt())
    val nextPrimaryH = max(1, (height * 0.25f).roundToInt())
    val nextDeepW = max(1, (width * 0.125f).roundToInt())
    val nextDeepH = max(1, (height * 0.125f).roundToInt())

    val primaryNode = halfBlurNode ?: RenderNode("DshGlassBlurPrimary").also { halfBlurNode = it }
    if (halfWidth != nextPrimaryW || halfHeight != nextPrimaryH || !primaryNode.hasDisplayList()) {
      halfWidth = nextPrimaryW
      halfHeight = nextPrimaryH
      val radiusPrimaryPx = (10f * density * 0.25f).coerceIn(1.5f, 14f)
      primaryNode.setRenderEffect(
        RenderEffect.createBlurEffect(radiusPrimaryPx, radiusPrimaryPx, Shader.TileMode.CLAMP)
      )
    }
    primaryNode.setPosition(0, 0, halfWidth, halfHeight)
    // Re-recording the single scale+draw command guarantees HWUI damage propagation.
    val primaryCanvas = primaryNode.beginRecording(halfWidth, halfHeight)
    try {
      primaryCanvas.scale(halfWidth.toFloat() / width.toFloat(), halfHeight.toFloat() / height.toFloat())
      primaryCanvas.drawRenderNode(sourceNode)
    } finally {
      primaryNode.endRecording()
    }

    val deepNode = quarterBlurNode ?: RenderNode("DshGlassBlurDeep").also { quarterBlurNode = it }
    if (quarterWidth != nextDeepW || quarterHeight != nextDeepH || !deepNode.hasDisplayList()) {
      quarterWidth = nextDeepW
      quarterHeight = nextDeepH
      val radiusDeepPx = (14f * density * 0.125f).coerceIn(1.5f, 12f)
      deepNode.setRenderEffect(
        RenderEffect.createBlurEffect(radiusDeepPx, radiusDeepPx, Shader.TileMode.CLAMP)
      )
    }
    deepNode.setPosition(0, 0, quarterWidth, quarterHeight)
    val deepCanvas = deepNode.beginRecording(quarterWidth, quarterHeight)
    try {
      deepCanvas.scale(quarterWidth.toFloat() / halfWidth.toFloat(), quarterHeight.toFloat() / halfHeight.toFloat())
      deepCanvas.drawRenderNode(primaryNode)
    } finally {
      deepNode.endRecording()
    }
  }

  /**
   * Returns true if [view] is this host or a descendant of this host.
   * Descendants must never sample this host's RenderNode, or HWUI would hit a cyclic RenderNode graph.
   */
  fun containsDescendant(view: View): Boolean {
    var current: ViewParent? = view.parent
    if (view === this) return true
    while (current != null) {
      if (current === this) return true
      current = current.parent
    }
    return false
  }

  /**
   * Draws the packed downsampled blur atlas slice aligned to a consumer surface
   * at `[offsetX, offsetY]` relative to this host, with optional output [outputScale].
   */
  @RequiresApi(Build.VERSION_CODES.S)
  fun drawBlurredBackdropInto(
    canvas: Canvas,
    useQuarterRes: Boolean,
    offsetInHostX: Float,
    offsetInHostY: Float,
    padLeft: Float,
    padTop: Float,
    outputScale: Float = 1f,
  ): Boolean {
    if (isRecordingBackdrop || !hasRecordedFrame || width <= 0 || height <= 0) return false
    val atlasNode = if (useQuarterRes) quarterBlurNode else halfBlurNode
    val atlasW = if (useQuarterRes) quarterWidth else halfWidth
    val atlasH = if (useQuarterRes) quarterHeight else halfHeight
    if (atlasNode == null || !atlasNode.hasDisplayList() || atlasW <= 0 || atlasH <= 0) return false

    val saveCount = canvas.save()
    try {
      if (outputScale != 1f) {
        canvas.scale(outputScale, outputScale)
      }
      canvas.translate(padLeft - offsetInHostX, padTop - offsetInHostY)
      canvas.scale(width.toFloat() / atlasW.toFloat(), height.toFloat() / atlasH.toFloat())
      canvas.drawRenderNode(atlasNode)
    } finally {
      canvas.restoreToCount(saveCount)
    }
    return true
  }

  private fun releaseRenderNodes() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      backdropNode?.discardDisplayList()
      halfBlurNode?.discardDisplayList()
      quarterBlurNode?.discardDisplayList()
    }
    backdropNode = null
    halfBlurNode = null
    quarterBlurNode = null
    halfWidth = 0
    halfHeight = 0
    quarterWidth = 0
    quarterHeight = 0
    hasRecordedFrame = false
  }
}
