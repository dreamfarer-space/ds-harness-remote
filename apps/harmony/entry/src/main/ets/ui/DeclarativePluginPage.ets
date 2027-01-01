import {
  buildDeclarativeFormSubmitPayload,
  createDeclarativeFormInitialValues,
  DeclarativeActionButtonConfig,
  DeclarativeConfirmConfig,
  DeclarativeFormField,
  DeclarativeFormOption,
  DeclarativeKeyValueItem,
  DeclarativeListItem,
  DeclarativeTabItem,
  DeclarativeUiDocument,
  DeclarativeUiNode,
  PluginManifest,
} from '../net/PluginPlatform';
import { t } from '../services/I18n';
import { lightPalette, Palette } from '../services/Theme';
import { ScreenHeader } from './ScreenHeader';

@Component
export struct DeclarativePluginPage {
  @Prop palette: Palette = lightPalette();
  @Prop plugin: PluginManifest = new PluginManifest();
  @Prop document: DeclarativeUiDocument | undefined = undefined;
  @Prop loading: boolean = false;
  @Prop error: string = '';
  @Prop inFlightActionId: string = '';
  @Prop toastMessage: string = '';
  onBack: () => void = () => {};
  onRefresh: () => void = () => {};
  onAction: (actionId: string, payload: Record<string, Object>) => void = () => {};
  onDismissToast: () => void = () => {};

  @State formValues: Record<string, string> = {};
  @State formErrors: Record<string, string> = {};
  @State selectedTabs: Record<string, string> = {};

  private fieldKey(formId: string, fieldName: string): string {
    return formId + '::' + fieldName;
  }

  private getFieldValue(formNode: DeclarativeUiNode, field: DeclarativeFormField): string {
    const key = this.fieldKey(formNode.id, field.name);
    if (this.formValues[key] !== undefined) {
      return this.formValues[key];
    }
    const defaults = createDeclarativeFormInitialValues(formNode);
    return defaults[field.name] ?? '';
  }

  private setFieldValue(formId: string, fieldName: string, value: string): void {
    const next: Record<string, string> = {};
    const keys = Object.keys(this.formValues);
    for (let i = 0; i < keys.length; i++) {
      next[keys[i]] = this.formValues[keys[i]];
    }
    next[this.fieldKey(formId, fieldName)] = value;
    this.formValues = next;
  }

  private dispatchWithConfirm(
    actionId: string,
    payload: Record<string, Object>,
    confirm?: DeclarativeConfirmConfig,
  ): void {
    if (this.inFlightActionId.length > 0 || actionId.length === 0) {
      return;
    }
    if (confirm !== undefined) {
      AlertDialog.show({
        title: confirm.title || t('确认操作'),
        message: confirm.message || t('确定要执行该操作吗？'),
        primaryButton: { value: confirm.cancelLabel || t('取消'), action: () => {} },
        secondaryButton: {
          value: confirm.confirmLabel || t('确认'),
          action: () => { this.onAction(actionId, payload); }
        }
      });
      return;
    }
    this.onAction(actionId, payload);
  }

  private submitForm(formNode: DeclarativeUiNode): void {
    const values: Record<string, string> = {};
    for (let i = 0; i < formNode.fields.length; i++) {
      const f = formNode.fields[i];
      values[f.name] = this.getFieldValue(formNode, f);
    }
    const submission = buildDeclarativeFormSubmitPayload(formNode, values);
    const nextErrors: Record<string, string> = {};
    const errKeys = Object.keys(submission.errors);
    for (let i = 0; i < errKeys.length; i++) {
      nextErrors[this.fieldKey(formNode.id, errKeys[i])] = submission.errors[errKeys[i]];
    }
    this.formErrors = nextErrors;
    if (!submission.valid || submission.payload === undefined) {
      return;
    }
    this.dispatchWithConfirm(formNode.actionId, submission.payload, formNode.confirm);
  }

  private showPermissionsDialog(): void {
    const perm = this.plugin.permissionsSummary;
    const lines: string[] = [];
    lines.push((perm.readOnly ? t('只读访问') : t('读写访问')));
    if (this.plugin.packageName.length > 0) {
      lines.push(this.plugin.packageName);
    }
    if (perm.declaredActions.length > 0) {
      lines.push(t('允许方法') + ': ' + perm.declaredActions.join(', '));
    }
    if (perm.grantedEndpoints.length > 0) {
      lines.push(perm.grantedEndpoints.join('\n'));
    }
    if (perm.pendingEndpoints.length > 0) {
      lines.push('[pending] ' + perm.pendingEndpoints.join(', '));
    }
    if (perm.notes.length > 0) {
      lines.push(perm.notes.join('\n'));
    }
    lines.push(t('权限仅可在主机本地 DSH Remote 设置中调整。'));
    AlertDialog.show({
      title: t('权限摘要'),
      message: lines.join('\n'),
      confirm: { value: t('知道了'), action: () => {} }
    });
  }

