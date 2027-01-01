import { RemoteClientCore, RemoteClientError } from './RemoteClientCore';
import { asArray, asBool, asNum, asRecord, asStr, jsonNum, jsonStr, jsonStrArr } from '../protocol/Types';

export const PLUGIN_PLATFORM_CAPABILITY: string = 'plugin.platform.v1';
export const DECLARATIVE_UI_SCHEMA_VERSION: number = 1;
export const MAX_PLUGIN_CATALOG_ITEMS: number = 32;
export const MAX_DECLARATIVE_UI_NODES: number = 256;
export const MAX_DECLARATIVE_UI_DEPTH: number = 6;
export const MAX_DECLARATIVE_TEXT_LENGTH: number = 16000;

const PLUGIN_SLUG_PATTERN: RegExp = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const ICON_TOKEN_PATTERN: RegExp = /^[a-z0-9][a-z0-9-]{0,47}$/;
const FORBIDDEN_KEYS: string[] = ['__proto__', 'constructor', 'prototype'];
const SENSITIVE_KEY_PATTERN: RegExp = /(secret|token|password|passwd|cookie|authorization|apikey|api_key|privatekey|private_key)/i;
const DANGEROUS_HTML_PATTERN: RegExp = /(<\s*script\b|javascript:|data:text\/html|\bon[a-z]+\s*=)/i;
const HOST_PATH_PATTERN: RegExp = /(^|\s)(\/Users\/|\/home\/|\/etc\/|\/var\/|[A-Za-z]:\\)/;

export type PluginPlatformStatus =
  | 'ready'
  | 'disabled-on-host'
  | 'unavailable'
  | 'host-upgrade-required'
  | 'error';

export type PluginUiMode =
  | 'declarative-native'
  | 'custom-native'
  | 'hybrid';

export type PluginPlatformErrorCode =
  | 'UNAUTHORIZED'
  | 'PLUGIN_OFFLINE'
  | 'HOST_UNSUPPORTED'
  | 'VALIDATION_FAILED'
  | 'MUTATION_IN_FLIGHT'
  | 'CONNECTION_STALE'
  | 'ABORTED'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export class PluginPlatformError extends Error {
  readonly code: PluginPlatformErrorCode;
  readonly retryable: boolean;

  constructor(code: PluginPlatformErrorCode, message: string, retryable: boolean = false) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

export class PluginBadge {
  label: string = '';
  tone: string = 'neutral';
}

export class PluginPermissionsSummary {
  readOnly: boolean = true;
  declaredActions: string[] = [];
  grantedEndpoints: string[] = [];
  pendingEndpoints: string[] = [];
  capabilities: string[] = [];
  notes: string[] = [];
}

export class PluginManifest {
  pluginId: string = '';
  packageName: string = '';
  name: string = '';
  description: string = '';
  version: string = '';
  uiProtocolVersion: number = DECLARATIVE_UI_SCHEMA_VERSION;
  icon: string = 'puzzle';
  status: PluginPlatformStatus = 'unavailable';
  statusReason: string = '';
  uiMode: PluginUiMode = 'declarative-native';
  capabilities: string[] = [];
  entryScreenId: string = 'home';
  badge: PluginBadge | undefined = undefined;
  permissionsSummary: PluginPermissionsSummary = new PluginPermissionsSummary();
}

export class PluginCatalogSummary {
  revision: number = 0;
  updatedAt: number = 0;
  plugins: PluginManifest[] = [];
}

export class ResolvedHostPluginCatalog {
  supported: boolean = false;
  catalog: PluginCatalogSummary = new PluginCatalogSummary();
}

export class PluginCatalogGroup {
  status: PluginPlatformStatus = 'ready';
  plugins: PluginManifest[] = [];
}

export class DeclarativeKeyValueItem {
  label: string = '';
  value: string = '';
}

export class DeclarativeListItem {
  id: string = '';
  title: string = '';
  subtitle: string = '';
  trailing: string = '';
  badge: string = '';
  actionId: string = '';
  disabled: boolean = false;
  payload: Record<string, Object> | undefined = undefined;
  confirm: DeclarativeConfirmConfig | undefined = undefined;
}

export class DeclarativeTabItem {
  id: string = '';
  label: string = '';
  children: DeclarativeUiNode[] = [];
}

export class DeclarativeFormOption {
  label: string = '';
  value: string = '';
  disabled: boolean = false;
}

export class DeclarativeFormField {
  name: string = '';
  label: string = '';
  fieldType: string = 'text'; // 'text' | 'textarea' | 'number' | 'select' | 'toggle'
  required: boolean = false;
  disabled: boolean = false;
  placeholder: string = '';
  helperText: string = '';
  defaultValue: string = '';
  min: number | undefined = undefined;
  max: number | undefined = undefined;
  minLength: number | undefined = undefined;
  maxLength: number | undefined = undefined;
  options: DeclarativeFormOption[] = [];
}

export class DeclarativeConfirmConfig {
  title: string = '';
  message: string = '';
  confirmLabel: string = '';
  cancelLabel: string = '';
  destructive: boolean = false;
}

export class DeclarativeActionButtonConfig {
  actionId: string = '';
  label: string = '';
  variant: string = 'secondary'; // 'primary' | 'secondary' | 'danger' | 'ghost'
  disabled: boolean = false;
  payload: Record<string, Object> | undefined = undefined;
  confirm: DeclarativeConfirmConfig | undefined = undefined;
}

export class DeclarativeUiNode {
  id: string = '';
  type: string = 'unknown';
  // text / markdown / badge / metric / banner / empty-state / section / card
  text: string = '';
  title: string = '';
  subtitle: string = '';
  description: string = '';
  label: string = '';
  value: string = '';
  delta: string = '';
  tone: string = 'neutral';
  variant: string = 'body';
  originalType: string = '';
  // progress
  percent: number = 0;
  // key-value
  items: DeclarativeKeyValueItem[] = [];
  // list
  listItems: DeclarativeListItem[] = [];
  // tabs
  tabs: DeclarativeTabItem[] = [];
  activeTabId: string = '';
  // section / card children
  children: DeclarativeUiNode[] = [];
  // action-button
  action: DeclarativeActionButtonConfig | undefined = undefined;
  // form
  actionId: string = '';
  submitLabel: string = '';
  fields: DeclarativeFormField[] = [];
  payload: Record<string, Object> | undefined = undefined;
  confirm: DeclarativeConfirmConfig | undefined = undefined;
}

export class DeclarativeUiDocument {
  schemaVersion: number = DECLARATIVE_UI_SCHEMA_VERSION;
  pluginId: string = '';
  screenId: string = 'home';
  title: string = '';
  subtitle: string = '';
  refreshable: boolean = true;
  headerActions: DeclarativeActionButtonConfig[] = [];
  nodes: DeclarativeUiNode[] = [];
  sections: DeclarativeUiNode[] = [];
  footerActions: DeclarativeActionButtonConfig[] = [];
}

export class PluginUiActionRequest {
  pluginId: string = '';
  screenId: string = 'home';
  actionId: string = '';
  payload: Record<string, Object> = {};
}

export class PluginUiActionResult {
  kind: string = 'noop'; // 'document' | 'patch' | 'navigate' | 'toast' | 'open-harness-session' | 'noop'
  document: DeclarativeUiDocument | undefined = undefined;
  patchScreenId: string = '';
  patchTitle: string | undefined = undefined;
  patchSubtitle: string | undefined = undefined;
  patchNodes: DeclarativeUiNode[] | undefined = undefined;
  patchSections: DeclarativeUiNode[] | undefined = undefined;
  patchHeaderActions: DeclarativeActionButtonConfig[] | undefined = undefined;
  patchFooterActions: DeclarativeActionButtonConfig[] | undefined = undefined;
  screenId: string = '';
  params: Record<string, Object> = {};
  replace: boolean = false;
  message: string = '';
  tone: string = 'info';
  sessionId: string = '';
}

export type PluginPlatformRpcInvoker = (
  method: string,
  params: Record<string, Object>,
  timeoutMs?: number,
) => Promise<Object>;

const KNOWN_NODE_TYPES: string[] = [
  'text', 'markdown', 'badge', 'metric', 'key-value', 'banner', 'progress',
  'empty-state', 'divider', 'section', 'card', 'list', 'tabs', 'action-button', 'form', 'unknown',
];

const VALID_STATUSES: string[] = [
  'ready', 'disabled-on-host', 'unavailable', 'host-upgrade-required', 'error',
];

const VALID_UI_MODES: string[] = [
  'declarative-native', 'custom-native', 'hybrid',
];

const VALID_ACTION_RESULT_KINDS: string[] = [
  'document', 'patch', 'navigate', 'toast', 'open-harness-session', 'noop',
];

function assertNoForbiddenKeys(value: Object | undefined, depth: number = 0): void {
  if (depth > 16 || value === undefined || value === null || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    const arr = value as Object[];
    for (let i = 0; i < arr.length; i++) {
      assertNoForbiddenKeys(arr[i], depth + 1);
    }
    return;
  }
  const rec = value as Record<string, Object>;
  const keys = Object.keys(rec);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (FORBIDDEN_KEYS.includes(key)) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Forbidden object key detected.');
    }
    assertNoForbiddenKeys(rec[key], depth + 1);
  }
}

