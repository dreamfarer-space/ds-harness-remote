import * as LucideIcons from 'lucide-react-native'
import type { LucideIcon } from 'lucide-react-native'
import { PLUGIN_ICON_TOKEN_PATTERN } from '@ds-harness-remote/protocol'

type ControlledIconName =
  | 'Activity'
  | 'AlertTriangle'
  | 'BarChart3'
  | 'BookOpen'
  | 'Bot'
  | 'CheckCircle2'
  | 'Clock'
  | 'Code2'
  | 'Database'
  | 'Edit3'
  | 'ExternalLink'
  | 'FileText'
  | 'Folder'
  | 'Globe'
  | 'GraduationCap'
  | 'Info'
  | 'Layers'
  | 'List'
  | 'Lock'
  | 'MessageSquare'
  | 'Play'
  | 'Plus'
  | 'Puzzle'
  | 'RefreshCw'
  | 'Search'
  | 'Settings'
  | 'Shield'
  | 'Sparkles'
  | 'Terminal'
  | 'Trash2'
  | 'Wrench'
  | 'Zap'

const CONTROLLED_ICON_NAMES: Readonly<Record<string, ControlledIconName>> = {
  'activity': 'Activity',
  'alert': 'AlertTriangle',
  'alert-triangle': 'AlertTriangle',
  'bar-chart': 'BarChart3',
  'book': 'BookOpen',
  'book-open': 'BookOpen',
  'bot': 'Bot',
  'chart': 'BarChart3',
  'check': 'CheckCircle2',
  'check-circle': 'CheckCircle2',
  'clock': 'Clock',
  'code': 'Code2',
  'database': 'Database',
  'edit': 'Edit3',
  'external-link': 'ExternalLink',
  'file': 'FileText',
  'file-text': 'FileText',
  'folder': 'Folder',
  'globe': 'Globe',
  'graduation-cap': 'GraduationCap',
  'grind': 'GraduationCap',
  'info': 'Info',
  'layers': 'Layers',
  'list': 'List',
  'lock': 'Lock',
  'message': 'MessageSquare',
  'message-square': 'MessageSquare',
  'play': 'Play',
  'plus': 'Plus',
  'puzzle': 'Puzzle',
  'refresh': 'RefreshCw',
  'search': 'Search',
  'settings': 'Settings',
  'shield': 'Shield',
  'sparkles': 'Sparkles',
  'terminal': 'Terminal',
  'trash': 'Trash2',
  'tutor': 'GraduationCap',
  'wrench': 'Wrench',
  'zap': 'Zap',
}

function getIcon(name: ControlledIconName): LucideIcon | undefined {
  const candidate = (LucideIcons as Record<string, unknown>)[name]
  return typeof candidate === 'function' || (typeof candidate === 'object' && candidate !== null)
    ? (candidate as LucideIcon)
    : undefined
}

/**
 * Resolves a controlled plugin icon token to a safe local Lucide icon.
 * Arbitrary URLs, raw SVG strings, or unknown tokens always fall back to `Puzzle`.
 */
export function resolvePluginIcon(token?: string): LucideIcon {
  const fallback = getIcon('Puzzle') ?? getIcon('Layers') ?? LucideIcons.Puzzle
  if (token === undefined || !PLUGIN_ICON_TOKEN_PATTERN.test(token)) {
    return fallback
  }
  const iconName = CONTROLLED_ICON_NAMES[token]
  if (!iconName) {
    return fallback
  }
  return getIcon(iconName) ?? fallback
}
