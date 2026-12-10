import { describe, expect, it } from 'vitest'

import enUS from '../src/locales/en-US'
import type { BotState } from '../src/services/bot-catalog'
import type { RemoteSession, ScheduleCatalogEntry, WorkspaceView } from '../src/types'
import {
  buildCreateTaskRequest,
  buildEditFormState,
  buildPickerConfig,
  buildUpdateTaskPayload,
  computePickerAnchor,
  extractExpectedRecord,
  filterAndSortTasks,
  formatFrequency,
  formatNextRun,
  formatNextRunsLabel,
  formatStatus,
  getLocalizedWeekdays,
  mergeAvailableSessions,
  presetToKind,
  resolveDefaultTargetSessionId,
  sessionLabel,
  toggleWeekdaySelection,
  validateAutomationForm,
} from '../src/screens/automation/model'

function makeTask(overrides: Partial<ScheduleCatalogEntry> = {}): ScheduleCatalogEntry {
  return {
    id: 'task-1',
    sessionId: 'sess-abcdef123456',
    title: 'Morning Report',
    prompt: 'Summarize overnight alerts',
    kind: 'daily',
    status: 'active',
    scheduledAt: '2026-06-01T09:00:00.000Z',
    time: '09:00:00.000',
    timeZone: 'Asia/Shanghai',
    ...overrides,
  }
}

function makeSession(overrides: Partial<RemoteSession> = {}): RemoteSession {
  return {
    sessionId: 'sess-1',
    title: 'Primary Session',
    running: false,
    blank: false,
    updatedAt: 1000,
    ...overrides,
  }
}