function assertSafeText(text: string, maxLen: number = MAX_DECLARATIVE_TEXT_LENGTH): string {
  if (text.length > maxLen) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Text exceeds maximum allowed length.');
  }
  if (DANGEROUS_HTML_PATTERN.test(text)) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Unsafe script or HTML content rejected.');
  }
  return text;
}

function assertValidPluginId(pluginId: string): string {
  if (!PLUGIN_SLUG_PATTERN.test(pluginId)) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid pluginId.');
  }
  return pluginId;
}

function sanitizeIconToken(raw: string): string {
  return ICON_TOKEN_PATTERN.test(raw) ? raw : 'puzzle';
}

function parsePermissionsSummary(raw: Object | undefined): PluginPermissionsSummary {
  const summary = new PluginPermissionsSummary();
  const rec = asRecord(raw);
  if (rec === undefined) {
    return summary;
  }
  const keys = Object.keys(rec);
  for (let i = 0; i < keys.length; i++) {
    if (SENSITIVE_KEY_PATTERN.test(keys[i])) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Sensitive key rejected in permissionsSummary.');
    }
  }
  summary.readOnly = asBool(rec['readOnly']) !== false;
  summary.declaredActions = jsonStrArr(rec, 'declaredActions').slice(0, 64);
  const granted = jsonStrArr(rec, 'grantedEndpoints');
  for (let i = 0; i < granted.length && i < 64; i++) {
    const ep = granted[i];
    if (HOST_PATH_PATTERN.test(ep)) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Host filesystem path rejected in permissionsSummary.');
    }
    summary.grantedEndpoints.push(assertSafeText(ep, 160));
  }
  const pending = jsonStrArr(rec, 'pendingEndpoints');
  for (let i = 0; i < pending.length && i < 64; i++) {
    const ep = pending[i];
    if (HOST_PATH_PATTERN.test(ep)) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Host filesystem path rejected in permissionsSummary.');
    }
    summary.pendingEndpoints.push(assertSafeText(ep, 160));
  }
  summary.capabilities = jsonStrArr(rec, 'capabilities').slice(0, 16);
  const rawNotes = rec['notes'];
  const notes = typeof rawNotes === 'string' ? [rawNotes] : jsonStrArr(rec, 'notes');
  for (let i = 0; i < notes.length && i < 8; i++) {
    if (HOST_PATH_PATTERN.test(notes[i])) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Host filesystem path rejected in permissionsSummary.');
    }
    summary.notes.push(assertSafeText(notes[i], 256));
  }
  return summary;
}

