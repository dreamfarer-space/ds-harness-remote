# Keep Expo Module entry point and bridged ExpoView subclasses for R8 Full Mode.
-keep class io.github.liguobao.dshremote.glass.DshLiquidGlassModule {
  public <init>();
  public expo.modules.kotlin.modules.ModuleDefinitionData definition();
}

-keep class io.github.liguobao.dshremote.glass.GlassBackdropHostView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}
-keep class io.github.liguobao.dshremote.glass.GlassSurfaceView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}
-keep class io.github.liguobao.dshremote.glass.GlassGroupView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}
-keep class io.github.liguobao.dshremote.glass.GlassEdgeFeatherView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}
-keep class io.github.liguobao.dshremote.glass.GlassMenuMorphView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}
