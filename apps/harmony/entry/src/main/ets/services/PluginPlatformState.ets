import {
  DeclarativeUiDocument,
  DeclarativeUiNode,
  PluginCatalogSummary,
  PluginManifest,
  PluginPlatformClient,
  PluginPlatformError,
  PluginUiActionRequest,
  PluginUiActionResult,
  resolvePluginCatalogFromCapabilities,
  sortPluginManifests,
} from '../net/PluginPlatform';

export class PluginScreenFrame {
  screenId: string = 'home';
  params: Record<string, Object> | undefined = undefined;
}

export class PluginPlatformState {
  supported: boolean = false;
  hostDeviceId: string = '';
  generation: number = 0;
  catalog: PluginCatalogSummary = new PluginCatalogSummary();
  catalogLoading: boolean = false;
  catalogError: string = '';

  activePlugin: PluginManifest | undefined = undefined;
  screenStack: PluginScreenFrame[] = [];
  activeDocument: DeclarativeUiDocument | undefined = undefined;
  documentLoading: boolean = false;
  documentError: string = '';
  inFlightActionId: string = '';
  toastMessage: string = '';
  toastTone: string = 'info';
  pendingHarnessSessionId: string = '';

  private client: PluginPlatformClient | undefined = undefined;
  private onChange: () => void = () => {};
  private screenSeq: number = 0;
  private actionSeq: number = 0;

  setOnChange(listener: () => void): void {
    this.onChange = listener;
  }

  private emit(): void {
    this.onChange();
  }

  attachConnection(
    generation: number,
    hostDeviceId: string,
    capabilities: string[],
    initialCatalog: PluginCatalogSummary | undefined,
    client: PluginPlatformClient | undefined,
  ): void {
    this.disposeClient();
    this.resetPluginView();
    this.generation = generation;
    this.hostDeviceId = hostDeviceId;
    const resolved = resolvePluginCatalogFromCapabilities(capabilities, initialCatalog);
    this.supported = resolved.supported;
    this.catalog = resolved.catalog;
    this.catalogLoading = false;
    this.catalogError = '';
    this.client = resolved.supported ? client : undefined;
    this.emit();
  }

  detachConnection(): void {
    this.disposeClient();
    this.generation++;
    this.hostDeviceId = '';
    this.supported = false;
    this.catalog = new PluginCatalogSummary();
    this.catalogLoading = false;
    this.catalogError = '';
    this.resetPluginView();
    this.emit();
  }

  private disposeClient(): void {
    const previous = this.client;
    this.client = undefined;
    if (previous !== undefined) {
      previous.dispose();
    }
  }

  private resetPluginView(): void {
    this.screenSeq++;
    this.actionSeq++;
    this.activePlugin = undefined;
    this.screenStack = [];
    this.activeDocument = undefined;
    this.documentLoading = false;
    this.documentError = '';
    this.inFlightActionId = '';
    this.toastMessage = '';
    this.toastTone = 'info';
    this.pendingHarnessSessionId = '';
  }

  sortedPlugins(): PluginManifest[] {
    return sortPluginManifests(this.catalog.plugins);
  }

  async refreshCatalog(): Promise<boolean> {
    if (!this.supported || this.client === undefined) {
      return false;
    }
    const gen = this.generation;
    const client = this.client;
    this.catalogLoading = true;
    this.catalogError = '';
    this.emit();
    try {
      const next = await client.listCatalog();
      if (gen !== this.generation || this.client !== client) {
        return false;
      }
      this.catalog = next;
      this.catalogLoading = false;
      this.emit();
      return true;
    } catch (error) {
      if (gen !== this.generation || this.client !== client) {
        return false;
      }
      this.catalogLoading = false;
      this.catalogError = error instanceof Error ? error.message : 'Failed to refresh plugin catalog.';
      this.emit();
      return false;
    }
  }

  /**
   * Opens a plugin from the unified App Center.
   * Non-`ready` plugins are strictly blocked from issuing UI RPCs (read-only status guidance only).
   */
  async openPlugin(plugin: PluginManifest): Promise<boolean> {
    if (plugin.status !== 'ready') {
      this.documentError = plugin.statusReason || 'Plugin is not enabled on this Host.';
      this.emit();
      return false;
    }
    if (!this.supported || this.client === undefined) {
      this.documentError = 'Host does not support plugin.platform.v1.';
      this.emit();
      return false;
    }
    this.screenSeq++;
    this.actionSeq++;
    this.activePlugin = plugin;
    const frame = new PluginScreenFrame();
    frame.screenId = plugin.entryScreenId || 'home';
    this.screenStack = [frame];
    this.activeDocument = undefined;
    this.documentError = '';
    this.inFlightActionId = '';
    this.toastMessage = '';
    this.emit();
    return this.loadCurrentScreen();
  }

  closePlugin(): void {
    this.resetPluginView();
    this.emit();
  }

  canGoBack(): boolean {
    return this.screenStack.length > 1;
  }

  async goBack(): Promise<boolean> {
    if (this.screenStack.length <= 1) {
      this.closePlugin();
      return true;
    }
    this.actionSeq++;
    this.inFlightActionId = '';
    this.screenStack = this.screenStack.slice(0, this.screenStack.length - 1);
    this.emit();
    return this.loadCurrentScreen();
  }

  async refreshDocument(): Promise<boolean> {
    return this.loadCurrentScreen();
  }

  clearToast(): void {
    this.toastMessage = '';
    this.emit();
  }