export function parsePluginManifest(raw: Object | undefined): PluginManifest {
  assertNoForbiddenKeys(raw);
  const rec = asRecord(raw);
  if (rec === undefined) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid plugin manifest.');
  }
  const manifest = new PluginManifest();
  manifest.pluginId = assertValidPluginId(jsonStr(rec, 'pluginId', ''));
  manifest.packageName = assertSafeText(jsonStr(rec, 'packageName', ''), 214);
  const name = jsonStr(rec, 'displayName', jsonStr(rec, 'name', '')).trim();
  if (name.length === 0) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Plugin manifest missing name.');
  }
  manifest.name = assertSafeText(name, 120);
  manifest.description = assertSafeText(jsonStr(rec, 'description', ''), 500);
  manifest.version = assertSafeText(jsonStr(rec, 'version', '0.0.0'), 64);
  manifest.uiProtocolVersion = Math.max(1, Math.floor(jsonNum(rec, 'uiProtocolVersion', DECLARATIVE_UI_SCHEMA_VERSION)));
  manifest.icon = sanitizeIconToken(jsonStr(rec, 'icon', 'puzzle'));

  const status = jsonStr(rec, 'status', '');
  if (!VALID_STATUSES.includes(status)) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid plugin status.');
  }
  manifest.status = status as PluginPlatformStatus;
  manifest.statusReason = assertSafeText(jsonStr(rec, 'statusReason', ''), 300);

  const uiMode = jsonStr(rec, 'uiMode', 'declarative-native');
  if (!VALID_UI_MODES.includes(uiMode)) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid plugin uiMode.');
  }
  manifest.uiMode = uiMode as PluginUiMode;
  manifest.capabilities = jsonStrArr(rec, 'capabilities').slice(0, 16);
  manifest.entryScreenId = assertSafeText(jsonStr(rec, 'entryScreen', jsonStr(rec, 'entryScreenId', 'home')) || 'home', 64);

  const badgeRec = asRecord(rec['badge']);
  if (badgeRec !== undefined) {
    const label = jsonStr(badgeRec, 'label', '').trim();
    if (label.length > 0) {
      const badge = new PluginBadge();
      badge.label = assertSafeText(label, 48);
      badge.tone = jsonStr(badgeRec, 'tone', 'neutral');
      manifest.badge = badge;
    }
  }
  manifest.permissionsSummary = parsePermissionsSummary(rec['permissionsSummary']);
  return manifest;
}

export function parsePluginCatalogSummary(raw: Object | undefined): PluginCatalogSummary {
  assertNoForbiddenKeys(raw);
  const rec = asRecord(raw);
  if (rec === undefined) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid plugin catalog summary.');
  }
  const summary = new PluginCatalogSummary();
  summary.revision = Math.max(0, Math.floor(jsonNum(rec, 'revision', 0)));
  summary.updatedAt = Math.max(0, Math.floor(jsonNum(rec, 'updatedAt', 0)));
  const rawPlugins = asArray(rec['plugins']);
  if (rawPlugins === undefined) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Plugin catalog missing plugins array.');
  }
  if (rawPlugins.length > MAX_PLUGIN_CATALOG_ITEMS) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Plugin catalog exceeds maximum item count.');
  }
  const seen = new Set<string>();
  for (let i = 0; i < rawPlugins.length; i++) {
    const manifest = parsePluginManifest(rawPlugins[i]);
    if (seen.has(manifest.pluginId)) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Duplicate pluginId in catalog.');
    }
    seen.add(manifest.pluginId);
    summary.plugins.push(manifest);
  }
  return summary;
}

export function safeParsePluginCatalogSummary(raw: Object | undefined): PluginCatalogSummary | undefined {
  if (raw === undefined) {
    return undefined;
  }
  try {
    return parsePluginCatalogSummary(raw);
  } catch {
    return undefined;
  }
}

export function resolvePluginCatalogFromCapabilities(
  capabilities: string[],
  pluginCatalog: PluginCatalogSummary | undefined,
): ResolvedHostPluginCatalog {
  const result = new ResolvedHostPluginCatalog();
  const hasCap = capabilities.includes(PLUGIN_PLATFORM_CAPABILITY);
  result.supported = hasCap;
  if (hasCap && pluginCatalog !== undefined) {
    result.catalog = pluginCatalog;
  }
  return result;
}

function statusOrder(status: PluginPlatformStatus): number {
  if (status === 'ready') return 0;
  if (status === 'disabled-on-host') return 1;
  if (status === 'host-upgrade-required') return 2;
  if (status === 'unavailable') return 3;
  return 4;
}

export function sortPluginManifests(plugins: PluginManifest[]): PluginManifest[] {
  const copy = plugins.slice();
  copy.sort((a: PluginManifest, b: PluginManifest) => {
    const diff = statusOrder(a.status) - statusOrder(b.status);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name) || a.pluginId.localeCompare(b.pluginId);
  });
  return copy;
}

