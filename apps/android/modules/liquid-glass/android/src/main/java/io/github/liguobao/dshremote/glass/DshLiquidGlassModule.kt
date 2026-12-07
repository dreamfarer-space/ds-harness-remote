package io.github.liguobao.dshremote.glass

import android.graphics.Color
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Expo Module exposing DSH Remote's Android Liquid Glass optical primitives
 * and runtime hardware capability probe to React Native.
 */
class DshLiquidGlassModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DshLiquidGlass")

    Function("getCapabilities") {
      GlassCapabilityDetector.probe(appContext.reactContext)
    }

    View(GlassBackdropHostView::class) {
      Name("DshGlassBackdropHostView")

      Prop("backdropId") { view: GlassBackdropHostView, backdropId: String? ->
        view.setBackdropId(backdropId.orEmpty())
      }

      Prop("tier") { view: GlassBackdropHostView, tier: Int? ->
        view.setTier(tier ?: 1)
      }
    }

    View(GlassSurfaceView::class) {
      Name("DshGlassSurfaceView")

      Prop("backdropId") { view: GlassSurfaceView, backdropId: String? ->
        view.setBackdropId(backdropId.orEmpty())
      }

      Prop("surfaceRole") { view: GlassSurfaceView, role: String? ->
        view.setRole(role ?: "chip")
      }

      Prop("tier") { view: GlassSurfaceView, tier: Int? ->
        view.setTier(tier ?: 1)
      }

      Prop("cornerRadius") { view: GlassSurfaceView, radiusDp: Float? ->
        view.setCornerRadiusDp(radiusDp ?: 22f)
      }

      Prop("backdropActive") { view: GlassSurfaceView, active: Boolean? ->
        view.setBackdropActive(active ?: false)
      }

      Prop("interactive") { view: GlassSurfaceView, interactive: Boolean? ->
        view.setInteractive(interactive ?: false)
      }

      Prop("reduceMotion") { view: GlassSurfaceView, reduce: Boolean? ->
        view.setReduceMotion(reduce ?: false)
      }

      Prop("darkMode") { view: GlassSurfaceView, dark: Boolean? ->
        view.setDarkMode(dark ?: false)
      }

      Prop("tintColor") { view: GlassSurfaceView, color: Int? ->
        view.setTintColor(color ?: Color.argb(180, 255, 255, 255))
      }

      Prop("accentColor") { view: GlassSurfaceView, color: Int? ->
        view.setAccentColor(color ?: Color.argb(40, 77, 107, 254))
      }

      Prop("canvasColor") { view: GlassSurfaceView, color: Int? ->
        view.setCanvasColor(color ?: Color.rgb(248, 248, 248))
      }

      Prop("borderColor") { view: GlassSurfaceView, color: Int? ->
        view.setBorderColor(color ?: Color.argb(64, 255, 255, 255))
      }

      Prop("shadowPad") { view: GlassSurfaceView, padDp: Float? ->
        view.setShadowPadDp(padDp ?: 10f)
      }
    }

    View(GlassGroupView::class) {
      Name("DshGlassGroupView")

      Prop("tier") { view: GlassGroupView, tier: Int? ->
        view.setTier(tier ?: 1)
      }

      Prop("mergeRadius") { view: GlassGroupView, radiusDp: Float? ->
        view.setMergeRadiusDp(radiusDp ?: 14f)
      }

      Prop("darkMode") { view: GlassGroupView, dark: Boolean? ->
        view.setDarkMode(dark ?: false)
      }

      Prop("tintColor") { view: GlassGroupView, color: Int? ->
        view.setTintColor(color ?: Color.argb(180, 255, 255, 255))
      }

      Prop("borderColor") { view: GlassGroupView, color: Int? ->
        view.setBorderColor(color ?: Color.argb(64, 255, 255, 255))
      }
    }

    View(GlassEdgeFeatherView::class) {
      Name("DshGlassEdgeFeatherView")

      Prop("edge") { view: GlassEdgeFeatherView, edge: String? ->
        view.setEdge(edge ?: "bottom")
      }

      Prop("color") { view: GlassEdgeFeatherView, color: Int? ->
        view.setColor(color ?: Color.rgb(248, 248, 248))
      }

      Prop("overflowProgress") { view: GlassEdgeFeatherView, progress: Float? ->
        view.setOverflowProgress(progress ?: 0f)
      }

      Prop("maxOpacity") { view: GlassEdgeFeatherView, opacity: Float? ->
        view.setMaxOpacity(opacity ?: 0.96f)
      }
    }

    View(GlassMenuMorphView::class) {
      Name("DshGlassMenuMorphView")

      Events("onMorphCloseComplete")

      Prop("open") { view: GlassMenuMorphView, open: Boolean? ->
        view.setOpen(open ?: false)
      }

      Prop("anchorRect") { view: GlassMenuMorphView, rect: Map<String, Double>? ->
        if (rect != null) {
          view.setAnchorRect(
            (rect["x"] ?: 0.0).toFloat(),
            (rect["y"] ?: 0.0).toFloat(),
            (rect["width"] ?: 44.0).toFloat(),
            (rect["height"] ?: 44.0).toFloat(),
          )
        }
      }

      Prop("targetRect") { view: GlassMenuMorphView, rect: Map<String, Double>? ->
        if (rect != null) {
          view.setTargetRect(
            (rect["x"] ?: 0.0).toFloat(),
            (rect["y"] ?: 0.0).toFloat(),
            (rect["width"] ?: 240.0).toFloat(),
            (rect["height"] ?: 220.0).toFloat(),
          )
        }
      }

      Prop("anchorRadius") { view: GlassMenuMorphView, radiusDp: Float? ->
        view.setAnchorRadiusDp(radiusDp ?: 22f)
      }

      Prop("targetRadius") { view: GlassMenuMorphView, radiusDp: Float? ->
        view.setTargetRadiusDp(radiusDp ?: 22f)
      }

      Prop("backdropId") { view: GlassMenuMorphView, id: String? ->
        view.setBackdropId(id.orEmpty())
      }

      Prop("tier") { view: GlassMenuMorphView, tier: Int? ->
        view.setTier(tier ?: 1)
      }

      Prop("reduceMotion") { view: GlassMenuMorphView, reduce: Boolean? ->
        view.setReduceMotion(reduce ?: false)
      }

      Prop("darkMode") { view: GlassMenuMorphView, dark: Boolean? ->
        view.setDarkMode(dark ?: false)
      }

      Prop("tintColor") { view: GlassMenuMorphView, color: Int? ->
        view.setTintColor(color ?: Color.argb(215, 255, 255, 255))
      }

      Prop("accentColor") { view: GlassMenuMorphView, color: Int? ->
        view.setAccentColor(color ?: Color.argb(44, 77, 107, 254))
      }

      Prop("canvasColor") { view: GlassMenuMorphView, color: Int? ->
        view.setCanvasColor(color ?: Color.rgb(248, 248, 248))
      }

      Prop("borderColor") { view: GlassMenuMorphView, color: Int? ->
        view.setBorderColor(color ?: Color.argb(72, 255, 255, 255))
      }

      OnViewDidUpdateProps { view: GlassMenuMorphView ->
        view.onPropsUpdated()
      }
    }
  }
}