  consumePendingHarnessSession(): string {
    const id = this.pendingHarnessSessionId;
    this.pendingHarnessSessionId = '';
    if (id.length > 0) {
      this.emit();
    }
    return id;
  }

  private async loadCurrentScreen(): Promise<boolean> {
    const plugin = this.activePlugin;
    const client = this.client;
    if (plugin === undefined || client === undefined || this.screenStack.length === 0) {
      return false;
    }
    const frame = this.screenStack[this.screenStack.length - 1];
    const gen = this.generation;
    const reqSeq = ++this.screenSeq;
    const pluginId = plugin.pluginId;
    const screenId = frame.screenId;
    this.documentLoading = true;
    this.documentError = '';
    this.emit();
    try {
      const doc = await client.describeUi(pluginId, screenId, frame.params);
      if (
        gen !== this.generation
        || reqSeq !== this.screenSeq
        || this.client !== client
        || this.activePlugin?.pluginId !== pluginId
      ) {
        return false;
      }
      this.activeDocument = doc;
      this.documentLoading = false;
      this.emit();
      return true;
    } catch (error) {
      if (
        gen !== this.generation
        || reqSeq !== this.screenSeq
        || this.client !== client
        || this.activePlugin?.pluginId !== pluginId
      ) {
        return false;
      }
      this.documentLoading = false;
      this.documentError = error instanceof Error ? error.message : 'Failed to load plugin screen.';
      this.emit();
      return false;
    }
  }

  async submitAction(
    actionId: string,
    payload: Record<string, Object> = {},
  ): Promise<PluginUiActionResult | undefined> {
    const plugin = this.activePlugin;
    const client = this.client;
    if (plugin === undefined || client === undefined || plugin.status !== 'ready') {
      return undefined;
    }
    if (this.inFlightActionId.length > 0) {
      throw new PluginPlatformError('MUTATION_IN_FLIGHT', 'Another action is currently in flight.');
    }
    const frame = this.screenStack.length > 0 ? this.screenStack[this.screenStack.length - 1] : undefined;
    const screenId = frame !== undefined ? frame.screenId : (plugin.entryScreenId || 'home');
    const gen = this.generation;
    const actSeq = ++this.actionSeq;
    const pluginId = plugin.pluginId;

    this.inFlightActionId = actionId;
    this.documentError = '';
    this.emit();
    try {
      const req = new PluginUiActionRequest();
      req.pluginId = pluginId;
      req.screenId = screenId;
      req.actionId = actionId;
      req.payload = payload;
      const result = await client.dispatchUiAction(req);
      if (
        gen !== this.generation
        || actSeq !== this.actionSeq
        || this.client !== client
        || this.activePlugin?.pluginId !== pluginId
      ) {
        return undefined;
      }
      this.inFlightActionId = '';
      await this.applyActionResult(result);
      return result;
    } catch (error) {
      if (
        gen !== this.generation
        || actSeq !== this.actionSeq
        || this.client !== client
        || this.activePlugin?.pluginId !== pluginId
      ) {
        return undefined;
      }
      this.inFlightActionId = '';
      this.documentError = error instanceof Error ? error.message : 'Action failed.';
      this.emit();
      throw error;
    }
  }

  private async applyActionResult(result: PluginUiActionResult): Promise<void> {
    if (result.message.length > 0) {
      this.toastMessage = result.message;
      this.toastTone = result.tone;
    }
    if (result.kind === 'document' && result.document !== undefined) {
      this.activeDocument = result.document;
      this.emit();
      return;
    }
    if (result.kind === 'patch' && this.activeDocument !== undefined) {
      if (result.patchScreenId.length > 0 && result.patchScreenId !== this.activeDocument.screenId) {
        this.emit();
        return;
      }
      const updated = new DeclarativeUiDocument();
      updated.schemaVersion = this.activeDocument.schemaVersion;
      updated.pluginId = this.activeDocument.pluginId;
      updated.screenId = this.activeDocument.screenId;
      updated.title = result.patchTitle !== undefined ? result.patchTitle : this.activeDocument.title;
      updated.subtitle = result.patchSubtitle !== undefined ? result.patchSubtitle : this.activeDocument.subtitle;
      updated.refreshable = this.activeDocument.refreshable;
      updated.headerActions = result.patchHeaderActions !== undefined
        ? result.patchHeaderActions
        : this.activeDocument.headerActions;
      updated.footerActions = result.patchFooterActions !== undefined
        ? result.patchFooterActions
        : this.activeDocument.footerActions;
      updated.nodes = result.patchNodes !== undefined
        ? result.patchNodes
        : this.activeDocument.nodes;
      updated.sections = result.patchSections !== undefined
        ? result.patchSections
        : this.activeDocument.sections;
      this.activeDocument = updated;
      this.emit();
      return;
    }
    if (result.kind === 'navigate' && result.screenId.length > 0) {
      const nextFrame = new PluginScreenFrame();
      nextFrame.screenId = result.screenId;
      nextFrame.params = result.params;
      if (result.replace && this.screenStack.length > 0) {
        this.screenStack = this.screenStack.slice(0, this.screenStack.length - 1).concat([nextFrame]);
      } else {
        this.screenStack = this.screenStack.concat([nextFrame]);
      }
      this.emit();
      await this.loadCurrentScreen();
      return;
    }
    if (result.kind === 'toast') {
      this.emit();
      return;
    }
    if (result.kind === 'open-harness-session' && result.sessionId.length > 0) {
      this.pendingHarnessSessionId = result.sessionId;
      this.emit();
      return;
    }
    // noop
    this.emit();
  }
}