export function groupPluginsByStatus(plugins: PluginManifest[]): PluginCatalogGroup[] {
  const sorted = sortPluginManifests(plugins);
  const groups: PluginCatalogGroup[] = [];
  const order: PluginPlatformStatus[] = [
    'ready', 'disabled-on-host', 'host-upgrade-required', 'unavailable', 'error',
  ];
  for (let i = 0; i < order.length; i++) {
    const status = order[i];
    const matched = sorted.filter((p: PluginManifest) => p.status === status);
    if (matched.length > 0) {
      const group = new PluginCatalogGroup();
      group.status = status;
      group.plugins = matched;
      groups.push(group);
    }
  }
  return groups;
}

class ParseCounter {
  count: number = 0;
}

function parseConfirmConfig(raw: Object | undefined): DeclarativeConfirmConfig | undefined {
  const rec = asRecord(raw);
  if (rec === undefined) {
    return undefined;
  }
  const cfg = new DeclarativeConfirmConfig();
  cfg.title = assertSafeText(jsonStr(rec, 'title', ''), 120);
  cfg.message = assertSafeText(jsonStr(rec, 'message', ''), 500);
  cfg.confirmLabel = assertSafeText(jsonStr(rec, 'confirmLabel', ''), 48);
  cfg.cancelLabel = assertSafeText(jsonStr(rec, 'cancelLabel', ''), 48);
  cfg.destructive = asBool(rec['destructive']) === true;
  return cfg;
}

function parseActionButtonConfig(rec: Record<string, Object>): DeclarativeActionButtonConfig {
  const cfg = new DeclarativeActionButtonConfig();
  cfg.actionId = assertSafeText(jsonStr(rec, 'actionId', ''), 128);
  cfg.label = assertSafeText(jsonStr(rec, 'label', ''), 80);
  cfg.variant = jsonStr(rec, 'variant', 'secondary');
  cfg.disabled = asBool(rec['disabled']) === true;
  cfg.payload = asRecord(rec['payload']);
  cfg.confirm = parseConfirmConfig(rec['confirm']);
  return cfg;
}

