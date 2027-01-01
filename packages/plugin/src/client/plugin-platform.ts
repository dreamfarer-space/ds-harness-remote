import type {
  DeclarativeUiActionBinding,
  DeclarativeUiConfirm,
  DeclarativeUiDocument,
  DeclarativeUiFormField,
  DeclarativeUiFormNode,
  DeclarativeUiNode,
  PluginCatalogSummary,
  PluginManifest,
  PluginStatus,
  PluginUiActionResult,
  PluginUiDescribeResult,
} from '@ds-harness-remote/protocol'
import {
  buildDeclarativeFormSubmitPayload,
  createDeclarativeFormInitialValues,
  groupPluginsByStatus,
  type DeclarativeFormValues,
} from '@ds-harness-remote/client-core'
import type { Translate } from '../client-locale.js'
import { renderBodyPortal } from './portal.js'
import type { ClientReact, PortalRenderer } from './types.js'

interface ScreenFrame {
  screenId: string
  params?: Record<string, string | number | boolean>
}

function statusHeading(status: PluginStatus, t: Translate): string {
  if (status === 'ready') return t('pluginPlatformGroupReady')
  if (status === 'disabled-on-host') return t('pluginPlatformGroupDisabled')
  if (status === 'host-upgrade-required') return t('pluginPlatformGroupUpgrade')
  if (status === 'unavailable') return t('pluginPlatformGroupUnavailable')
  return t('pluginPlatformGroupError')
}

function readOnlyGuidance(plugin: PluginManifest, t: Translate): string {
  if (plugin.status === 'disabled-on-host') return t('pluginPlatformDisabledHint')
  if (plugin.status === 'host-upgrade-required') return t('pluginPlatformUpgradeHint')
  if (plugin.status === 'unavailable') return t('pluginPlatformUnavailableHint')
  return t('pluginPlatformErrorHint')
}

function permissionSummaryLine(plugin: PluginManifest, t: Translate): string {
  const perm = plugin.permissionsSummary
  const mode = perm.readOnly ? t('pluginPlatformReadOnly') : t('pluginPlatformReadWrite')
  const grantedCount = perm.grantedEndpoints?.length ?? 0
  const pendingCount = perm.pendingEndpoints?.length ?? 0
  const parts = [mode]
  if (plugin.packageName) parts.push(plugin.packageName)
  if (grantedCount > 0) parts.push(`${grantedCount} granted`)
  if (pendingCount > 0) parts.push(`${pendingCount} pending`)
  return parts.join(' · ')
}

