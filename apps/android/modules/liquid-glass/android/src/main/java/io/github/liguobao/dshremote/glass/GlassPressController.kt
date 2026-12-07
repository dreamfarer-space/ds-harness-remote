package io.github.liguobao.dshremote.glass

import android.animation.ValueAnimator
import android.view.MotionEvent
import android.view.View
import android.view.animation.DecelerateInterpolator
import androidx.dynamicanimation.animation.FloatValueHolder
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce

/**
 * Physics-based interactive glass press controller.
 *
 * Follows strict channel separation:
 * - Geometry (scaleX, scaleY, translationX, translationY): driven by [SpringAnimation].
 * - Surface/rim touch glow intensity: driven by smooth duration [ValueAnimator].
 *
 * Observes [MotionEvent] passively without consuming events so React Native
 * Pressable / TextInput gesture dispatch remains completely unaffected.
 */
class GlassPressController(
  private val targetView: View,
  private val onVisualStateChanged: () -> Unit,
) {
  var enabled: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      if (!value) resetImmediate()
    }

  var reduceMotion: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      if (value) resetGeometrySprings()
    }

  var touchX: Float = 0f
    private set
  var touchY: Float = 0f
    private set
  var touchIntensity: Float = 0f
    private set

  private var downX: Float = 0f
  private var downY: Float = 0f
  private var pressed: Boolean = false

  private val scaleXHolder = FloatValueHolder(1000f)
  private val scaleYHolder = FloatValueHolder(1000f)
  private val translateXHolder = FloatValueHolder(0f)
  private val translateYHolder = FloatValueHolder(0f)

  private val scaleXSpring = SpringAnimation(scaleXHolder).apply {
    spring = SpringForce(1000f).apply {
      stiffness = 520f
      dampingRatio = 0.62f
    }
    minimumVisibleChange = 1f
    addUpdateListener { _, value, _ ->
      targetView.scaleX = value / 1000f
      onVisualStateChanged()
    }
  }

  private val scaleYSpring = SpringAnimation(scaleYHolder).apply {
    spring = SpringForce(1000f).apply {
      stiffness = 520f
      dampingRatio = 0.62f
    }
    minimumVisibleChange = 1f
    addUpdateListener { _, value, _ ->
      targetView.scaleY = value / 1000f
      onVisualStateChanged()
    }
  }

  private val translateXSpring = SpringAnimation(translateXHolder).apply {
    spring = SpringForce(0f).apply {
      stiffness = 440f
      dampingRatio = 0.72f
    }
    minimumVisibleChange = 0.5f
    addUpdateListener { _, value, _ ->
      targetView.translationX = value
      onVisualStateChanged()
    }
  }

  private val translateYSpring = SpringAnimation(translateYHolder).apply {
    spring = SpringForce(0f).apply {
      stiffness = 440f
      dampingRatio = 0.72f
    }
    minimumVisibleChange = 0.5f
    addUpdateListener { _, value, _ ->
      targetView.translationY = value
      onVisualStateChanged()
    }
  }

  private var glowAnimator: ValueAnimator? = null
  private val glowInterpolator = DecelerateInterpolator()

  fun observeTouchEvent(event: MotionEvent) {
    if (!enabled) return
    val w = targetView.width.toFloat()
    val h = targetView.height.toFloat()
    if (w <= 0f || h <= 0f) return

    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        pressed = true
        downX = event.x
        downY = event.y
        touchX = event.x
        touchY = event.y
        animateGlow(1f, durationMs = if (reduceMotion) 90L else 130L)
        if (!reduceMotion) {
          val targetScale = GlassMath.computePressScale(w, h)
          animateScale(targetScale, targetScale)
          animateTranslation(0f, 0f)
        }
      }

      MotionEvent.ACTION_MOVE -> {
        if (!pressed) return
        touchX = event.x
        touchY = event.y
        onVisualStateChanged()
        if (!reduceMotion) {
          val dx = event.x - downX
          val dy = event.y - downY
          val density = targetView.resources.displayMetrics.density
          val maxShift = 4.5f * density
          val sensitivity = 42f * density
          val tx = GlassMath.computeElasticOffset(dx, maxShift, sensitivity)
          val ty = GlassMath.computeElasticOffset(dy, maxShift, sensitivity)
          val baseScale = GlassMath.computePressScale(w, h)
          val stretch = GlassMath.computeDirectionalStretch(dx, dy, w, h)
          animateScale(baseScale * stretch.scaleX, baseScale * stretch.scaleY)
          animateTranslation(tx, ty)
        }
      }

      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (!pressed) return
        pressed = false
        animateGlow(0f, durationMs = if (reduceMotion) 110L else 190L)
        if (!reduceMotion) {
          animateScale(1f, 1f)
          animateTranslation(0f, 0f)
        }
      }
    }
  }

  fun cancel() {
    scaleXSpring.cancel()
    scaleYSpring.cancel()
    translateXSpring.cancel()
    translateYSpring.cancel()
    glowAnimator?.cancel()
    glowAnimator = null
  }

  private fun resetGeometrySprings() {
    scaleXSpring.cancel()
    scaleYSpring.cancel()
    translateXSpring.cancel()
    translateYSpring.cancel()
    scaleXHolder.value = 1000f
    scaleYHolder.value = 1000f
    translateXHolder.value = 0f
    translateYHolder.value = 0f
    targetView.scaleX = 1f
    targetView.scaleY = 1f
    targetView.translationX = 0f
    targetView.translationY = 0f
  }

  private fun resetImmediate() {
    pressed = false
    resetGeometrySprings()
    glowAnimator?.cancel()
    glowAnimator = null
    touchIntensity = 0f
    onVisualStateChanged()
  }

  private fun animateScale(sx: Float, sy: Float) {
    scaleXSpring.animateToFinalPosition(sx * 1000f)
    scaleYSpring.animateToFinalPosition(sy * 1000f)
  }

  private fun animateTranslation(tx: Float, ty: Float) {
    translateXSpring.animateToFinalPosition(tx)
    translateYSpring.animateToFinalPosition(ty)
  }

  private fun animateGlow(target: Float, durationMs: Long) {
    glowAnimator?.cancel()
    val start = touchIntensity
    if (kotlin.math.abs(start - target) < 0.001f) {
      touchIntensity = target
      onVisualStateChanged()
      return
    }
    glowAnimator = ValueAnimator.ofFloat(start, target).apply {
      duration = durationMs
      interpolator = glowInterpolator
      addUpdateListener { anim ->
        touchIntensity = anim.animatedValue as Float
        onVisualStateChanged()
      }
      start()
    }
  }
}