function parseDeclarativeUiNode(
  raw: Object | undefined,
  depth: number,
  counter: ParseCounter,
): DeclarativeUiNode {
  if (depth > MAX_DECLARATIVE_UI_DEPTH) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Declarative UI exceeds maximum nesting depth.');
  }
  counter.count++;
  if (counter.count > MAX_DECLARATIVE_UI_NODES) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Declarative UI exceeds maximum node count.');
  }
  const rec = asRecord(raw);
  if (rec === undefined) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid declarative UI node.');
  }
  const rawType = jsonStr(rec, 'type', '');
  const node = new DeclarativeUiNode();
  node.id = assertSafeText(jsonStr(rec, 'id', 'node-' + counter.count), 128);

  if (!KNOWN_NODE_TYPES.includes(rawType)) {
    node.type = 'unknown';
    node.originalType = assertSafeText(rawType || 'unknown', 64);
    node.text = assertSafeText(jsonStr(rec, 'fallbackText', ''), 300);
    return node;
  }

  node.type = rawType;
  if (rawType === 'unknown') {
    node.originalType = assertSafeText(jsonStr(rec, 'originalType', 'unknown'), 64);
    node.text = assertSafeText(jsonStr(rec, 'fallbackText', jsonStr(rec, 'text', '')), 300);
    return node;
  }

  node.text = assertSafeText(jsonStr(rec, 'content', jsonStr(rec, 'message', jsonStr(rec, 'text', ''))));
  node.title = assertSafeText(jsonStr(rec, 'title', ''), 200);
  node.subtitle = assertSafeText(jsonStr(rec, 'subtitle', ''), 300);
  node.description = assertSafeText(jsonStr(rec, 'description', ''), 500);
  node.label = assertSafeText(jsonStr(rec, 'label', ''), 120);
  node.value = assertSafeText(jsonStr(rec, 'value', ''), 200);
  node.delta = assertSafeText(jsonStr(rec, 'delta', ''), 64);
  node.tone = jsonStr(rec, 'tone', jsonStr(rec, 'variant', 'neutral'));
  node.variant = jsonStr(rec, 'variant', jsonStr(rec, 'size', 'body'));

  if (rawType === 'progress') {
    const val = jsonNum(rec, 'value', jsonNum(rec, 'percent', 0));
    const max = jsonNum(rec, 'max', 100);
    const ratio = max > 0 ? (val / max) * 100 : val;
    node.percent = Math.max(0, Math.min(100, Math.round(ratio)));
  } else if (rawType === 'key-value') {
    const rawItems = asArray(rec['items']) ?? [];
    for (let i = 0; i < rawItems.length && i < 64; i++) {
      const itemRec = asRecord(rawItems[i]);
      if (itemRec !== undefined) {
        const kv = new DeclarativeKeyValueItem();
        kv.label = assertSafeText(jsonStr(itemRec, 'label', jsonStr(itemRec, 'key', '')), 120);
        kv.value = assertSafeText(jsonStr(itemRec, 'value', ''), 500);
        node.items.push(kv);
      }
    }
  } else if (rawType === 'list') {
    const rawItems = asArray(rec['items']) ?? [];
    for (let i = 0; i < rawItems.length && i < 100; i++) {
      const itemRec = asRecord(rawItems[i]);
      if (itemRec !== undefined) {
        const li = new DeclarativeListItem();
        li.id = assertSafeText(jsonStr(itemRec, 'id', 'item-' + i), 128);
        li.title = assertSafeText(jsonStr(itemRec, 'title', ''), 200);
        li.subtitle = assertSafeText(jsonStr(itemRec, 'subtitle', ''), 300);
        li.trailing = assertSafeText(jsonStr(itemRec, 'trailingText', jsonStr(itemRec, 'trailing', '')), 120);
        const badgeObj = asRecord(itemRec['badge']);
        li.badge = badgeObj !== undefined
          ? assertSafeText(jsonStr(badgeObj, 'label', ''), 48)
          : assertSafeText(jsonStr(itemRec, 'badge', ''), 48);
        const actObj = asRecord(itemRec['action']);
        li.actionId = actObj !== undefined
          ? assertSafeText(jsonStr(actObj, 'actionId', ''), 128)
          : assertSafeText(jsonStr(itemRec, 'actionId', ''), 128);
        li.disabled = asBool(itemRec['disabled']) === true
          || (actObj !== undefined && asBool(actObj['disabled']) === true);
        li.payload = actObj !== undefined ? asRecord(actObj['payload']) : asRecord(itemRec['payload']);
        li.confirm = parseConfirmConfig(actObj !== undefined ? actObj['confirm'] : itemRec['confirm']);
        node.listItems.push(li);
      }
    }
  } else if (rawType === 'banner' || rawType === 'empty-state') {
    const actObj = asRecord(rec['action']);
    if (actObj !== undefined) {
      node.action = parseActionButtonConfig(actObj);
    }
  } else if (rawType === 'section' || rawType === 'card') {
    const actObj = asRecord(rec['action']);
    if (actObj !== undefined) {
      node.action = parseActionButtonConfig(actObj);
    }
    const rawChildren = asArray(rec['children']) ?? [];
    for (let i = 0; i < rawChildren.length; i++) {
      node.children.push(parseDeclarativeUiNode(rawChildren[i], depth + 1, counter));
    }
  } else if (rawType === 'tabs') {
    node.activeTabId = assertSafeText(jsonStr(rec, 'activeTabId', ''), 64);
    const rawTabs = asArray(rec['tabs']) ?? [];
    for (let i = 0; i < rawTabs.length && i < 12; i++) {
      const tabRec = asRecord(rawTabs[i]);
      if (tabRec !== undefined) {
        const tab = new DeclarativeTabItem();
        tab.id = assertSafeText(jsonStr(tabRec, 'id', 'tab-' + i), 64);
        tab.label = assertSafeText(jsonStr(tabRec, 'label', tab.id), 64);
        const tabChildren = asArray(tabRec['children']) ?? [];
        for (let j = 0; j < tabChildren.length; j++) {
          tab.children.push(parseDeclarativeUiNode(tabChildren[j], depth + 1, counter));
        }
        node.tabs.push(tab);
      }
    }
    if (node.activeTabId.length === 0 && node.tabs.length > 0) {
      node.activeTabId = node.tabs[0].id;
    }
  } else if (rawType === 'action-button') {
    node.action = parseActionButtonConfig(rec);
  } else if (rawType === 'form') {
    node.actionId = assertSafeText(jsonStr(rec, 'submitActionId', jsonStr(rec, 'actionId', '')), 128);
    node.submitLabel = assertSafeText(jsonStr(rec, 'submitLabel', ''), 64);
    node.payload = asRecord(rec['payload']);
    node.confirm = parseConfirmConfig(rec['confirm']);
    const rawFields = asArray(rec['fields']) ?? [];
    for (let i = 0; i < rawFields.length && i < 32; i++) {
      const fRec = asRecord(rawFields[i]);
      if (fRec !== undefined) {
        const field = new DeclarativeFormField();
        field.name = assertSafeText(jsonStr(fRec, 'name', ''), 64);
        field.label = assertSafeText(jsonStr(fRec, 'label', field.name), 120);
        field.fieldType = jsonStr(fRec, 'type', jsonStr(fRec, 'fieldType', 'text'));
        field.required = asBool(fRec['required']) === true;
        field.disabled = asBool(fRec['disabled']) === true;
        field.placeholder = assertSafeText(jsonStr(fRec, 'placeholder', ''), 200);
        field.helperText = assertSafeText(jsonStr(fRec, 'helpText', jsonStr(fRec, 'helperText', '')), 300);
        const defVal = fRec['defaultValue'];
        if (typeof defVal === 'string') {
          field.defaultValue = assertSafeText(defVal, 4000);
        } else if (typeof defVal === 'number' || typeof defVal === 'boolean') {
          field.defaultValue = String(defVal);
        }
        field.min = asNum(fRec['min']);
        field.max = asNum(fRec['max']);
        field.minLength = asNum(fRec['minLength']);
        field.maxLength = asNum(fRec['maxLength']);
        const rawOpts = asArray(fRec['options']) ?? [];
        for (let j = 0; j < rawOpts.length && j < 64; j++) {
          const oRec = asRecord(rawOpts[j]);
          if (oRec !== undefined) {
            const opt = new DeclarativeFormOption();
            opt.label = assertSafeText(jsonStr(oRec, 'label', ''), 120);
            opt.value = assertSafeText(jsonStr(oRec, 'value', ''), 120);
            opt.disabled = asBool(oRec['disabled']) === true;
            field.options.push(opt);
          }
        }
        node.fields.push(field);
      }
    }
  }
  return node;
}

