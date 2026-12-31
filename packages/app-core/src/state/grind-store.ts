import { create } from 'zustand'
import { strings } from '../locales/i18n'
import { browseScope } from '../services/browse-memory'
import {
  assertGrindOk,
  countGrindPendingItems,
  parseGrindActivity,
  parseGrindCourseNotes,
  parseGrindCourseState,
  parseGrindLabArt,
  parseGrindLectureEfforts,
  parseGrindLectureJots,
  parseGrindLectureState,
  parseGrindModelSettings,
  parseGrindPictureDataUri,
  parseGrindPictureSettings,
  parseGrindReadonlyMediaState,
  parseGrindRecall,
  parseGrindTopics,
  submitGrindMutationOnce,
  type GrindActivityItem,
  type GrindCourseNote,
  type GrindCourseState,
  type GrindLabArtSummary,
  type GrindLectureEffort,
  type GrindLectureJot,
  type GrindLectureState,
  type GrindModelSettings,
  type GrindPictureMode,
  type GrindPictureSettings,
  type GrindReadonlyMediaState,
  type GrindRecallState,
  type GrindTopicAction,
  type GrindTopicSummary,
  type GrindTransportLike,
} from '../services/grind-catalog'
import { getConnectionGeneration, requireGrindClient, useAppStore } from './store'

export const GRIND_RECALL_ITEM_ID = '__recall__'

interface GrindStoreState {
  scope: string
  topics: readonly GrindTopicSummary[]
  archivedTopics: readonly GrindTopicSummary[]
  recall?: GrindRecallState
  activity: readonly GrindActivityItem[]
  selectedItemId?: string
  courseState?: GrindCourseState
  courseNotes: readonly GrindCourseNote[]
  lectureState?: GrindLectureState
  lectureJots: readonly GrindLectureJot[]
  lectureEfforts: readonly GrindLectureEffort[]
  lectureLabArt?: GrindLabArtSummary
  modelSettings?: GrindModelSettings
  pictureSettings?: GrindPictureSettings
  voiceState?: GrindReadonlyMediaState
  hearState?: GrindReadonlyMediaState
  loading: boolean
  topicLoading: boolean
  settingsLoading: boolean
  busy: boolean
  error?: string
  actionError?: string
  lastSyncedAt?: number
  pendingCount: number
  ensureScope: (scope: string) => void
  setSelectedItemId: (itemId?: string) => void
  clearErrors: () => void
  refreshOverview: (force?: boolean, signal?: AbortSignal) => Promise<void>
  loadTopic: (topicId: string, signal?: AbortSignal) => Promise<void>
  loadLecture: (topicId?: string, signal?: AbortSignal) => Promise<void>
  loadSettings: (signal?: AbortSignal) => Promise<void>
  loadPicture: (pick: string, topic?: string, signal?: AbortSignal) => Promise<string | undefined>
  createTopic: (payload: Record<string, unknown>, signal?: AbortSignal) => Promise<{ ok: boolean; topicId?: string }>
  performTopicAction: (action: GrindTopicAction, payload: Record<string, unknown>, signal?: AbortSignal) => Promise<boolean>
  submitRecall: (payload: Record<string, unknown>, signal?: AbortSignal) => Promise<boolean>
  performCourseAction: (subpath: string, payload?: Record<string, unknown>, signal?: AbortSignal) => Promise<boolean>
  performApiAction: (subpath: string, payload?: Record<string, unknown>, signal?: AbortSignal) => Promise<boolean>
  performLectureAction: (subpath: string, payload?: Record<string, unknown>, signal?: AbortSignal) => Promise<boolean>
  updateModelSettings: (payload: Record<string, unknown>, signal?: AbortSignal) => Promise<boolean>
  updatePictureMode: (mode: GrindPictureMode, signal?: AbortSignal) => Promise<boolean>
  handleProjectionUpdate: (kind: 'wblecture' | 'dtutor') => void
  startPolling: (owner: symbol) => void
  stopPolling: (owner: symbol) => void
}