export function createPluginPlatformAppCenter(React: ClientReact, portal?: PortalRenderer) {
  function PluginPlatformAppCenter(props: {
    open: boolean
    onClose: () => void
    control: <T>(endpoint: string, payload?: unknown) => Promise<T>
    hostId?: string
    connectionKey?: string
    hostName: string
    initialCatalog?: PluginCatalogSummary
    t: Translate
  }): unknown {
    const { open, onClose, control, hostId, connectionKey, hostName, initialCatalog, t } = props
    const connectionScope = `${hostId ?? ''}::${connectionKey ?? (hostId === undefined ? hostName : '')}`
    const [catalog, setCatalog] = React.useState<PluginCatalogSummary | undefined>(initialCatalog)
    const [catalogLoading, setCatalogLoading] = React.useState(false)
    const [catalogError, setCatalogError] = React.useState<string | undefined>(undefined)

    const [activePlugin, setActivePlugin] = React.useState<PluginManifest | undefined>(undefined)
    const [screenStack, setScreenStack] = React.useState<ScreenFrame[]>([])
    const [doc, setDoc] = React.useState<DeclarativeUiDocument | undefined>(undefined)
    const [docLoading, setDocLoading] = React.useState(false)
    const [docError, setDocError] = React.useState<string | undefined>(undefined)
    const [inFlightActionId, setInFlightActionId] = React.useState<string | undefined>(undefined)
    const [toast, setToast] = React.useState<{ message: string; tone?: string } | undefined>(undefined)
    const [showPermissions, setShowPermissions] = React.useState(false)
    const [pendingConfirm, setPendingConfirm] = React.useState<{
      confirm: DeclarativeUiConfirm
      actionId: string
      payload?: Record<string, unknown>
    } | undefined>(undefined)
    const [formStates, setFormStates] = React.useState<Record<string, DeclarativeFormValues>>({})
    const [formErrors, setFormErrors] = React.useState<Record<string, Record<string, string>>>({})
    const [selectedTabs, setSelectedTabs] = React.useState<Record<string, string>>({})

    // Separate lifecycles:
    // - sessionGenRef: connection / Host / modal open-close / plugin switch
    // - catalogReqSeqRef: catalog list refresh
    // - screenReqSeqRef: screen describe loads (refresh, push, replace, back)
    // - actionReqSeqRef + inFlightActionSeqRef: single-flight action execution lock
    const sessionGenRef = React.useRef(0)
    const catalogReqSeqRef = React.useRef(0)
    const screenReqSeqRef = React.useRef(0)
    const actionReqSeqRef = React.useRef(0)
    const inFlightActionSeqRef = React.useRef<number | undefined>(undefined)
    const activePluginIdRef = React.useRef<string | undefined>(undefined)

    const clearScreenTransientState = (options?: { preserveToast?: boolean }): void => {
      setDocError(undefined)
      setInFlightActionId(undefined)
      if (options?.preserveToast !== true) {
        setToast(undefined)
      }
      setPendingConfirm(undefined)
      setFormStates({})
      setFormErrors({})
      setSelectedTabs({})
    }

    const invalidateActiveAction = (): void => {
      actionReqSeqRef.current += 1
      inFlightActionSeqRef.current = undefined
      setInFlightActionId(undefined)
    }

    const resetPluginState = (): void => {
      sessionGenRef.current += 1
      catalogReqSeqRef.current += 1
      screenReqSeqRef.current += 1
      actionReqSeqRef.current += 1
      inFlightActionSeqRef.current = undefined
      activePluginIdRef.current = undefined
      setActivePlugin(undefined)
      setScreenStack([])
      setDoc(undefined)
      setDocLoading(false)
      setShowPermissions(false)
      clearScreenTransientState()
    }

    const refreshCatalog = async (): Promise<void> => {
      const sessionGen = sessionGenRef.current
      const catalogSeq = ++catalogReqSeqRef.current
      setCatalogLoading(true)
      setCatalogError(undefined)
      try {
        const res = await control<PluginCatalogSummary>('pluginPlatform.catalog.list', {})
        if (sessionGenRef.current !== sessionGen || catalogReqSeqRef.current !== catalogSeq) return
        setCatalog(res)
        const openPluginId = activePluginIdRef.current
        if (openPluginId !== undefined) {
          const updated = res.plugins.find(item => item.pluginId === openPluginId)
          if (updated === undefined || updated.status !== 'ready') {
            resetPluginState()
          }
        }
      } catch (error) {
        if (sessionGenRef.current !== sessionGen || catalogReqSeqRef.current !== catalogSeq) return
        setCatalogError(error instanceof Error ? error.message : t('pluginPlatformLoadFailed'))
      } finally {
        if (sessionGenRef.current === sessionGen && catalogReqSeqRef.current === catalogSeq) {
          setCatalogLoading(false)
        }
      }
    }

    React.useEffect(() => {
      resetPluginState()
      setCatalogError(undefined)
      if (!open) {
        setCatalog(undefined)
        return
      }
      setCatalog(initialCatalog)
      void refreshCatalog()
    }, [open, connectionScope])

    React.useEffect(() => {
      if (!open) return
      const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
          if (pendingConfirm !== undefined) setPendingConfirm(undefined)
          else if (showPermissions) setShowPermissions(false)
          else if (activePlugin !== undefined) {
            resetPluginState()
          } else {
            onClose()
          }
        }
      }
      document.addEventListener('keydown', onKeyDown)
      return () => document.removeEventListener('keydown', onKeyDown)
    }, [open, activePlugin, showPermissions, pendingConfirm, onClose])

    const loadScreen = async (plugin: PluginManifest, frame: ScreenFrame): Promise<void> => {
      const sessionGen = sessionGenRef.current
      const screenSeq = ++screenReqSeqRef.current
      const pluginId = plugin.pluginId
      setDocLoading(true)
      setDocError(undefined)
      try {
        const result = await control<PluginUiDescribeResult>('pluginPlatform.ui.describe', {
          pluginId,
          screenId: frame.screenId,
          ...(frame.params === undefined ? {} : { params: frame.params }),
        })
        if (
          sessionGenRef.current !== sessionGen
          || screenReqSeqRef.current !== screenSeq
          || activePluginIdRef.current !== pluginId
        ) {
          return
        }
        setDoc(result.document)
      } catch (error) {
        if (
          sessionGenRef.current !== sessionGen
          || screenReqSeqRef.current !== screenSeq
          || activePluginIdRef.current !== pluginId
        ) {
          return
        }
        setDocError(error instanceof Error ? error.message : t('pluginPlatformLoadFailed'))
      } finally {
        if (sessionGenRef.current === sessionGen && screenReqSeqRef.current === screenSeq) {
          setDocLoading(false)
        }
      }
    }

    const openPlugin = (plugin: PluginManifest): void => {
      if (plugin.status !== 'ready') return
      const initialFrame: ScreenFrame = { screenId: plugin.entryScreen ?? 'home' }
      sessionGenRef.current += 1
      screenReqSeqRef.current += 1
      actionReqSeqRef.current += 1
      inFlightActionSeqRef.current = undefined
      activePluginIdRef.current = plugin.pluginId
      setActivePlugin(plugin)
      setScreenStack([initialFrame])
      setDoc(undefined)
      setShowPermissions(false)
      clearScreenTransientState()
      void loadScreen(plugin, initialFrame)
    }

    const executeAction = async (actionId: string, payload?: Record<string, unknown>): Promise<void> => {
      if (activePlugin === undefined || inFlightActionSeqRef.current !== undefined) return
      const pluginSnapshot = activePlugin
      const currentFrame = screenStack[screenStack.length - 1]
      const screenId = doc?.screenId ?? currentFrame?.screenId ?? pluginSnapshot.entryScreen ?? 'home'
      const sessionGen = sessionGenRef.current
      const actionSeq = ++actionReqSeqRef.current
      inFlightActionSeqRef.current = actionSeq
      setInFlightActionId(actionId)
      setDocError(undefined)
      try {
        const result = await control<PluginUiActionResult>('pluginPlatform.ui.action', {
          pluginId: pluginSnapshot.pluginId,
          screenId,
          actionId,
          ...(payload === undefined ? {} : { payload }),
        })
        if (
          sessionGenRef.current !== sessionGen
          || actionReqSeqRef.current !== actionSeq
          || activePluginIdRef.current !== pluginSnapshot.pluginId
        ) {
          return
        }
        const hasToast = 'toast' in result && result.toast !== undefined
        if (hasToast) {
          setToast({ message: result.toast!.message, tone: result.toast!.tone })
        }
        if (result.kind === 'document') {
          setDoc(result.document)
          setScreenStack(prev => {
            if (prev.length === 0) return [{ screenId: result.document.screenId }]
            const top = prev[prev.length - 1]!
            if (top.screenId === result.document.screenId) return prev
            return [...prev.slice(0, -1), { screenId: result.document.screenId }]
          })
          setPendingConfirm(undefined)
          setFormStates({})
          setFormErrors({})
        } else if (result.kind === 'patch') {
          setDoc(prev => {
            if (prev === undefined || prev.screenId !== result.screenId) return prev
            return {
              ...prev,
              ...(result.title === undefined ? {} : { title: result.title }),
              ...(result.subtitle === undefined ? {} : { subtitle: result.subtitle }),
              ...(result.headerActions === undefined ? {} : { headerActions: result.headerActions }),
              ...(result.nodes === undefined ? {} : { nodes: result.nodes }),
              ...(result.sections === undefined ? {} : { sections: result.sections }),
              ...(result.footerActions === undefined ? {} : { footerActions: result.footerActions }),
            }
          })
        } else if (result.kind === 'navigate') {
          const nextFrame: ScreenFrame = {
            screenId: result.screenId,
            ...(result.params === undefined ? {} : { params: result.params }),
          }
          if (inFlightActionSeqRef.current === actionSeq) {
            inFlightActionSeqRef.current = undefined
          }
          clearScreenTransientState({ preserveToast: hasToast })
          setScreenStack(prev => (result.replace && prev.length > 0)
            ? [...prev.slice(0, -1), nextFrame]
            : [...prev, nextFrame])
          void loadScreen(pluginSnapshot, nextFrame)
        } else if (result.kind === 'open-harness-session') {
          setToast({ message: `${t('pluginPlatformSessionReady')}: ${result.sessionId}`, tone: 'info' })
        }
      } catch (error) {
        if (
          sessionGenRef.current !== sessionGen
          || actionReqSeqRef.current !== actionSeq
          || activePluginIdRef.current !== pluginSnapshot.pluginId
        ) {
          return
        }
        setDocError(error instanceof Error ? error.message : t('pluginPlatformActionFailed'))
      } finally {
        if (actionReqSeqRef.current === actionSeq) {
          if (inFlightActionSeqRef.current === actionSeq) {
            inFlightActionSeqRef.current = undefined
          }
          if (sessionGenRef.current === sessionGen) {
            setInFlightActionId(undefined)
          }
        }
      }
    }

    const triggerAction = (actionId: string, payload?: Record<string, unknown>, confirm?: DeclarativeUiConfirm): void => {
      if (inFlightActionSeqRef.current !== undefined) return
      if (confirm !== undefined) {
        setPendingConfirm({ confirm, actionId, payload })
        return
      }
      void executeAction(actionId, payload)
    }

    const triggerBinding = (binding?: DeclarativeUiActionBinding): void => {
      if (binding === undefined) return
      triggerAction(binding.actionId, binding.payload, binding.confirm)
    }

    const getFormValues = (form: DeclarativeUiFormNode): DeclarativeFormValues => {
      return formStates[form.formId] ?? createDeclarativeFormInitialValues(form)
    }

    const updateFormField = (form: DeclarativeUiFormNode, name: string, value: string | number | boolean): void => {
      setFormStates(prev => ({
        ...prev,
        [form.formId]: {
          ...(prev[form.formId] ?? createDeclarativeFormInitialValues(form)),
          [name]: value,
        },
      }))
    }

    const submitForm = (form: DeclarativeUiFormNode): void => {
      const values = getFormValues(form)
      const submission = buildDeclarativeFormSubmitPayload(form, values)
      if (!submission.valid) {
        setFormErrors(prev => ({ ...prev, [form.formId]: submission.errors }))
        return
      }
      setFormErrors(prev => ({ ...prev, [form.formId]: {} }))
      triggerAction(form.submitActionId, submission.payload, form.confirm)
    }

    const renderFormField = (form: DeclarativeUiFormNode, field: DeclarativeUiFormField): unknown => {
      const values = getFormValues(form)
      const currentValue = values[field.name]
      const errorText = formErrors[form.formId]?.[field.name]
      const disabled = field.disabled === true || inFlightActionId !== undefined

      let controlEl: unknown
      if (field.type === 'toggle') {
        controlEl = React.createElement('input', {
          type: 'checkbox',
          checked: currentValue === true,
          disabled,
          onChange: (event: Event) => {
            const target = event.target as HTMLInputElement
            updateFormField(form, field.name, target.checked)
          },
        })
      } else if (field.type === 'select') {
        controlEl = React.createElement('select', {
          value: typeof currentValue === 'string' ? currentValue : '',
          disabled,
          onChange: (event: Event) => {
            const target = event.target as HTMLSelectElement
            updateFormField(form, field.name, target.value)
          },
        }, field.options.map(opt => React.createElement('option', {
          key: opt.value,
          value: opt.value,
          disabled: opt.disabled,
        }, opt.label)))
      } else if (field.type === 'textarea') {
        controlEl = React.createElement('textarea', {
          value: typeof currentValue === 'string' ? currentValue : '',
          placeholder: field.placeholder,
          rows: field.rows ?? 3,
          disabled,
          onChange: (event: Event) => {
            const target = event.target as HTMLTextAreaElement
            updateFormField(form, field.name, target.value)
          },
        })
      } else {
        controlEl = React.createElement('input', {
          type: field.type === 'number' ? 'number' : 'text',
          value: currentValue === undefined ? '' : String(currentValue),
          placeholder: field.placeholder,
          min: field.type === 'number' ? field.min : undefined,
          max: field.type === 'number' ? field.max : undefined,
          step: field.type === 'number' ? field.step : undefined,
          disabled,
          onChange: (event: Event) => {
            const target = event.target as HTMLInputElement
            updateFormField(form, field.name, field.type === 'number' ? target.value : target.value)
          },
        })
      }

      return React.createElement('label', { key: field.name, className: `dshRemoteAppField${field.type === 'toggle' ? ' isToggle' : ''}` },
        React.createElement('span', { className: 'dshRemoteAppFieldLabel' }, `${field.label}${field.required ? ' *' : ''}`),
        controlEl,
        field.helpText ? React.createElement('small', { className: 'dshRemoteAppFieldHelp' }, field.helpText) : null,
        errorText ? React.createElement('small', { className: 'dshRemoteAppFieldError' }, errorText) : null)
    }

    const renderNode = (node: DeclarativeUiNode, index: number): unknown => {
      const key = node.id ?? `${node.type}-${index}`
      switch (node.type) {
        case 'text':
          return React.createElement('p', {
            key,
            className: `dshRemoteAppText isTone-${node.tone ?? 'default'} isSize-${node.size ?? 'md'}`,
          }, node.content)
        case 'markdown':
          return React.createElement('pre', { key, className: 'dshRemoteAppMarkdown' }, node.content)
        case 'badge':
          return React.createElement('span', { key, className: `dshRemoteAppBadge isTone-${node.tone ?? 'neutral'}` }, node.label)
        case 'metric':
          return React.createElement('div', { key, className: 'dshRemoteAppMetric' },
            React.createElement('span', { className: 'dshRemoteAppMetricLabel' }, node.label),
            React.createElement('strong', { className: 'dshRemoteAppMetricValue' }, node.value),
            node.delta ? React.createElement('small', { className: `dshRemoteAppMetricDelta isTone-${node.tone ?? 'neutral'}` }, node.delta) : null,
            node.hint ? React.createElement('small', { className: 'dshRemoteAppFieldHelp' }, node.hint) : null)
        case 'key-value':
          return React.createElement('dl', { key, className: 'dshRemoteAppKv' },
            node.items.map((item, idx) => React.createElement('div', { key: `${item.key}-${idx}` },
              React.createElement('dt', null, item.key),
              React.createElement('dd', { className: item.monospace ? 'isMono' : undefined }, item.value))))
        case 'banner':
          return React.createElement('div', { key, className: `dshRemoteAppBanner isVariant-${node.variant}` },
            node.title ? React.createElement('strong', null, node.title) : null,
            React.createElement('p', null, node.message),
            node.action ? React.createElement('button', {
              type: 'button',
              disabled: inFlightActionId !== undefined,
              onClick: () => triggerBinding(node.action),
            }, node.action.label ?? t('pluginPlatformOpen')) : null)
        case 'progress': {
          const max = node.max ?? 100
          const percent = max > 0 ? Math.max(0, Math.min(100, Math.round((node.value / max) * 100))) : 0
          return React.createElement('div', { key, className: 'dshRemoteAppProgress' },
            React.createElement('div', { className: 'dshRemoteAppProgressHead' },
              React.createElement('span', null, node.label ?? t('pluginPlatformProgress')),
              React.createElement('span', null, `${percent}%`)),
            React.createElement('progress', { value: percent, max: 100 }),
            node.hint ? React.createElement('small', { className: 'dshRemoteAppFieldHelp' }, node.hint) : null)
        }
        case 'empty-state':
          return React.createElement('div', { key, className: 'dshRemoteAppEmpty' },
            React.createElement('strong', null, node.title),
            node.description ? React.createElement('p', null, node.description) : null,
            node.action ? React.createElement('button', {
              type: 'button',
              disabled: inFlightActionId !== undefined,
              onClick: () => triggerBinding(node.action),
            }, node.action.label ?? t('pluginPlatformOpen')) : null)
        case 'divider':
          return React.createElement('div', { key, className: 'dshRemoteAppDivider' },
            node.label ? React.createElement('span', null, node.label) : null)
        case 'section':
        case 'card':
          return React.createElement('section', { key, className: `dshRemoteAppCard isKind-${node.type}` },
            (node.title || node.subtitle) ? React.createElement('header', { className: 'dshRemoteAppCardHead' },
              node.title ? React.createElement('strong', null, node.title) : null,
              node.subtitle ? React.createElement('p', null, node.subtitle) : null) : null,
            React.createElement('div', { className: 'dshRemoteAppCardBody' },
              node.children.map((child, idx) => renderNode(child, idx))))
        case 'list':
          return node.items.length === 0
            ? React.createElement('p', { key, className: 'dshRemoteAppFieldHelp' }, node.emptyText ?? t('pluginPlatformEmpty'))
            : React.createElement('ul', { key, className: 'dshRemoteAppList' },
              node.items.map(item => React.createElement('li', { key: item.id },
                React.createElement('button', {
                  type: 'button',
                  disabled: item.disabled === true || item.action === undefined || inFlightActionId !== undefined,
                  onClick: () => triggerBinding(item.action),
                },
                React.createElement('span', { className: 'dshRemoteAppListMain' },
                  React.createElement('strong', null, item.title),
                  item.subtitle ? React.createElement('small', null, item.subtitle) : null),
                item.badge ? React.createElement('span', { className: `dshRemoteAppBadge isTone-${item.badge.tone ?? 'neutral'}` }, item.badge.label) : null,
                item.trailingText ? React.createElement('span', { className: 'dshRemoteAppListTrailing' }, item.trailingText) : null))))
        case 'tabs': {
          const currentTabId = selectedTabs[key] ?? node.activeTabId ?? node.tabs[0]?.id
          const activeTab = node.tabs.find(tab => tab.id === currentTabId) ?? node.tabs[0]
          return React.createElement('div', { key, className: 'dshRemoteAppTabs' },
            React.createElement('div', { className: 'dshRemoteAppTabBar', role: 'tablist' },
              node.tabs.map(tab => React.createElement('button', {
                key: tab.id,
                type: 'button',
                role: 'tab',
                'aria-selected': tab.id === activeTab?.id,
                className: tab.id === activeTab?.id ? 'isActive' : undefined,
                onClick: () => setSelectedTabs(prev => ({ ...prev, [key]: tab.id })),
              }, tab.label))),
            activeTab ? React.createElement('div', { className: 'dshRemoteAppCardBody' },
              activeTab.children.map((child, idx) => renderNode(child, idx))) : null)
        }
        case 'action-button':
          return React.createElement('button', {
            key,
            type: 'button',
            className: `dshRemoteAppActionBtn isVariant-${node.variant ?? 'secondary'}`,
            disabled: node.disabled === true || inFlightActionId !== undefined,
            onClick: () => triggerAction(node.actionId, node.payload, node.confirm),
          }, inFlightActionId === node.actionId ? t('pluginPlatformSubmitting') : node.label)
        case 'form':
          return React.createElement('form', {
            key,
            className: 'dshRemoteAppForm',
            onSubmit: (event: Event) => {
              event.preventDefault()
              submitForm(node)
            },
          },
          node.title ? React.createElement('strong', null, node.title) : null,
          node.description ? React.createElement('p', { className: 'dshRemoteAppFieldHelp' }, node.description) : null,
          node.fields.map(field => renderFormField(node, field)),
          React.createElement('button', {
            type: 'submit',
            className: `dshRemoteAppActionBtn isVariant-${node.submitVariant ?? 'primary'}`,
            disabled: inFlightActionId !== undefined,
          }, inFlightActionId === node.submitActionId ? t('pluginPlatformSubmitting') : (node.submitLabel ?? t('pluginPlatformSubmit'))))
        case 'unknown':
          return React.createElement('div', { key, className: 'dshRemoteAppUnknown' },
            React.createElement('strong', null, `${t('pluginPlatformUnknownNode')}: ${node.originalType}`),
            node.fallbackText ? React.createElement('p', null, node.fallbackText) : null)
      }
    }

    if (!open) return null

    const allNodes: DeclarativeUiNode[] = [
      ...(doc?.nodes ?? []),
      ...(doc?.sections ?? []),
    ]
    const grouped = groupPluginsByStatus(catalog?.plugins ?? [])
    const groupEntries: ReadonlyArray<[PluginStatus, readonly PluginManifest[]]> = [
      ['ready', grouped.ready],
      ['disabled-on-host', grouped.disabledOnHost],
      ['host-upgrade-required', grouped.hostUpgradeRequired],
      ['unavailable', grouped.unavailable],
      ['error', grouped.error],
    ]

    return renderBodyPortal(portal, React.createElement('div', {
      className: 'dshRemoteAppCenterBackdrop',
      role: 'presentation',
      onMouseDown: (event: MouseEvent) => { if (event.target === event.currentTarget) onClose() },
    }, React.createElement('section', {
      className: 'dshRemotePage dshRemoteAppCenterModal',
      role: 'dialog',
      'aria-label': t('pluginPlatformAppCenter'),
    },
    React.createElement('header', { className: 'dshRemotePageHeader' },
      React.createElement('div', { className: 'dshRemotePageTitleRow' },
        activePlugin !== undefined ? React.createElement('button', {
          type: 'button',
          className: 'dshRemoteAppBackBtn',
          onClick: () => {
            if (screenStack.length > 1) {
              const nextStack = screenStack.slice(0, -1)
              invalidateActiveAction()
              setScreenStack(nextStack)
              clearScreenTransientState()
              void loadScreen(activePlugin, nextStack[nextStack.length - 1]!)
            } else {
              resetPluginState()
            }
          },
        }, '←') : null,
        React.createElement('strong', null, activePlugin !== undefined ? (doc?.title ?? activePlugin.displayName) : t('pluginPlatformAppCenter'))),
      React.createElement('div', { className: 'dshRemotePageActions' },
        activePlugin !== undefined && doc?.headerActions && doc.headerActions.length > 0
          ? doc.headerActions.map((action, index) => renderNode(action, index))
          : null,
        activePlugin !== undefined ? React.createElement('button', {
          type: 'button',
          onClick: () => setShowPermissions(value => !value),
        }, t('pluginPlatformPermissions')) : null,
        (activePlugin === undefined || doc?.refreshable !== false) ? React.createElement('button', {
          type: 'button',
          disabled: activePlugin !== undefined ? docLoading : catalogLoading,
          onClick: () => {
            if (activePlugin !== undefined) {
              const frame = screenStack[screenStack.length - 1] ?? { screenId: activePlugin.entryScreen ?? 'home' }
              void loadScreen(activePlugin, frame)
            } else {
              void refreshCatalog()
            }
          },
        }, t('refreshRemoteShort')) : null,
        React.createElement('button', {
          type: 'button',
          'aria-label': t('close'),
          onClick: onClose,
        }, '×')),
      React.createElement('p', null, activePlugin !== undefined
        ? (doc?.subtitle ?? activePlugin.description ?? hostName)
        : t('pluginPlatformAppCenterHint', { name: hostName }))),

    React.createElement('div', { className: 'dshRemotePageBody' },
      toast !== undefined ? React.createElement('div', { className: `dshRemoteAppBanner isVariant-${toast.tone === 'error' ? 'error' : toast.tone === 'success' ? 'success' : 'info'}` },
        React.createElement('p', null, toast.message),
        React.createElement('button', { type: 'button', onClick: () => setToast(undefined) }, t('close'))) : null,

      pendingConfirm !== undefined ? React.createElement('div', { className: 'dshRemoteAppConfirm' },
        React.createElement('strong', null, pendingConfirm.confirm.title),
        React.createElement('p', null, pendingConfirm.confirm.message),
        React.createElement('div', { className: 'dshRemoteAppConfirmActions' },
          React.createElement('button', { type: 'button', onClick: () => setPendingConfirm(undefined) }, pendingConfirm.confirm.cancelLabel ?? t('cancelAddWorkspace')),
          React.createElement('button', {
            type: 'button',
            className: 'isPrimary',
            onClick: () => {
              const target = pendingConfirm
              setPendingConfirm(undefined)
              void executeAction(target.actionId, target.payload)
            },
          }, pendingConfirm.confirm.confirmLabel ?? t('pluginPlatformConfirm')))) : null,

      activePlugin !== undefined && showPermissions ? React.createElement('div', { className: 'dshRemoteAppCard' },
        React.createElement('strong', null, t('pluginPlatformPermissions')),
        React.createElement('p', { className: 'dshRemoteAppFieldHelp' }, permissionSummaryLine(activePlugin, t)),
        activePlugin.permissionsSummary.grantedEndpoints && activePlugin.permissionsSummary.grantedEndpoints.length > 0
          ? React.createElement('p', { className: 'dshRemoteAppFieldHelp' },
            activePlugin.permissionsSummary.grantedEndpoints.join(' · '))
          : null,
        activePlugin.permissionsSummary.pendingEndpoints && activePlugin.permissionsSummary.pendingEndpoints.length > 0
          ? React.createElement('p', { className: 'dshRemoteAppFieldHelp' },
            `${t('remoteRpcPending')}: ${activePlugin.permissionsSummary.pendingEndpoints.join(' · ')}`)
          : null,
        React.createElement('p', { className: 'dshRemoteAppFieldHelp' }, t('pluginPlatformPermissionsReadOnlyNote'))) : null,

      activePlugin === undefined
        ? React.createElement(React.Fragment, null,
          catalogError ? React.createElement('p', { className: 'dshRemoteAppFieldError' }, catalogError) : null,
          (catalog?.plugins.length ?? 0) === 0
            ? React.createElement('div', { className: 'dshRemoteAppEmpty' },
              React.createElement('strong', null, t('pluginPlatformEmpty')),
              React.createElement('p', null, t('pluginPlatformAppCenterEmptyHint')))
            : groupEntries.filter(([, items]) => items.length > 0).map(([status, items]) => React.createElement('div', {
              key: status,
              className: 'dshRemoteAppGroup',
            },
            React.createElement('h3', { className: 'dshRemoteAppGroupTitle' }, statusHeading(status, t)),
            React.createElement('div', { className: 'dshRemoteAppGroupList' },
              items.map(plugin => React.createElement('div', { key: plugin.pluginId, className: 'dshRemoteAppRow' },
                React.createElement('div', { className: 'dshRemoteAppRowInfo' },
                  React.createElement('div', { className: 'dshRemoteAppRowTitle' },
                    React.createElement('strong', null, plugin.displayName),
                    plugin.version ? React.createElement('small', null, `v${plugin.version}`) : null),
                  plugin.description ? React.createElement('p', null, plugin.description) : null,
                  React.createElement('small', { className: 'dshRemoteAppFieldHelp' }, permissionSummaryLine(plugin, t)),
                  plugin.status !== 'ready'
                    ? React.createElement('small', { className: 'dshRemoteAppFieldHelp' }, readOnlyGuidance(plugin, t))
                    : null),
                plugin.status === 'ready'
                  ? React.createElement('button', {
                    type: 'button',
                    className: 'dshRemoteAppActionBtn isVariant-primary',
                    onClick: () => openPlugin(plugin),
                  }, t('pluginPlatformOpen'))
                  : React.createElement('span', { className: 'dshRemoteAppBadge isTone-neutral' }, statusHeading(plugin.status, t))))))))
        : React.createElement(React.Fragment, null,
          docLoading && doc === undefined ? React.createElement('p', { className: 'dshRemoteAppFieldHelp' }, t('pluginPlatformLoadingScreen')) : null,
          docError ? React.createElement('p', { className: 'dshRemoteAppFieldError' }, docError) : null,
          allNodes.map((node, index) => renderNode(node, index)),
          doc?.footerActions && doc.footerActions.length > 0
            ? React.createElement('div', { className: 'dshRemoteAppFooterActions' },
              doc.footerActions.map((action, index) => renderNode(action, index)))
            : null)))))
  }

  return PluginPlatformAppCenter
}