export function parseDeclarativeUiDocument(raw: Object | undefined): DeclarativeUiDocument {
  assertNoForbiddenKeys(raw);
  const rec = asRecord(raw);
  if (rec === undefined) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid declarative UI document.');
  }
  const version = jsonNum(rec, 'version', jsonNum(rec, 'schemaVersion', 0));
  if (version !== DECLARATIVE_UI_SCHEMA_VERSION) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Unsupported declarative UI schemaVersion.');
  }
  const doc = new DeclarativeUiDocument();
  doc.schemaVersion = version;
  const rawPluginId = jsonStr(rec, 'pluginId', '');
  doc.pluginId = rawPluginId.length > 0 ? assertValidPluginId(rawPluginId) : '';
  doc.screenId = assertSafeText(jsonStr(rec, 'screenId', 'home') || 'home', 64);
  doc.title = assertSafeText(jsonStr(rec, 'title', ''), 160);
  doc.subtitle = assertSafeText(jsonStr(rec, 'subtitle', ''), 300);
  doc.refreshable = asBool(rec['refreshable']) !== false;
  const rawHeader = asArray(rec['headerActions']) ?? [];
  for (let i = 0; i < rawHeader.length && i < 4; i++) {
    const hRec = asRecord(rawHeader[i]);
    if (hRec !== undefined) {
      doc.headerActions.push(parseActionButtonConfig(hRec));
    }
  }
  const counter = new ParseCounter();
  const rawNodes = asArray(rec['nodes']) ?? [];
  for (let i = 0; i < rawNodes.length; i++) {
    doc.nodes.push(parseDeclarativeUiNode(rawNodes[i], 1, counter));
  }
  const rawSections = asArray(rec['sections']) ?? [];
  for (let i = 0; i < rawSections.length; i++) {
    doc.sections.push(parseDeclarativeUiNode(rawSections[i], 1, counter));
  }
  const rawFooter = asArray(rec['footerActions']) ?? [];
  for (let i = 0; i < rawFooter.length && i < 4; i++) {
    const fRec = asRecord(rawFooter[i]);
    if (fRec !== undefined) {
      doc.footerActions.push(parseActionButtonConfig(fRec));
    }
  }
  return doc;
}

export function parsePluginUiActionResult(raw: Object | undefined): PluginUiActionResult {
  assertNoForbiddenKeys(raw);
  const rec = asRecord(raw);
  if (rec === undefined) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid plugin UI action result.');
  }
  const kind = jsonStr(rec, 'kind', '');
  if (!VALID_ACTION_RESULT_KINDS.includes(kind)) {
    throw new PluginPlatformError('VALIDATION_FAILED', 'Invalid plugin UI action result kind.');
  }
  const res = new PluginUiActionResult();
  res.kind = kind;
  const sharedToast = asRecord(rec['toast']);
  if (sharedToast !== undefined) {
    res.message = assertSafeText(jsonStr(sharedToast, 'message', ''), 300);
    res.tone = jsonStr(sharedToast, 'tone', 'info');
  }
  if (kind === 'document') {
    res.document = parseDeclarativeUiDocument(rec['document']);
  } else if (kind === 'patch') {
    res.patchScreenId = assertSafeText(jsonStr(rec, 'screenId', ''), 64);
    if (typeof rec['title'] === 'string') {
      res.patchTitle = assertSafeText(rec['title'] as string, 160);
    }
    if (typeof rec['subtitle'] === 'string') {
      res.patchSubtitle = assertSafeText(rec['subtitle'] as string, 300);
    }
    const counter = new ParseCounter();
    const rawNodes = asArray(rec['nodes']);
    if (rawNodes !== undefined) {
      const nodes: DeclarativeUiNode[] = [];
      for (let i = 0; i < rawNodes.length; i++) {
        nodes.push(parseDeclarativeUiNode(rawNodes[i], 1, counter));
      }
      res.patchNodes = nodes;
    }
    const rawSections = asArray(rec['sections']);
    if (rawSections !== undefined) {
      const sections: DeclarativeUiNode[] = [];
      for (let i = 0; i < rawSections.length; i++) {
        sections.push(parseDeclarativeUiNode(rawSections[i], 1, counter));
      }
      res.patchSections = sections;
    }
    const rawHeader = asArray(rec['headerActions']);
    if (rawHeader !== undefined) {
      const headerActions: DeclarativeActionButtonConfig[] = [];
      for (let i = 0; i < rawHeader.length && i < 4; i++) {
        const hRec = asRecord(rawHeader[i]);
        if (hRec !== undefined) {
          headerActions.push(parseActionButtonConfig(hRec));
        }
      }
      res.patchHeaderActions = headerActions;
    }
    const rawFooter = asArray(rec['footerActions']);
    if (rawFooter !== undefined) {
      const footerActions: DeclarativeActionButtonConfig[] = [];
      for (let i = 0; i < rawFooter.length && i < 4; i++) {
        const fRec = asRecord(rawFooter[i]);
        if (fRec !== undefined) {
          footerActions.push(parseActionButtonConfig(fRec));
        }
      }
      res.patchFooterActions = footerActions;
    }
  } else if (kind === 'navigate') {
    res.screenId = assertSafeText(jsonStr(rec, 'screenId', ''), 64);
    res.replace = asBool(rec['replace']) === true;
    const params = asRecord(rec['params']);
    if (params !== undefined) {
      res.params = params;
    }
  } else if (kind === 'toast') {
    if (sharedToast === undefined) {
      res.message = assertSafeText(jsonStr(rec, 'message', ''), 300);
      res.tone = jsonStr(rec, 'tone', 'info');
    }
  } else if (kind === 'open-harness-session') {
    res.sessionId = assertSafeText(jsonStr(rec, 'sessionId', ''), 128);
  }
  return res;
}

export class DeclarativeFormSubmitResult {
  valid: boolean = false;
  errors: Record<string, string> = {};
  payload: Record<string, Object> | undefined = undefined;
}