function makeWorkspace(overrides: Partial<WorkspaceView> = {}): WorkspaceView {
  return {
    workspaceId: 'ws-1',
    title: 'Main Repo',
    path: '/repo',
    sessionIds: ['sess-1'],
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('extractExpectedRecord', () => {
  it('extracts expected records for every schedule kind with sensible defaults', () => {
    expect(extractExpectedRecord(makeTask({ kind: 'after', afterSeconds: 120 }))).toMatchObject({
      kind: 'after',
      afterSeconds: 120,
    })
    expect(extractExpectedRecord(makeTask({ kind: 'after', afterSeconds: undefined }))).toMatchObject({
      kind: 'after',
      afterSeconds: 60,
    })
    expect(extractExpectedRecord(makeTask({ kind: 'at' }))).toEqual({
      id: 'task-1',
      title: 'Morning Report',
      prompt: 'Summarize overnight alerts',
      scheduledAt: '2026-06-01T09:00:00.000Z',
      kind: 'at',
    })
    expect(extractExpectedRecord(makeTask({ kind: 'every', everySeconds: 300 }))).toMatchObject({
      kind: 'every',
      everySeconds: 300,
    })
    expect(extractExpectedRecord(makeTask({ kind: 'daily', time: '08:30:00.000', timeZone: 'UTC' }))).toMatchObject({
      kind: 'daily',
      time: '08:30:00.000',
      timeZone: 'UTC',
    })
    expect(
      extractExpectedRecord(makeTask({ kind: 'weekly', time: '10:00:00.000', timeZone: 'UTC', weekdays: [1, 3, 5] })),
    ).toMatchObject({
      kind: 'weekly',
      time: '10:00:00.000',
      timeZone: 'UTC',
      weekdays: [1, 3, 5],
    })
    expect(extractExpectedRecord(makeTask({ kind: 'cron', expression: '0 9 * * 1', timeZone: 'UTC' }))).toMatchObject({
      kind: 'cron',
      expression: '0 9 * * 1',
      timeZone: 'UTC',
    })
  })
})

describe('presetToKind', () => {
  it('maps every UI preset to its concrete schedule timing kind', () => {
    expect(presetToKind('daily')).toBe('daily')
    expect(presetToKind('workdays')).toBe('weekly')
    expect(presetToKind('weekly')).toBe('weekly')
    expect(presetToKind('hourly')).toBe('every')
    expect(presetToKind('minutely')).toBe('every')
    expect(presetToKind('monthly')).toBe('cron')
    expect(presetToKind('cron')).toBe('cron')
    expect(presetToKind('once')).toBe('at')
  })
})

describe('mergeAvailableSessions & resolveDefaultTargetSessionId', () => {
  it('filters out non-harness backends, prepends unique DS-Bot bots and rooms, and deduplicates sessionIds', () => {
    const sessions: RemoteSession[] = [
      makeSession({ sessionId: 'sess-native', backend: 'harness' }),
      makeSession({ sessionId: 'sess-default' }),
      makeSession({ sessionId: 'sess-external-direct', backend: 'codex' }),
      makeSession({ sessionId: 'sess-external-ws' }),
      makeSession({ sessionId: 'bot-sess-1', title: 'Already Listed Bot' }),
    ]
    const workspaces: WorkspaceView[] = [
      makeWorkspace({ workspaceId: 'ws-native', sessionIds: ['sess-native', 'sess-default'], backend: 'harness' }),
      makeWorkspace({ workspaceId: 'ws-ext', sessionIds: ['sess-external-ws'], backend: 'claude' }),
    ]
    const botTeamState = {
      bots: [
        { id: 'b1', name: 'OpsBot', sessionId: 'bot-sess-1' },
        { id: 'b2', name: 'ReleaseBot', sessionId: 'bot-sess-2' },
      ],
      rooms: [
        { id: 'r1', name: 'Standup', sessionId: 'room-sess-1' },
        { id: 'r2', name: 'Duplicate', sessionId: 'bot-sess-2' },
      ],
    } as unknown as BotState

    const merged = mergeAvailableSessions(sessions, workspaces, botTeamState, 12345)
    expect(merged.map(s => s.sessionId)).toEqual([
      'bot-sess-2',
      'room-sess-1',
      'sess-native',
      'sess-default',
      'bot-sess-1',
    ])
    expect(merged[0]).toMatchObject({ title: 'DS-Bot · ReleaseBot', updatedAt: 12345 })
    expect(merged[1]).toMatchObject({ title: 'DS-Bot · Standup', updatedAt: 12345 })
  })

  it('prefers harness selectedSession and falls back to the first available session', () => {
    const available = [makeSession({ sessionId: 'fallback-1' })]
    expect(resolveDefaultTargetSessionId(makeSession({ sessionId: 'sel-1', backend: 'harness' }), available)).toBe('sel-1')
    expect(resolveDefaultTargetSessionId(makeSession({ sessionId: 'sel-2', backend: undefined }), available)).toBe('sel-2')
    expect(resolveDefaultTargetSessionId(makeSession({ sessionId: 'sel-3', backend: 'codex' }), available)).toBe('fallback-1')
    expect(resolveDefaultTargetSessionId(undefined, [])).toBe('')
  })
})

describe('filterAndSortTasks', () => {
  const tasks: ScheduleCatalogEntry[] = [
    makeTask({ id: 'later', title: 'Beta Check', prompt: 'Inspect logs', sessionId: 'sess-222', status: 'active', scheduledAt: '2026-06-02T10:00:00.000Z' }),
    makeTask({ id: 'earlier', title: 'Alpha Sync', prompt: 'Sync metrics', sessionId: 'sess-111', status: 'active', scheduledAt: '2026-06-01T08:00:00.000Z' }),
    makeTask({ id: 'paused', title: 'Nightly Backup', prompt: 'Backup db', sessionId: 'sess-333', status: 'paused', scheduledAt: '2026-06-01T06:00:00.000Z' }),
    makeTask({ id: 'done', title: 'One-off Migration', prompt: 'Migrate rows', sessionId: 'sess-444', status: 'ended', scheduledAt: '2026-06-01T07:00:00.000Z' }),
  ]

  it('sorts ascending by scheduledAt and filters by status', () => {
    expect(filterAndSortTasks(tasks, '', 'all').map(t => t.id)).toEqual(['paused', 'done', 'earlier', 'later'])
    expect(filterAndSortTasks(tasks, '', 'active').map(t => t.id)).toEqual(['earlier', 'later'])
    expect(filterAndSortTasks(tasks, '', 'inactive').map(t => t.id)).toEqual(['paused', 'done'])
  })

  it('matches case-insensitively across title, prompt, and sessionId', () => {
    expect(filterAndSortTasks(tasks, '  ALPHA ', 'all').map(t => t.id)).toEqual(['earlier'])
    expect(filterAndSortTasks(tasks, 'backup db', 'all').map(t => t.id)).toEqual(['paused'])
    expect(filterAndSortTasks(tasks, 'SESS-222', 'all').map(t => t.id)).toEqual(['later'])
  })
})

describe('sessionLabel', () => {
  const botTeamState = {
    bots: [{ id: 'bot-id', name: 'Helper', sessionId: 'bot-main', parts: ['bot-part-1'] }],
    rooms: [{ id: 'room-id', name: 'WarRoom', sessionId: 'room-main', ownParts: ['room-part-1'] }],
  } as unknown as BotState

  it('resolves DS-Bot bots and rooms by sessionId, part id, or entity id', () => {
    expect(sessionLabel('bot-main', null, botTeamState)).toBe('DS-Bot · Helper')
    expect(sessionLabel('bot-part-1', null, botTeamState)).toBe('DS-Bot · Helper')
    expect(sessionLabel('bot-id', null, botTeamState)).toBe('DS-Bot · Helper')
    expect(sessionLabel('room-main', null, botTeamState)).toBe('DS-Bot · WarRoom')
    expect(sessionLabel('room-part-1', null, botTeamState)).toBe('DS-Bot · WarRoom')
    expect(sessionLabel('room-id', null, botTeamState)).toBe('DS-Bot · WarRoom')
  })

  it('returns clean human title or falls back to the last 8 characters of sessionId', () => {
    expect(sessionLabel('1234567890abcdef', 'Release Chat', undefined)).toBe('Release Chat')
    expect(sessionLabel('1234567890abcdef', '1234567890abcdef', undefined)).toBe('90abcdef')
    expect(sessionLabel('1234567890abcdef', undefined, undefined)).toBe('90abcdef')
  })
})

describe('buildEditFormState & toggleWeekdaySelection', () => {
  it('hydrates daily, every (hourly/minutely), weekly (workdays/custom), cron (monthly/raw), and once tasks', () => {
    const daily = buildEditFormState(makeTask({ kind: 'daily', time: '07:45:00.000', timeZone: 'UTC' }), 'Asia/Shanghai')
    expect(daily).toMatchObject({
      kind: 'daily',
      preset: 'daily',
      time: '07:45',
      timeZone: 'UTC',
      targetMode: 'existing',
      triggerMode: 'scheduled',
    })

    const hourly = buildEditFormState(makeTask({ kind: 'every', everySeconds: 7200 }), 'UTC')
    expect(hourly).toMatchObject({ kind: 'every', preset: 'hourly', intervalMinutes: 120 })

    const minutely = buildEditFormState(makeTask({ kind: 'every', everySeconds: 900 }), 'UTC')
    expect(minutely).toMatchObject({ kind: 'every', preset: 'minutely', intervalMinutes: 15 })

    const workdays = buildEditFormState(makeTask({ kind: 'weekly', weekdays: [1, 2, 3, 4, 5], time: '18:00:00.000' }), 'UTC')
    expect(workdays).toMatchObject({ kind: 'weekly', preset: 'workdays', time: '18:00', weekdays: [1, 2, 3, 4, 5] })

    const customWeekly = buildEditFormState(makeTask({ kind: 'weekly', weekdays: [2, 4, 6], time: '12:30:00.000' }), 'UTC')
    expect(customWeekly).toMatchObject({ kind: 'weekly', preset: 'weekly', time: '12:30', weekdays: [2, 4, 6] })

    const monthly = buildEditFormState(makeTask({ kind: 'cron', expression: '30 14 1 * *' }), 'UTC')
    expect(monthly).toMatchObject({ kind: 'cron', preset: 'monthly', time: '14:30', cronExpression: '30 14 1 * *' })

    const rawCron = buildEditFormState(makeTask({ kind: 'cron', expression: '*/15 * * * *' }), 'UTC')
    expect(rawCron).toMatchObject({ kind: 'cron', preset: 'cron', time: '09:00', cronExpression: '*/15 * * * *' })

    const once = buildEditFormState(makeTask({ kind: 'at', timeZone: undefined }), 'America/Los_Angeles')
    expect(once).toMatchObject({ kind: 'at', preset: 'once', delayMinutes: 30, timeZone: 'America/Los_Angeles' })
  })

  it('toggles weekdays in sorted order and prevents deselecting the last remaining day', () => {
    expect(toggleWeekdaySelection([1, 5], 3)).toEqual([1, 3, 5])
    expect(toggleWeekdaySelection([1, 3, 5], 3)).toEqual([1, 5])
    expect(toggleWeekdaySelection([5], 5)).toEqual([5])
  })
})

describe('validateAutomationForm', () => {
  const validBase = {
    title: 'Daily Standup',
    prompt: 'Post updates',
    triggerMode: 'scheduled' as const,
    preset: 'daily' as const,
    time: '09:00',
    cronExpression: '0 9 * * *',
  }

  it('validates title, prompt, HH:mm time, and cron expression in order', () => {
    expect(validateAutomationForm(validBase)).toBeNull()
    expect(validateAutomationForm({ ...validBase, title: '   ' })).toBe('title')
    expect(validateAutomationForm({ ...validBase, prompt: '' })).toBe('prompt')
    expect(validateAutomationForm({ ...validBase, time: '25:00' })).toBe('time_invalid')
    expect(validateAutomationForm({ ...validBase, preset: 'monthly', time: '9:00' })).toBe('time_invalid')
    expect(validateAutomationForm({ ...validBase, preset: 'cron', cronExpression: '  ' })).toBe('cron_required')
  })

  it('skips schedule-time and cron checks when triggerMode is now', () => {
    expect(
      validateAutomationForm({ ...validBase, triggerMode: 'now', preset: 'daily', time: 'bad' }),
    ).toBeNull()
    expect(
      validateAutomationForm({ ...validBase, triggerMode: 'now', preset: 'cron', cronExpression: '' }),
    ).toBeNull()
  })
})

describe('buildCreateTaskRequest & buildUpdateTaskPayload', () => {
  const baseInput = {
    title: '  Digest  ',
    prompt: '  Send digest  ',
    triggerMode: 'scheduled' as const,
    preset: 'daily' as const,
    time: '08:15',
    timeZone: 'UTC',
    weekdays: [1, 4],
    intervalMinutes: 120,
    delayMinutes: 45,
    cronExpression: '0 8 * * 1',
  }

  it('builds create payloads for now trigger and every schedule preset', () => {
    expect(buildCreateTaskRequest({ ...baseInput, triggerMode: 'now' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      after_seconds: 2,
    })
    expect(buildCreateTaskRequest(baseInput)).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      daily: { time: '08:15:00.000', time_zone: 'UTC' },
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'workdays' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      weekly: { time: '08:15:00.000', time_zone: 'UTC', weekdays: [1, 2, 3, 4, 5] },
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'weekly' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      weekly: { time: '08:15:00.000', time_zone: 'UTC', weekdays: [1, 4] },
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'monthly' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      cron: { expression: '15 8 1 * *', time_zone: 'UTC' },
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'cron' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      cron: { expression: '0 8 * * 1', time_zone: 'UTC' },
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'hourly' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      every_seconds: 7200,
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'minutely' })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      every_seconds: 60,
    })
    expect(buildCreateTaskRequest({ ...baseInput, preset: 'once', delayMinutes: 0 })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      after_seconds: 60,
    })
  })

  it('omits timing change when timingDirty is false and includes it when true', () => {
    expect(buildUpdateTaskPayload(baseInput, false)).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
    })

    const fixedNow = Date.parse('2026-06-01T10:00:00.000Z')
    expect(buildUpdateTaskPayload({ ...baseInput, preset: 'once', delayMinutes: 30 }, true, { now: fixedNow })).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      change: { kind: 'at', at: '2026-06-01T10:30:00.000Z' },
    })
    expect(buildUpdateTaskPayload({ ...baseInput, preset: 'monthly' }, true)).toEqual({
      title: 'Digest',
      prompt: 'Send digest',
      change: { kind: 'cron', cron: { expression: '15 8 1 * *', time_zone: 'UTC' } },
    })
  })
})

