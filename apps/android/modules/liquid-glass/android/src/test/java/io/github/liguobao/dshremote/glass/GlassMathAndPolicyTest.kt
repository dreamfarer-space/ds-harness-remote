package io.github.liguobao.dshremote.glass

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GlassMathAndPolicyTest {

  @Test
  fun classifyMaxTierFollowsAndroidApiBoundaries() {
    assertEquals(1, GlassMath.classifyMaxTier(apiLevel = 35, hardwareAccelerated = true))
    assertEquals(1, GlassMath.classifyMaxTier(apiLevel = 33, hardwareAccelerated = true))
    assertEquals(2, GlassMath.classifyMaxTier(apiLevel = 32, hardwareAccelerated = true))
    assertEquals(2, GlassMath.classifyMaxTier(apiLevel = 31, hardwareAccelerated = true))
    assertEquals(3, GlassMath.classifyMaxTier(apiLevel = 30, hardwareAccelerated = true))
    assertEquals(3, GlassMath.classifyMaxTier(apiLevel = 26, hardwareAccelerated = true))
    assertEquals(3, GlassMath.classifyMaxTier(apiLevel = 35, hardwareAccelerated = false))
  }

  @Test
  fun smoothstepAlphasAreMonotonicAndBounded() {
    val stops = GlassMath.generateSmoothstepAlphas(stops = 9, maxAlpha = 0.96f)
    assertEquals(9, stops.size)
    assertEquals(0f, stops.first(), 1e-5f)
    assertEquals(0.96f, stops.last(), 1e-5f)
    for (i in 1 until stops.size) {
      assertTrue("Expected non-decreasing stops at index $i", stops[i] >= stops[i - 1])
    }
  }

  @Test
  fun pressScaleAdaptsByAspectRatio() {
    val circle = GlassMath.computePressScale(44f, 44f)
    val mediumPill = GlassMath.computePressScale(120f, 44f)
    val wideComposer = GlassMath.computePressScale(360f, 52f)
    assertTrue("Circular pill expands visibly", circle > 1.05f && circle < 1.09f)
    assertTrue("Medium pill expands less than circle", mediumPill < circle && mediumPill > 1.02f)
    assertTrue("Wide composer stays restrained", wideComposer < mediumPill && wideComposer >= 1.012f)
  }

  @Test
  fun elasticOffsetAndStretchStaySafelyClamped() {
    val tiny = GlassMath.computeElasticOffset(10f, maxShiftPx = 12f, sensitivityPx = 100f)
    val extreme = GlassMath.computeElasticOffset(10_000f, maxShiftPx = 12f, sensitivityPx = 100f)
    assertTrue(tiny > 0f && tiny < 2f)
    assertTrue(extreme <= 12f && extreme > 11.9f)

    val stretch = GlassMath.computeDirectionalStretch(dxPx = 80f, dyPx = 0f, widthPx = 44f, heightPx = 44f)
    assertTrue(stretch.scaleX > 1f)
    assertTrue(stretch.scaleY < 1f)
  }

  @Test
  fun smoothMinCubicBlendsWithoutDiscontinuity() {
    val hardMin = minOf(4f, 6f)
    val blended = GlassMath.smoothMinCubic(4f, 6f, k = 12f)
    assertTrue("Smooth-min dips smoothly below hard min inside merge radius", blended < hardMin)
    assertEquals(4f, GlassMath.smoothMinCubic(4f, 20f, k = 12f), 1e-5f)
  }

  @Test
  fun clampMenuTargetKeepsCardWithinViewportMargins() {
    val topRight = GlassMath.clampMenuTarget(
      anchorX = 340f,
      anchorY = 48f,
      anchorW = 44f,
      anchorH = 44f,
      targetW = 240f,
      targetH = 260f,
      viewportW = 400f,
      viewportH = 840f,
      margin = 12f,
    )
    assertTrue(topRight.x >= 12f)
    assertTrue(topRight.x + topRight.width <= 388f)
    assertTrue(topRight.y >= 12f)
    assertTrue(topRight.y + topRight.height <= 828f)
  }
}