export function createDeclarativeFormInitialValues(node: DeclarativeUiNode): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < node.fields.length; i++) {
    const field = node.fields[i];
    if (field.fieldType === 'select') {
      let chosen = '';
      if (field.defaultValue.length > 0) {
        const defaultOpt = field.options.find(
          (opt: DeclarativeFormOption) => opt.value === field.defaultValue && !opt.disabled,
        );
        if (defaultOpt !== undefined) {
          chosen = defaultOpt.value;
        }
      }
      if (chosen.length === 0) {
        const firstEnabled = field.options.find((opt: DeclarativeFormOption) => !opt.disabled);
        if (firstEnabled !== undefined) {
          chosen = firstEnabled.value;
        }
      }
      out[field.name] = chosen;
    } else if (field.defaultValue.length > 0) {
      out[field.name] = field.defaultValue;
    } else if (field.fieldType === 'toggle') {
      out[field.name] = 'false';
    } else {
      out[field.name] = '';
    }
  }
  return out;
}

export function validateDeclarativeFormValues(
  node: DeclarativeUiNode,
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (let i = 0; i < node.fields.length; i++) {
    const field = node.fields[i];
    if (field.disabled) {
      continue;
    }
    if (field.fieldType === 'toggle') {
      if (field.required && (values[field.name] ?? '') !== 'true') {
        errors[field.name] = 'required';
      }
      continue;
    }
    const raw = (values[field.name] ?? '').trim();
    if (field.required && raw.length === 0) {
      errors[field.name] = 'required';
      continue;
    }
    if (raw.length === 0) {
      continue;
    }
    if (field.fieldType === 'text' || field.fieldType === 'textarea') {
      if (field.minLength !== undefined && raw.length < field.minLength) {
        errors[field.name] = 'minLength';
        continue;
      }
      if (field.maxLength !== undefined && raw.length > field.maxLength) {
        errors[field.name] = 'maxLength';
        continue;
      }
    }
    if (field.fieldType === 'number') {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) {
        errors[field.name] = 'invalid_number';
        continue;
      }
      if (field.min !== undefined && parsed < field.min) {
        errors[field.name] = 'min';
        continue;
      }
      if (field.max !== undefined && parsed > field.max) {
        errors[field.name] = 'max';
        continue;
      }
    }
    if (field.fieldType === 'select' && field.options.length > 0) {
      const found = field.options.some(
        (opt: DeclarativeFormOption) => opt.value === raw && !opt.disabled,
      );
      if (!found) {
        errors[field.name] = 'invalid_option';
      }
    }
  }
  return errors;
}

export function encodeDeclarativeFormPayload(
  node: DeclarativeUiNode,
  values: Record<string, string>,
): Record<string, Object> {
  const payload: Record<string, Object> = {};
  for (let i = 0; i < node.fields.length; i++) {
    const field = node.fields[i];
    if (field.disabled) {
      continue;
    }
    const raw = values[field.name] ?? '';
    if (field.fieldType === 'toggle') {
      payload[field.name] = raw === 'true';
    } else if (field.fieldType === 'number') {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        payload[field.name] = Number(trimmed);
      }
    } else if (field.fieldType === 'select') {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        const valid = field.options.some(
          (opt: DeclarativeFormOption) => opt.value === trimmed && !opt.disabled,
        );
        if (valid) {
          payload[field.name] = trimmed;
        }
      }
    } else {
      payload[field.name] = raw;
    }
  }
  if (node.payload !== undefined) {
    const boundKeys = Object.keys(node.payload);
    for (let i = 0; i < boundKeys.length; i++) {
      const key = boundKeys[i];
      payload[key] = node.payload[key];
    }
  }
  return payload;
}

export function buildDeclarativeFormSubmitPayload(
  node: DeclarativeUiNode,
  values: Record<string, string>,
): DeclarativeFormSubmitResult {
  const result = new DeclarativeFormSubmitResult();
  const errors = validateDeclarativeFormValues(node, values);
  result.errors = errors;
  if (Object.keys(errors).length > 0) {
    result.valid = false;
    return result;
  }
  result.valid = true;
  result.payload = encodeDeclarativeFormPayload(node, values);
  return result;
}

export function mapPluginPlatformError(error: Object): PluginPlatformError {
  if (error instanceof PluginPlatformError) {
    return error;
  }
  if (error instanceof RemoteClientError) {
    const code = error.code;
    if (code === 'UNAUTHORIZED' || code === 'FORBIDDEN' || code === 'PLUGIN_UNAUTHORIZED') {
      return new PluginPlatformError('UNAUTHORIZED', error.message, false);
    }
    if (code === 'PLUGIN_OFFLINE' || code === 'PLUGIN_UNAVAILABLE') {
      return new PluginPlatformError('PLUGIN_OFFLINE', error.message, true);
    }
    if (code === 'METHOD_NOT_FOUND' || code === 'FEATURE_NOT_SUPPORTED') {
      return new PluginPlatformError('HOST_UNSUPPORTED', error.message, false);
    }
    if (code === 'INVALID_MESSAGE' || code === 'VALIDATION_FAILED') {
      return new PluginPlatformError('VALIDATION_FAILED', error.message, false);
    }
    if (code === 'RPC_TIMEOUT') {
      return new PluginPlatformError('TIMEOUT', error.message, true);
    }
    if (code === 'RATE_LIMITED') {
      return new PluginPlatformError('RATE_LIMITED', error.message, true);
    }
    if (code === 'CLIENT_CLOSED' || code === 'TRANSPORT_CLOSED') {
      return new PluginPlatformError('ABORTED', error.message, false);
    }
    return new PluginPlatformError('INTERNAL_ERROR', error.message, false);
  }
  if (error instanceof Error) {
    return new PluginPlatformError('INTERNAL_ERROR', error.message, false);
  }
  return new PluginPlatformError('INTERNAL_ERROR', 'Plugin platform request failed.', false);
}