describe('formatting & picker helpers', () => {
  it('formats frequencies, statuses, next-run relative offsets, and next-runs previews', () => {
    expect(formatFrequency(makeTask({ kind: 'daily', time: '09:00:00.000', timeZone: 'UTC' }), enUS.automation)).toContain('09:00')
    expect(formatFrequency(makeTask({ kind: 'every', everySeconds: 7200 }), enUS.automation)).toContain('2')
    expect(formatFrequency(makeTask({ kind: 'every', everySeconds: 900 }), enUS.automation)).toContain('15')
    expect(formatFrequency(makeTask({ kind: 'cron', expression: '0 9 * * 1' }), enUS.automation)).toContain('0 9 * * 1')
    expect(formatStatus('active', enUS.automation)).toBe(enUS.automation.statusActive)
    expect(formatStatus('paused', enUS.automation)).toBe(enUS.automation.taskPaused)
    expect(formatStatus('ended', enUS.automation)).toBe(enUS.automation.statusInactive)

    const now = Date.parse('2026-06-01T10:00:00.000Z')
    expect(formatNextRun(undefined, 'en-US', now, 'now')).toEqual({ absolute: '', relative: '' })
    expect(formatNextRun('not-a-date', 'en-US', now, 'now')).toEqual({ absolute: 'not-a-date', relative: '' })
    expect(formatNextRun('2026-06-01T10:00:20.000Z', 'en-US', now, 'now').relative).toBe('(now)')
    expect(formatNextRun('2026-06-01T10:25:00.000Z', 'en-US', now, 'now').relative).toBe('(+25m)')
    expect(formatNextRun('2026-06-01T13:00:00.000Z', 'en-US', now, 'now').relative).toBe('(+3h)')
    expect(formatNextRun('2026-05-30T10:00:00.000Z', 'en-US', now, 'now').relative).toBe('(-2d)')

    expect(formatNextRunsLabel({ preset: 'cron', time: '09:00', weekdays: [1], delayMinutes: 15 })).toBe('—')
    const preview = formatNextRunsLabel({
      preset: 'daily',
      time: '09:00',
      weekdays: [1, 2, 3, 4, 5],
      delayMinutes: 15,
      now: new Date(2026, 5, 1, 8, 0, 0, 0),
    })
    expect(preview).toBe('6/1 09:00 · 6/2 09:00 · 6/3 09:00')
  })

  it('returns 7 localized weekdays and computes golden-ratio right-aligned picker anchor geometry', () => {
    const weekdays = getLocalizedWeekdays('en-US')
    expect(weekdays.map(w => w.day)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(weekdays.every(w => w.label.length > 0)).toBe(true)

    expect(computePickerAnchor({ x: 20, y: 100, width: 300, height: 48 }, 800, 16)).toEqual({
      top: 152,
      left: 135,
      width: 185,
    })
    // Clamps top to windowHeight - 320 and enforces minimum panel width of 168.
    expect(computePickerAnchor({ x: 10, y: 700, width: 200, height: 48 }, 800, 16)).toEqual({
      top: 480,
      left: 42,
      width: 168,
    })
  })

  it('builds picker options for active rows and returns null when closed', () => {
    expect(
      buildPickerConfig({
        expandedRow: null,
        modelOptions: [],
        currentModelLabel: '—',
        workspaces: [],
        formWorkspaceId: '',
        formTargetMode: 'current',
        formPreset: 'daily',
        effectiveKind: 'daily',
        formDelayMinutes: 30,
        formTime: '09:00',
        automationStrings: enUS.automation,
      }),
    ).toBeNull()

    const timePicker = buildPickerConfig({
      expandedRow: 'time',
      modelOptions: [],
      currentModelLabel: '—',
      workspaces: [],
      formWorkspaceId: '',
      formTargetMode: 'current',
      formPreset: 'once',
      effectiveKind: 'at',
      formDelayMinutes: 60,
      formTime: '09:00',
      automationStrings: enUS.automation,
    })
    expect(timePicker?.options.find(o => o.key === '60')?.active).toBe(true)
    expect(timePicker?.options).toHaveLength(4)
  })
})
