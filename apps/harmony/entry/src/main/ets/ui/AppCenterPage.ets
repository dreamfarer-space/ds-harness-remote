import {
  groupPluginsByStatus,
  PluginCatalogGroup,
  PluginManifest,
  PluginPlatformStatus,
} from '../net/PluginPlatform';
import { t } from '../services/I18n';
import { lightPalette, Palette } from '../services/Theme';
import { ScreenHeader } from './ScreenHeader';

@Component
export struct AppCenterPage {
  @Prop palette: Palette = lightPalette();
  @Prop supported: boolean = false;
  @Prop loading: boolean = false;
  @Prop error: string = '';
  @Prop plugins: PluginManifest[] = [];
  onBack: () => void = () => {};
  onRefresh: () => void = () => {};
  onOpenPlugin: (plugin: PluginManifest) => void = () => {};

  private statusTitle(status: PluginPlatformStatus): string {
    if (status === 'ready') return t('可用应用');
    if (status === 'disabled-on-host') return t('待主机授权');
    if (status === 'host-upgrade-required') return t('需升级主机');
    if (status === 'unavailable') return t('暂不可用');
    return t('状态异常');
  }

  private statusBadgeColor(status: PluginPlatformStatus): string {
    if (status === 'ready') return this.palette.success;
    if (status === 'error') return this.palette.danger;
    return this.palette.text3;
  }

  private permissionSummaryText(plugin: PluginManifest): string {
    const perm = plugin.permissionsSummary;
    const mode = perm.readOnly ? t('只读访问') : t('读写访问');
    if (perm.allowedMethods.length > 0) {
      return mode + ' · ' + perm.allowedMethods.join('/');
    }
    return mode;
  }

  private showReadOnlyNotice(plugin: PluginManifest): void {
    const reason = plugin.statusReason.length > 0
      ? plugin.statusReason
      : (plugin.status === 'disabled-on-host'
        ? t('该插件默认关闭远程访问，请在主机本地 DSH Remote 设置中核对权限并开启授权。')
        : t('当前主机上该插件暂不可用，请在主机本地检查运行状态。'));
    AlertDialog.show({
      title: plugin.name,
      message: reason,
      confirm: { value: t('知道了'), action: () => {} }
    });
  }

  @Builder
  PluginRow(plugin: PluginManifest) {
    Column({ space: 6 }) {
      Row({ space: 10 }) {
        Column({ space: 3 }) {
          Row({ space: 8 }) {
            Text(plugin.name)
              .fontSize(15)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.palette.text)
            if (plugin.version.length > 0) {
              Text('v' + plugin.version)
                .fontSize(11)
                .fontColor(this.palette.text3)
            }
          }
          if (plugin.description.length > 0) {
            Text(plugin.description)
              .fontSize(13)
              .fontColor(this.palette.text2)
              .maxLines(2)
          }
          Text(this.permissionSummaryText(plugin))
            .fontSize(12)
            .fontColor(this.palette.text3)
        }
        .layoutWeight(1)
        .alignItems(HorizontalAlign.Start)

        if (plugin.status === 'ready') {
          Button(t('打开'))
            .height(34)
            .fontSize(13)
            .backgroundColor(this.palette.primary)
            .fontColor(this.palette.onInverse)
            .onClick(() => { this.onOpenPlugin(plugin); })
        } else {
          Text(this.statusTitle(plugin.status))
            .fontSize(12)
            .fontColor(this.statusBadgeColor(plugin.status))
            .padding({ left: 8, right: 8, top: 4, bottom: 4 })
            .backgroundColor(this.palette.chip)
            .borderRadius(8)
        }
      }
      .width('100%')

      if (plugin.status !== 'ready') {
        Text(plugin.statusReason.length > 0
          ? plugin.statusReason
          : t('仅支持在主机本地设置中开启授权，客户端不提供远程提权开关。'))
          .fontSize(12)
          .fontColor(this.palette.text3)
          .width('100%')
      }
    }
    .width('100%')
    .padding(14)
    .alignItems(HorizontalAlign.Start)
    .border({ width: { bottom: 0.5 }, color: this.palette.border })
    .onClick(() => {
      if (plugin.status === 'ready') {
        this.onOpenPlugin(plugin);
      } else {
        this.showReadOnlyNotice(plugin);
      }
    })
  }

  build() {
    Column() {
      Row() {
        ScreenHeader({ palette: this.palette, title: t('应用中心'), onBack: this.onBack })
          .layoutWeight(1)
        if (this.supported) {
          Button(this.loading ? t('刷新中') : t('刷新'))
            .height(34)
            .fontSize(13)
            .backgroundColor(this.palette.chip)
            .fontColor(this.palette.text)
            .enabled(!this.loading)
            .onClick(() => { this.onRefresh(); })
        }
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Scroll() {
        Column({ space: 14 }) {
          if (!this.supported) {
            Column({ space: 8 }) {
              Text(t('当前主机暂不支持应用中心'))
                .fontSize(15)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.palette.text)
              Text(t('该主机未宣告 plugin.platform.v1 能力，既有会话与内置功能不受影响。'))
                .fontSize(13)
                .fontColor(this.palette.text2)
            }
            .width('100%')
            .padding(16)
            .backgroundColor(this.palette.card)
            .borderRadius(16)
            .alignItems(HorizontalAlign.Start)
          } else {
            if (this.error.length > 0) {
              Text(this.error)
                .fontSize(13)
                .fontColor(this.palette.danger)
                .width('100%')
            }
            if (this.plugins.length === 0) {
              Column({ space: 6 }) {
                Text(t('暂无已发现的插件应用'))
                  .fontSize(15)
                  .fontColor(this.palette.text)
                Text(t('在主机安装支持 Remote 的第三方插件并在主机本地开启授权后，即可在此使用。'))
                  .fontSize(13)
                  .fontColor(this.palette.text2)
              }
              .width('100%')
              .padding(16)
              .backgroundColor(this.palette.card)
              .borderRadius(16)
              .alignItems(HorizontalAlign.Start)
            } else {
              ForEach(groupPluginsByStatus(this.plugins), (group: PluginCatalogGroup) => {
                Column({ space: 8 }) {
                  Text(this.statusTitle(group.status))
                    .fontSize(13)
                    .fontWeight(FontWeight.Medium)
                    .fontColor(this.palette.text2)
                    .width('100%')
                    .padding({ left: 6 })
                  Column() {
                    ForEach(group.plugins, (plugin: PluginManifest) => {
                      this.PluginRow(plugin)
                    }, (plugin: PluginManifest) => plugin.pluginId + ':' + plugin.status)
                  }
                  .width('100%')
                  .backgroundColor(this.palette.card)
                  .borderRadius(16)
                  .clip(true)
                }
                .width('100%')
              }, (group: PluginCatalogGroup) => group.status)
            }
          }
        }
        .width('100%')
        .padding({ top: 10, bottom: 20 })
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