/**
 * Strongly-typed HarmonyOS client for `plugin.platform.v1`.
 * Enforces connection generation isolation, abort-on-dispose, and single-flight mutation guard (no silent replay).
 */
export class PluginPlatformClient {
  private readonly invoker: PluginPlatformRpcInvoker;
  readonly generation: number;
  private readonly getCurrentGeneration: () => number;
  private disposed: boolean = false;
  private readonly inFlightMutations: Set<string> = new Set<string>();
  private readonly abortWaiters: Set<() => void> = new Set<() => void>();

  constructor(
    invoker: PluginPlatformRpcInvoker,
    generation: number,
    getCurrentGeneration: () => number,
  ) {
    this.invoker = invoker;
    this.generation = generation;
    this.getCurrentGeneration = getCurrentGeneration;
  }

  static fromCore(
    core: RemoteClientCore,
    generation: number,
    getCurrentGeneration: () => number,
  ): PluginPlatformClient {
    return new PluginPlatformClient(
      (method: string, params: Record<string, Object>, timeoutMs?: number): Promise<Object> => {
        return core.rpc(method, params, timeoutMs, method);
      },
      generation,
      getCurrentGeneration,
    );
  }

  isDisposed(): boolean {
    return this.disposed || this.generation !== this.getCurrentGeneration();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    const waiters = Array.from(this.abortWaiters);
    this.abortWaiters.clear();
    for (let i = 0; i < waiters.length; i++) {
      waiters[i]();
    }
    this.inFlightMutations.clear();
  }

  private assertActive(): void {
    if (this.disposed) {
      throw new PluginPlatformError('ABORTED', 'Plugin platform client was disposed.');
    }
    if (this.generation !== this.getCurrentGeneration()) {
      throw new PluginPlatformError('CONNECTION_STALE', 'Connection generation changed.');
    }
  }

  private async invokeWithAbort(
    method: string,
    params: Record<string, Object>,
    timeoutMs?: number,
  ): Promise<Object> {
    this.assertActive();
    return new Promise<Object>((resolve, reject) => {
      let settled = false;
      const onAbort = (): void => {
        if (settled) return;
        settled = true;
        this.abortWaiters.delete(onAbort);
        reject(new PluginPlatformError('ABORTED', 'Request aborted due to disconnect or host switch.'));
      };
      this.abortWaiters.add(onAbort);
      this.invoker(method, params, timeoutMs).then((res: Object) => {
        if (settled) return;
        settled = true;
        this.abortWaiters.delete(onAbort);
        if (this.disposed) {
          reject(new PluginPlatformError('ABORTED', 'Request aborted after dispose.'));
          return;
        }
        if (this.generation !== this.getCurrentGeneration()) {
          reject(new PluginPlatformError('CONNECTION_STALE', 'Stale connection generation response discarded.'));
          return;
        }
        resolve(res);
      }).catch((err: Object) => {
        if (settled) return;
        settled = true;
        this.abortWaiters.delete(onAbort);
        reject(mapPluginPlatformError(err));
      });
    });
  }

  async listCatalog(): Promise<PluginCatalogSummary> {
    const raw = await this.invokeWithAbort('plugin.catalog.list', {});
    const rec = asRecord(raw);
    if (rec !== undefined && rec['catalog'] !== undefined) {
      return parsePluginCatalogSummary(rec['catalog']);
    }
    return parsePluginCatalogSummary(raw);
  }

  async describeUi(
    pluginId: string,
    screenId: string = 'home',
    params?: Record<string, Object>,
  ): Promise<DeclarativeUiDocument> {
    const validId = assertValidPluginId(pluginId);
    const rpcParams: Record<string, Object> = {
      'pluginId': validId,
      'screenId': assertSafeText(screenId || 'home', 64),
    };
    if (params !== undefined) {
      assertNoForbiddenKeys(params);
      rpcParams['params'] = params;
    }
    const raw = await this.invokeWithAbort('plugin.ui.describe', rpcParams);
    const rec = asRecord(raw);
    if (rec !== undefined && rec['document'] !== undefined) {
      return parseDeclarativeUiDocument(rec['document']);
    }
    return parseDeclarativeUiDocument(raw);
  }

  async dispatchUiAction(request: PluginUiActionRequest): Promise<PluginUiActionResult> {
    const validId = assertValidPluginId(request.pluginId);
    const validAction = assertSafeText(request.actionId, 128);
    if (validAction.length === 0) {
      throw new PluginPlatformError('VALIDATION_FAILED', 'Action ID is required.');
    }
    assertNoForbiddenKeys(request.payload);
    const lockKey = `action:${validId}:${request.screenId}:${validAction}`;
    if (this.inFlightMutations.has(lockKey)) {
      throw new PluginPlatformError('MUTATION_IN_FLIGHT', 'Action is already in progress.');
    }
    this.inFlightMutations.add(lockKey);
    try {
      const rpcParams: Record<string, Object> = {
        'pluginId': validId,
        'screenId': assertSafeText(request.screenId || 'home', 64),
        'actionId': validAction,
        'payload': request.payload,
      };
      const raw = await this.invokeWithAbort('plugin.ui.action', rpcParams);
      const rec = asRecord(raw);
      if (rec !== undefined && rec['result'] !== undefined) {
        return parsePluginUiActionResult(rec['result']);
      }
      return parsePluginUiActionResult(raw);
    } finally {
      this.inFlightMutations.delete(lockKey);
    }
  }
}