let overviewRevision = 0
let topicRevision = 0
let lectureRevision = 0
let settingsRevision = 0
let mutationLocked = false
const pollOwners = new Set<symbol>()
let pollTimer: ReturnType<typeof setInterval> | undefined
const POLL_INTERVAL_MS = 20_000

function getClient(): { value?: GrindTransportLike; error?: string } {
  try {
    return { value: requireGrindClient() }
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : strings.extensions.statusHostAuthRequired }
  }
}

function currentScope(): string {
  return browseScope(useAppStore.getState())
}

function isStale(generation: number, scope: string, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true
  const app = useAppStore.getState()
  return app.connection.phase !== 'connected'
    || getConnectionGeneration() !== generation
    || browseScope(app) !== scope
}

function recomputePendingCount(state: Pick<GrindStoreState, 'recall' | 'topics' | 'courseState'>): number {
  return countGrindPendingItems({
    recall: state.recall,
    topics: state.topics,
    courseState: state.courseState,
  })
}

export const useGrindStore = create<GrindStoreState>((set, get) => ({
  scope: '',
  topics: [],
  archivedTopics: [],
  recall: undefined,
  activity: [],
  selectedItemId: undefined,
  courseState: undefined,
  courseNotes: [],
  lectureState: undefined,
  lectureJots: [],
  lectureEfforts: [],
  lectureLabArt: undefined,
  modelSettings: undefined,
  pictureSettings: undefined,
  voiceState: undefined,
  hearState: undefined,
  loading: false,
  topicLoading: false,
  settingsLoading: false,
  busy: false,
  error: undefined,
  actionError: undefined,
  lastSyncedAt: undefined,
  pendingCount: 0,

  ensureScope(scope) {
    if (get().scope === scope) return
    ++overviewRevision
    ++topicRevision
    ++lectureRevision
    ++settingsRevision
    set({
      scope,
      topics: [],
      archivedTopics: [],
      recall: undefined,
      activity: [],
      selectedItemId: undefined,
      courseState: undefined,
      courseNotes: [],
      lectureState: undefined,
      lectureJots: [],
      lectureEfforts: [],
      lectureLabArt: undefined,
      modelSettings: undefined,
      pictureSettings: undefined,
      voiceState: undefined,
      hearState: undefined,
      loading: false,
      topicLoading: false,
      settingsLoading: false,
      busy: false,
      error: undefined,
      actionError: undefined,
      lastSyncedAt: undefined,
      pendingCount: 0,
    })
  },

  setSelectedItemId(itemId) {
    set({ selectedItemId: itemId, actionError: undefined })
    if (itemId !== undefined && itemId !== GRIND_RECALL_ITEM_ID) {
      void get().loadTopic(itemId)
    }
  },

  clearErrors() {
    set({ error: undefined, actionError: undefined })
  },

  async refreshOverview(force = false, signal?: AbortSignal) {
    const scope = currentScope()
    get().ensureScope(scope)
    if (!force && get().loading) return
    const { value: client, error } = getClient()
    if (!client) {
      set({ error, loading: false })
      return
    }
    const gen = getConnectionGeneration()
    const rev = ++overviewRevision
    set({ loading: true, error: undefined })
    try {
      const [topicsRes, recallRes, activityRes] = await Promise.allSettled([
        client.get('/diagnostic-tutor/study/topics', undefined, signal),
        client.get('/diagnostic-tutor/study/recall', undefined, signal),
        client.get('/diagnostic-tutor/study/activity', undefined, signal),
      ])
      if (rev !== overviewRevision || isStale(gen, scope, signal)) return

      const nextTopics = topicsRes.status === 'fulfilled'
        ? parseGrindTopics(assertGrindOk(topicsRes.value))
        : { active: get().topics, archived: get().archivedTopics }
      const nextRecall = recallRes.status === 'fulfilled'
        ? parseGrindRecall(assertGrindOk(recallRes.value))
        : get().recall
      const nextActivity = activityRes.status === 'fulfilled'
        ? parseGrindActivity(assertGrindOk(activityRes.value))
        : get().activity

      const firstError = topicsRes.status === 'rejected'
        ? topicsRes.reason
        : recallRes.status === 'rejected'
          ? recallRes.reason
          : undefined

      const pendingCount = countGrindPendingItems({
        recall: nextRecall,
        topics: nextTopics.active,
        courseState: get().courseState,
      })

      set({
        topics: nextTopics.active,
        archivedTopics: nextTopics.archived,
        recall: nextRecall,
        activity: nextActivity,
        loading: false,
        lastSyncedAt: Date.now(),
        pendingCount,
        error: firstError instanceof Error ? firstError.message : undefined,
      })
    } catch (cause) {
      if (rev !== overviewRevision || isStale(gen, scope, signal)) return
      set({
        loading: false,
        error: cause instanceof Error ? cause.message : strings.common.unavailable,
      })
    }
  },

  async loadTopic(topicId, signal) {
    const scope = currentScope()
    get().ensureScope(scope)
    const { value: client, error } = getClient()
    if (!client) {
      set({ error, topicLoading: false })
      return
    }
    const gen = getConnectionGeneration()
    const rev = ++topicRevision
    set({ topicLoading: true, actionError: undefined })
    try {
      const query = { topic: topicId }
      const [stateRes, notesRes] = await Promise.allSettled([
        client.get('/diagnostic-tutor/course/state', query, signal),
        client.get('/diagnostic-tutor/course/notes', query, signal),
      ])
      if (rev !== topicRevision || isStale(gen, scope, signal)) return

      const courseState = stateRes.status === 'fulfilled'
        ? parseGrindCourseState(assertGrindOk(stateRes.value), topicId)
        : undefined
      const courseNotes = notesRes.status === 'fulfilled'
        ? parseGrindCourseNotes(assertGrindOk(notesRes.value))
        : []

      const nextPending = countGrindPendingItems({
        recall: get().recall,
        topics: get().topics,
        courseState,
      })

      set({
        courseState,
        courseNotes,
        topicLoading: false,
        pendingCount: nextPending,
        error: stateRes.status === 'rejected'
          ? (stateRes.reason instanceof Error ? stateRes.reason.message : strings.common.unavailable)
          : undefined,
      })

      if (courseState?.lectureActive) {
        void get().loadLecture(topicId, signal)
      }
    } catch (cause) {
      if (rev !== topicRevision || isStale(gen, scope, signal)) return
      set({
        topicLoading: false,
        error: cause instanceof Error ? cause.message : strings.common.unavailable,
      })
    }
  },

  async loadLecture(topicId, signal) {
    const scope = currentScope()
    const { value: client } = getClient()
    if (!client) return
    const gen = getConnectionGeneration()
    const rev = ++lectureRevision
    const targetTopic = topicId ?? get().selectedItemId
    const query = targetTopic && targetTopic !== GRIND_RECALL_ITEM_ID ? { topic: targetTopic } : undefined
    try {
      const [stateRes, jotsRes, effortsRes, labArtRes] = await Promise.allSettled([
        client.get('/diagnostic-tutor/lecture/state', query, signal),
        client.get('/diagnostic-tutor/lecture/jots', query, signal),
        client.get('/diagnostic-tutor/lecture/efforts', query, signal),
        client.get('/diagnostic-tutor/lecture/lab-art', query, signal),
      ])
      if (rev !== lectureRevision || isStale(gen, scope, signal)) return
      const lectureState = stateRes.status === 'fulfilled'
        ? parseGrindLectureState(assertGrindOk(stateRes.value))
        : get().lectureState
      const lectureJots = jotsRes.status === 'fulfilled'
        ? parseGrindLectureJots(assertGrindOk(jotsRes.value))
        : get().lectureJots
      const lectureEfforts = effortsRes.status === 'fulfilled'
        ? parseGrindLectureEfforts(assertGrindOk(effortsRes.value))
        : get().lectureEfforts
      const lectureLabArt = labArtRes.status === 'fulfilled'
        ? parseGrindLabArt(assertGrindOk(labArtRes.value))
        : get().lectureLabArt
      set({ lectureState, lectureJots, lectureEfforts, lectureLabArt })
    } catch {
      // Non-fatal: keep previous lecture snapshot
    }
  },

  async loadSettings(signal) {
    const scope = currentScope()
    get().ensureScope(scope)
    const { value: client, error } = getClient()
    if (!client) {
      set({ error, settingsLoading: false })
      return
    }
    const gen = getConnectionGeneration()
    const rev = ++settingsRevision
    set({ settingsLoading: true, actionError: undefined })
    try {
      const [modelRes, choicesRes, picRes, voiceRes, hearRes] = await Promise.allSettled([
        client.get('/diagnostic-tutor/study/model', undefined, signal),
        client.get('/diagnostic-tutor/study/model/choices', undefined, signal),
        client.get('/diagnostic-tutor/picture/settings', undefined, signal),
        client.get('/diagnostic-tutor/voice/state', undefined, signal),
        client.get('/diagnostic-tutor/hear/state', undefined, signal),
      ])
      if (rev !== settingsRevision || isStale(gen, scope, signal)) return
      const modelPayload = modelRes.status === 'fulfilled' ? assertGrindOk(modelRes.value) : undefined
      const choicesPayload = choicesRes.status === 'fulfilled' ? assertGrindOk(choicesRes.value) : undefined
      const modelSettings = modelPayload !== undefined || choicesPayload !== undefined
        ? parseGrindModelSettings(modelPayload, choicesPayload)
        : get().modelSettings
      const pictureSettings = picRes.status === 'fulfilled'
        ? parseGrindPictureSettings(assertGrindOk(picRes.value))
        : get().pictureSettings
      const voiceState = voiceRes.status === 'fulfilled'
        ? parseGrindReadonlyMediaState(assertGrindOk(voiceRes.value))
        : get().voiceState
      const hearState = hearRes.status === 'fulfilled'
        ? parseGrindReadonlyMediaState(assertGrindOk(hearRes.value))
        : get().hearState
      set({
        modelSettings,
        pictureSettings,
        voiceState,
        hearState,
        settingsLoading: false,
      })
    } catch (cause) {
      if (rev !== settingsRevision || isStale(gen, scope, signal)) return
      set({
        settingsLoading: false,
        actionError: cause instanceof Error ? cause.message : strings.common.unavailable,
      })
    }
  },

  async loadPicture(pick, topic, signal) {
    const { value: client } = getClient()
    if (!client) return undefined
    try {
      const query: Record<string, string> = { pick }
      if (topic !== undefined && topic.length > 0) query.topic = topic
      const res = await client.get('/diagnostic-tutor/picture/one', query, signal)
      return parseGrindPictureDataUri(res)
    } catch {
      return undefined
    }
  },

  async createTopic(payload, signal) {
    if (mutationLocked) return { ok: false }
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return { ok: false }
    }
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      const data = await submitGrindMutationOnce(client, '/diagnostic-tutor/study/room', payload, undefined, signal)
      const topicId = typeof data === 'object' && data !== null && 'id' in data && typeof (data as { id?: unknown }).id === 'string'
        ? (data as { id: string }).id
        : typeof data === 'object' && data !== null && 'topicId' in data && typeof (data as { topicId?: unknown }).topicId === 'string'
          ? (data as { topicId: string }).topicId
          : undefined
      set({ busy: false })
      await get().refreshOverview(true, signal)
      if (topicId !== undefined) {
        get().setSelectedItemId(topicId)
      }
      return { ok: true, topicId }
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return { ok: false }
    } finally {
      mutationLocked = false
    }
  },

  async performTopicAction(action, payload, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      await submitGrindMutationOnce(client, `/diagnostic-tutor/study/${action}`, payload, undefined, signal)
      set({ busy: false })
      await get().refreshOverview(true, signal)
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  async submitRecall(payload, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      await submitGrindMutationOnce(client, '/diagnostic-tutor/study/recall', payload, undefined, signal)
      set({ busy: false })
      await get().refreshOverview(true, signal)
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  async performCourseAction(subpath, payload, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    const topicId = get().selectedItemId
    const body = topicId && topicId !== GRIND_RECALL_ITEM_ID
      ? { topic: topicId, ...(payload ?? {}) }
      : (payload ?? {})
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      const response = await submitGrindMutationOnce(client, `/diagnostic-tutor/course/${subpath}`, body, undefined, signal)
      if (topicId && topicId !== GRIND_RECALL_ITEM_ID && typeof response === 'object' && response !== null) {
        const parsed = parseGrindCourseState(response, topicId)
        set(state => ({
          courseState: parsed.stage !== 'unknown' ? parsed : state.courseState,
          pendingCount: recomputePendingCount({ ...state, courseState: parsed.stage !== 'unknown' ? parsed : state.courseState }),
        }))
      }
      set({ busy: false })
      if (topicId && topicId !== GRIND_RECALL_ITEM_ID) {
        await get().loadTopic(topicId, signal)
      }
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  async performApiAction(subpath, payload, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    const topicId = get().selectedItemId
    const body = topicId && topicId !== GRIND_RECALL_ITEM_ID
      ? { topic: topicId, ...(payload ?? {}) }
      : (payload ?? {})
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      await submitGrindMutationOnce(client, `/diagnostic-tutor/api/${subpath}`, body, undefined, signal)
      set({ busy: false })
      if (topicId && topicId !== GRIND_RECALL_ITEM_ID) {
        await get().loadTopic(topicId, signal)
      }
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  async performLectureAction(subpath, payload, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    const topicId = get().selectedItemId
    const body = topicId && topicId !== GRIND_RECALL_ITEM_ID
      ? { topic: topicId, ...(payload ?? {}) }
      : (payload ?? {})
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      await submitGrindMutationOnce(client, `/diagnostic-tutor/lecture/${subpath}`, body, undefined, signal)
      set({ busy: false })
      await get().loadLecture(topicId, signal)
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  async updateModelSettings(payload, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      await submitGrindMutationOnce(client, '/diagnostic-tutor/study/model', payload, undefined, signal)
      set({ busy: false })
      await get().loadSettings(signal)
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  async updatePictureMode(mode, signal) {
    if (mutationLocked) return false
    const { value: client, error } = getClient()
    if (!client) {
      set({ actionError: error })
      return false
    }
    mutationLocked = true
    set({ busy: true, actionError: undefined })
    try {
      await submitGrindMutationOnce(client, `/diagnostic-tutor/picture/${mode}`, {}, undefined, signal)
      set({ busy: false, pictureSettings: { mode } })
      return true
    } catch (cause) {
      set({ busy: false, actionError: cause instanceof Error ? cause.message : strings.common.unavailable })
      return false
    } finally {
      mutationLocked = false
    }
  },

  handleProjectionUpdate(kind) {
    const app = useAppStore.getState()
    if (app.connection.phase !== 'connected' || !app.hostGrindPluginSupported) return
    const selected = get().selectedItemId
    if (kind === 'wblecture') {
      void get().loadLecture(selected)
    } else {
      void get().refreshOverview(true)
      if (selected !== undefined && selected !== GRIND_RECALL_ITEM_ID) {
        void get().loadTopic(selected)
      }
    }
  },

  startPolling(owner) {
    pollOwners.add(owner)
    if (pollTimer !== undefined) return
    pollTimer = setInterval(() => {
      const app = useAppStore.getState()
      if (app.connection.phase !== 'connected' || !app.hostGrindPluginSupported) return
      void get().refreshOverview(false)
      const selected = get().selectedItemId
      if (selected !== undefined && selected !== GRIND_RECALL_ITEM_ID) {
        if (get().lectureState?.active) {
          void get().loadLecture(selected)
        }
      }
    }, POLL_INTERVAL_MS)
  },

  stopPolling(owner) {
    pollOwners.delete(owner)
    if (pollOwners.size === 0 && pollTimer !== undefined) {
      clearInterval(pollTimer)
      pollTimer = undefined
    }
  },
}))