  private toneColor(tone: string): string {
    if (tone === 'success') return this.palette.success;
    if (tone === 'danger' || tone === 'error') return this.palette.danger;
    if (tone === 'info' || tone === 'primary') return this.palette.primary;
    return this.palette.text2;
  }

  private activeTabFor(node: DeclarativeUiNode): string {
    const chosen = this.selectedTabs[node.id];
    if (chosen !== undefined && chosen.length > 0) {
      return chosen;
    }
    return node.activeTabId.length > 0 ? node.activeTabId : (node.tabs.length > 0 ? node.tabs[0].id : '');
  }

  private selectTab(nodeId: string, tabId: string): void {
    const next: Record<string, string> = {};
    const keys = Object.keys(this.selectedTabs);
    for (let i = 0; i < keys.length; i++) {
      next[keys[i]] = this.selectedTabs[keys[i]];
    }
    next[nodeId] = tabId;
    this.selectedTabs = next;
  }

  @Builder
  RenderFormField(formNode: DeclarativeUiNode, field: DeclarativeFormField) {
    Column({ space: 6 }) {
      Row() {
        Text(field.label + (field.required ? ' *' : ''))
          .fontSize(14)
          .fontColor(this.palette.text)
          .layoutWeight(1)
        if (field.fieldType === 'toggle') {
          Toggle({ type: ToggleType.Switch, isOn: this.getFieldValue(formNode, field) === 'true' })
            .selectedColor(this.palette.primary)
            .enabled(!field.disabled && this.inFlightActionId.length === 0)
            .onChange((checked: boolean) => {
              if (!field.disabled) {
                this.setFieldValue(formNode.id, field.name, String(checked));
              }
            })
        }
      }
      .width('100%')

      if (field.fieldType === 'textarea') {
        TextArea({ text: this.getFieldValue(formNode, field), placeholder: field.placeholder })
          .height(84)
          .fontSize(14)
          .fontColor(this.palette.text)
          .backgroundColor(this.palette.inputBg)
          .enabled(!field.disabled && this.inFlightActionId.length === 0)
          .onChange((val: string) => {
            if (!field.disabled) {
              this.setFieldValue(formNode.id, field.name, val);
            }
          })
      } else if (field.fieldType === 'select') {
        Row({ space: 8 }) {
          ForEach(field.options, (opt: DeclarativeFormOption) => {
            Button(opt.label)
              .height(34)
              .fontSize(13)
              .backgroundColor(this.getFieldValue(formNode, field) === opt.value ? this.palette.primary : this.palette.chip)
              .fontColor(this.getFieldValue(formNode, field) === opt.value ? this.palette.onInverse : this.palette.text)
              .enabled(!field.disabled && !opt.disabled && this.inFlightActionId.length === 0)
              .onClick(() => {
                if (!field.disabled && !opt.disabled) {
                  this.setFieldValue(formNode.id, field.name, opt.value);
                }
              })
          }, (opt: DeclarativeFormOption) => opt.value)
        }
        .width('100%')
      } else if (field.fieldType !== 'toggle') {
        TextInput({ text: this.getFieldValue(formNode, field), placeholder: field.placeholder })
          .height(42)
          .fontSize(14)
          .fontColor(this.palette.text)
          .backgroundColor(this.palette.inputBg)
          .enabled(!field.disabled && this.inFlightActionId.length === 0)
          .onChange((val: string) => {
            if (!field.disabled) {
              this.setFieldValue(formNode.id, field.name, val);
            }
          })
      }

      if (field.helperText.length > 0) {
        Text(field.helperText).fontSize(12).fontColor(this.palette.text3)
      }
      if ((this.formErrors[this.fieldKey(formNode.id, field.name)] ?? '').length > 0) {
        Text(t('请检查输入内容')).fontSize(12).fontColor(this.palette.danger)
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  RenderNode(node: DeclarativeUiNode) {
    if (node.type === 'text') {
      Text(node.text)
        .fontSize(node.variant === 'heading' ? 18 : node.variant === 'caption' ? 12 : 14)
        .fontWeight(node.variant === 'heading' ? FontWeight.Bold : FontWeight.Normal)
        .fontColor(node.variant === 'caption' ? this.palette.text3 : this.palette.text)
        .width('100%')
    } else if (node.type === 'markdown') {
      Text(node.text)
        .fontSize(14)
        .fontColor(this.palette.text)
        .width('100%')
    } else if (node.type === 'badge') {
      Text(node.label || node.text)
        .fontSize(12)
        .fontColor(this.toneColor(node.tone))
        .padding({ left: 10, right: 10, top: 4, bottom: 4 })
        .backgroundColor(this.palette.chip)
        .borderRadius(10)
    } else if (node.type === 'metric') {
      Column({ space: 4 }) {
        Text(node.label).fontSize(12).fontColor(this.palette.text3)
        Text(node.value).fontSize(22).fontWeight(FontWeight.Bold).fontColor(this.palette.text)
        if (node.delta.length > 0) {
          Text(node.delta).fontSize(12).fontColor(this.toneColor(node.tone))
        }
      }
      .width('100%')
      .padding(14)
      .backgroundColor(this.palette.card)
      .borderRadius(14)
      .alignItems(HorizontalAlign.Start)
    } else if (node.type === 'key-value') {
      Column({ space: 8 }) {
        ForEach(node.items, (kv: DeclarativeKeyValueItem) => {
          Row() {
            Text(kv.label).fontSize(13).fontColor(this.palette.text3).layoutWeight(1)
            Text(kv.value).fontSize(13).fontColor(this.palette.text)
          }
          .width('100%')
        }, (kv: DeclarativeKeyValueItem) => kv.label + ':' + kv.value)
      }
      .width('100%')
      .padding(14)
      .backgroundColor(this.palette.card)
      .borderRadius(14)
    } else if (node.type === 'banner') {
      Column({ space: 6 }) {
        if (node.title.length > 0) {
          Text(node.title).fontSize(14).fontWeight(FontWeight.Medium).fontColor(this.toneColor(node.tone))
        }
        if (node.text.length > 0) {
          Text(node.text).fontSize(13).fontColor(this.palette.text2)
        }
        if (node.action !== undefined) {
          Button(node.action.label)
            .height(34)
            .fontSize(12)
            .backgroundColor(node.action.variant === 'primary' ? this.palette.primary : this.palette.card)
            .fontColor(node.action.variant === 'primary' ? this.palette.onInverse : this.palette.text)
            .enabled(!node.action.disabled && this.inFlightActionId.length === 0)
            .onClick(() => {
              if (node.action !== undefined) {
                this.dispatchWithConfirm(node.action.actionId, node.action.payload ?? {}, node.action.confirm);
              }
            })
        }
      }
      .width('100%')
      .padding(12)
      .backgroundColor(this.palette.chip)
      .borderRadius(12)
      .alignItems(HorizontalAlign.Start)
    } else if (node.type === 'progress') {
      Column({ space: 6 }) {
        Row() {
          Text(node.label || t('进度')).fontSize(13).fontColor(this.palette.text2).layoutWeight(1)
          Text(node.percent + '%').fontSize(13).fontColor(this.palette.text)
        }
        .width('100%')
        Progress({ value: node.percent, total: 100, type: ProgressType.Linear })
          .width('100%')
          .color(this.palette.primary)
      }
      .width('100%')
      .padding(12)
      .backgroundColor(this.palette.card)
      .borderRadius(12)
    } else if (node.type === 'empty-state') {
      Column({ space: 8 }) {
        Text(node.title || t('暂无内容')).fontSize(15).fontColor(this.palette.text)
        if (node.description.length > 0) {
          Text(node.description).fontSize(13).fontColor(this.palette.text3)
        }
        if (node.action !== undefined) {
          Button(node.action.label)
            .height(36)
            .fontSize(13)
            .backgroundColor(node.action.variant === 'primary' ? this.palette.primary : this.palette.chip)
            .fontColor(node.action.variant === 'primary' ? this.palette.onInverse : this.palette.text)
            .enabled(!node.action.disabled && this.inFlightActionId.length === 0)
            .onClick(() => {
              if (node.action !== undefined) {
                this.dispatchWithConfirm(node.action.actionId, node.action.payload ?? {}, node.action.confirm);
              }
            })
        }
      }
      .width('100%')
      .padding(20)
      .backgroundColor(this.palette.card)
      .borderRadius(14)
      .alignItems(HorizontalAlign.Center)
    } else if (node.type === 'divider') {
      Divider().color(this.palette.border).strokeWidth(0.5)
    } else if (node.type === 'section' || node.type === 'card') {
      Column({ space: 10 }) {
        if (node.title.length > 0) {
          Text(node.title).fontSize(15).fontWeight(FontWeight.Medium).fontColor(this.palette.text)
        }
        if (node.subtitle.length > 0) {
          Text(node.subtitle).fontSize(12).fontColor(this.palette.text3)
        }
        ForEach(node.children, (child: DeclarativeUiNode) => {
          this.RenderNode(child)
        }, (child: DeclarativeUiNode) => child.id)
      }
      .width('100%')
      .padding(14)
      .backgroundColor(this.palette.card)
      .borderRadius(16)
      .alignItems(HorizontalAlign.Start)
    } else if (node.type === 'list') {
      Column() {
        ForEach(node.listItems, (item: DeclarativeListItem) => {
          Row({ space: 10 }) {
            Column({ space: 3 }) {
              Text(item.title).fontSize(14).fontColor(this.palette.text)
              if (item.subtitle.length > 0) {
                Text(item.subtitle).fontSize(12).fontColor(this.palette.text3)
              }
            }
            .layoutWeight(1)
            .alignItems(HorizontalAlign.Start)
            if (item.trailing.length > 0) {
              Text(item.trailing).fontSize(12).fontColor(this.palette.text2)
            }
          }
          .width('100%')
          .padding(12)
          .opacity(item.disabled ? 0.5 : 1)
          .border({ width: { bottom: 0.5 }, color: this.palette.border })
          .onClick(() => {
            if (!item.disabled && item.actionId.length > 0) {
              this.dispatchWithConfirm(item.actionId, item.payload ?? {}, item.confirm);
            }
          })
        }, (item: DeclarativeListItem) => item.id)
      }
      .width('100%')
      .backgroundColor(this.palette.card)
      .borderRadius(14)
      .clip(true)
    } else if (node.type === 'tabs') {
      Column({ space: 10 }) {
        Row({ space: 8 }) {
          ForEach(node.tabs, (tab: DeclarativeTabItem) => {
            Button(tab.label)
              .height(34)
              .fontSize(13)
              .backgroundColor(this.activeTabFor(node) === tab.id ? this.palette.primary : this.palette.chip)
              .fontColor(this.activeTabFor(node) === tab.id ? this.palette.onInverse : this.palette.text)
              .onClick(() => { this.selectTab(node.id, tab.id); })
          }, (tab: DeclarativeTabItem) => tab.id)
        }
        .width('100%')
        ForEach(node.tabs, (tab: DeclarativeTabItem) => {
          if (this.activeTabFor(node) === tab.id) {
            Column({ space: 10 }) {
              ForEach(tab.children, (child: DeclarativeUiNode) => {
                this.RenderNode(child)
              }, (child: DeclarativeUiNode) => child.id)
            }
            .width('100%')
          }
        }, (tab: DeclarativeTabItem) => tab.id + ':content')
      }
      .width('100%')
    } else if (node.type === 'action-button' && node.action !== undefined) {
      Button(this.inFlightActionId === node.action.actionId ? t('提交中') : node.action.label)
        .width('100%')
        .height(42)
        .backgroundColor(node.action.variant === 'danger' ? this.palette.danger
          : node.action.variant === 'primary' ? this.palette.primary : this.palette.chip)
        .fontColor(node.action.variant === 'primary' || node.action.variant === 'danger'
          ? this.palette.onInverse : this.palette.text)
        .enabled(!node.action.disabled && this.inFlightActionId.length === 0)
        .onClick(() => {
          if (node.action !== undefined) {
            this.dispatchWithConfirm(node.action.actionId, node.action.payload ?? {}, node.action.confirm);
          }
        })
    } else if (node.type === 'form') {
      Column({ space: 12 }) {
        ForEach(node.fields, (field: DeclarativeFormField) => {
          this.RenderFormField(node, field)
        }, (field: DeclarativeFormField) => field.name)
        Button(this.inFlightActionId === node.actionId ? t('提交中') : (node.submitLabel || t('提交')))
          .width('100%')
          .height(42)
          .backgroundColor(this.palette.primary)
          .fontColor(this.palette.onInverse)
          .enabled(this.inFlightActionId.length === 0)
          .onClick(() => { this.submitForm(node); })
      }
      .width('100%')
      .padding(14)
      .backgroundColor(this.palette.card)
      .borderRadius(16)
    } else {
      Column({ space: 4 }) {
        Text(t('不支持的组件类型') + ': ' + (node.originalType || node.type))
          .fontSize(13)
          .fontColor(this.palette.text2)
        if (node.text.length > 0) {
          Text(node.text).fontSize(12).fontColor(this.palette.text3)
        }
      }
      .width('100%')
      .padding(12)
      .backgroundColor(this.palette.chip)
      .borderRadius(12)
      .alignItems(HorizontalAlign.Start)
    }
  }

  build() {
    Column() {
      Row({ space: 8 }) {
        ScreenHeader({
          palette: this.palette,
          title: this.document !== undefined && this.document.title.length > 0 ? this.document.title : this.plugin.name,
          onBack: this.onBack
        })
          .layoutWeight(1)
        if (this.document !== undefined && this.document.headerActions.length > 0) {
          ForEach(this.document.headerActions, (action: DeclarativeActionButtonConfig) => {
            Button(action.label)
              .height(34)
              .fontSize(12)
              .backgroundColor(action.variant === 'primary' ? this.palette.primary : this.palette.chip)
              .fontColor(action.variant === 'primary' ? this.palette.onInverse : this.palette.text)
              .enabled(!action.disabled && this.inFlightActionId.length === 0)
              .onClick(() => {
                this.dispatchWithConfirm(action.actionId, action.payload ?? {}, action.confirm);
              })
          }, (action: DeclarativeActionButtonConfig) => action.actionId)
        }
        Button(t('权限'))
          .height(34)
          .fontSize(12)
          .backgroundColor(this.palette.chip)
          .fontColor(this.palette.text)
          .onClick(() => { this.showPermissionsDialog(); })
        if (this.document === undefined || this.document.refreshable) {
          Button(this.loading ? t('加载中') : t('刷新'))
            .height(34)
            .fontSize(12)
            .backgroundColor(this.palette.chip)
            .fontColor(this.palette.text)
            .enabled(!this.loading)
            .onClick(() => { this.onRefresh(); })
        }
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      if (this.toastMessage.length > 0) {
        Row() {
          Text(this.toastMessage)
            .fontSize(13)
            .fontColor(this.palette.text)
            .layoutWeight(1)
          Button(t('关闭'))
            .height(28)
            .fontSize(12)
            .backgroundColor(this.palette.card)
            .fontColor(this.palette.text2)
            .onClick(() => { this.onDismissToast(); })
        }
        .width('100%')
        .padding(10)
        .margin({ bottom: 8 })
        .backgroundColor(this.palette.chip)
        .borderRadius(12)
      }

      Scroll() {
        Column({ space: 12 }) {
          if (this.loading && this.document === undefined) {
            Text(t('正在加载插件页面…'))
              .fontSize(14)
              .fontColor(this.palette.text2)
              .padding(16)
          }
          if (this.error.length > 0) {
            Text(this.error)
              .fontSize(13)
              .fontColor(this.palette.danger)
              .width('100%')
          }
          if (this.document !== undefined) {
            if (this.document.subtitle.length > 0) {
              Text(this.document.subtitle)
                .fontSize(13)
                .fontColor(this.palette.text2)
                .width('100%')
            }
            ForEach(this.document.nodes, (node: DeclarativeUiNode) => {
              this.RenderNode(node)
            }, (node: DeclarativeUiNode) => node.id)

            ForEach(this.document.sections, (section: DeclarativeUiNode) => {
              this.RenderNode(section)
            }, (section: DeclarativeUiNode) => section.id)

            if (this.document.footerActions.length > 0) {
              Row({ space: 8 }) {
                ForEach(this.document.footerActions, (action: DeclarativeActionButtonConfig) => {
                  Button(action.label)
                    .height(40)
                    .layoutWeight(1)
                    .backgroundColor(action.variant === 'primary' ? this.palette.primary : this.palette.chip)
                    .fontColor(action.variant === 'primary' ? this.palette.onInverse : this.palette.text)
                    .enabled(!action.disabled && this.inFlightActionId.length === 0)
                    .onClick(() => {
                      this.dispatchWithConfirm(action.actionId, action.payload ?? {}, action.confirm);
                    })
                }, (action: DeclarativeActionButtonConfig) => action.actionId)
              }
              .width('100%')
              .padding({ top: 8 })
            }
          }
        }
        .width('100%')
        .padding({ top: 8, bottom: 20 })
      }
      .width('100%')
      .layoutWeight(1)
      .align(Alignment.Top)
    }
    .width('100%')
    .height('100%')
    .padding({ left: 16, right: 16 })
    .backgroundColor(this.palette.bg)
  }
}
