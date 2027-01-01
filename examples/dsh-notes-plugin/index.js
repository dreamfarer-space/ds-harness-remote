const REMOTE_PLUGIN_SYMBOL = Symbol.for('dsh.remote.plugin.v1')

const PLUGIN_NAME = 'dsh-notes-plugin'
const PLUGIN_ID = 'dsh-notes'
const SERVICE_KEY = 'dshNotesPlugin'

function createInitialNotes() {
  return [
    {
      id: 'note-1',
      title: 'Review release checklist',
      body: 'Confirm Host authorization snapshot and cross-client UI rendering.',
      tag: 'work',
      done: false,
    },
    {
      id: 'note-2',
      title: 'Try declarative native forms',
      body: 'Create, toggle, edit, and delete items from mobile or PC Client Mode.',
      tag: 'idea',
      done: true,
    },
  ]
}

function buildHomeDocument(notes) {
  const doneCount = notes.filter(item => item.done).length
  const openCount = notes.length - doneCount
  const nodes = [
    {
      type: 'metric',
      id: 'metric-summary',
      label: 'Completed / Total',
      value: `${doneCount} / ${notes.length}`,
      hint: `${openCount} open`,
      tone: openCount === 0 && notes.length > 0 ? 'success' : 'info',
    },
  ]

  if (notes.length === 0) {
    nodes.push({
      type: 'empty-state',
      id: 'notes-empty',
      title: 'No notes yet',
      description: 'Use the form below to create your first note or todo item.',
    })
  } else {
    nodes.push({
      type: 'list',
      id: 'notes-list',
      emptyText: 'No notes yet',
      items: notes.map(item => ({
        id: item.id,
        title: item.done ? `[Done] ${item.title}` : item.title,
        subtitle: item.body || undefined,
        trailingText: item.done ? 'Tap to reopen' : 'Tap to complete',
        badge: {
          label: item.tag,
          tone: item.done ? 'success' : 'neutral',
        },
        action: {
          actionId: 'toggle',
          payload: { id: item.id },
        },
      })),
    })

    nodes.push({
      type: 'section',
      id: 'manage-section',
      title: 'Manage Notes',
      subtitle: 'Edit details or remove an item',
      children: notes.map(item => ({
        type: 'card',
        id: `card-${item.id}`,
        title: item.title,
        subtitle: item.body || item.tag,
        children: [
          {
            type: 'action-button',
            id: `edit-${item.id}`,
            label: 'Edit',
            actionId: 'edit',
            variant: 'secondary',
            payload: { id: item.id },
          },
          {
            type: 'action-button',
            id: `delete-${item.id}`,
            label: 'Delete',
            actionId: 'delete',
            variant: 'danger',
            payload: { id: item.id },
            confirm: {
              title: 'Delete note',
              message: `Delete "${item.title}"? This cannot be undone.`,
              confirmLabel: 'Delete',
              cancelLabel: 'Cancel',
            },
          },
        ],
      })),
    })
  }

  nodes.push({
    type: 'form',
    id: 'create-note-form',
    formId: 'create-note',
    title: 'New Note / Todo',
    submitLabel: 'Add Note',
    submitActionId: 'create',
    fields: [
      {
        type: 'text',
        name: 'title',
        label: 'Title',
        placeholder: 'What needs to be done?',
        required: true,
        maxLength: 80,
      },
      {
        type: 'select',
        name: 'tag',
        label: 'Category',
        defaultValue: 'work',
        options: [
          { value: 'work', label: 'Work' },
          { value: 'personal', label: 'Personal' },
          { value: 'idea', label: 'Idea' },
        ],
      },
      {
        type: 'toggle',
        name: 'done',
        label: 'Mark as completed',
        defaultValue: false,
      },
      {
        type: 'textarea',
        name: 'body',
        label: 'Details',
        placeholder: 'Optional notes...',
        maxLength: 500,
      },
    ],
  })

  return {
    version: 1,
    screenId: 'home',
    title: 'Notes & Todo',
    subtitle: `${notes.length} items (${openCount} open)`,
    refreshable: true,
    headerActions: [
      {
        type: 'action-button',
        id: 'header-refresh',
        label: 'Refresh',
        actionId: 'refresh',
        variant: 'secondary',
      },
    ],
    nodes,
  }
}

function buildEditDocument(notes, noteId) {
  const note = notes.find(item => item.id === noteId)
  if (!note) {
    return buildHomeDocument(notes)
  }

  return {
    version: 1,
    screenId: 'edit',
    title: `Edit: ${note.title}`,
    subtitle: `Category: ${note.tag}`,
    refreshable: false,
    headerActions: [
      {
        type: 'action-button',
        id: 'header-back-home',
        label: 'All Notes',
        actionId: 'refresh',
        variant: 'secondary',
        payload: { screenId: 'home' },
      },
    ],
    nodes: [
      {
        type: 'form',
        id: `edit-form-${note.id}`,
        formId: `edit-${note.id}`,
        title: 'Edit Note',
        submitLabel: 'Save Changes',
        submitActionId: 'save',
        payload: { id: note.id },
        fields: [
          {
            type: 'text',
            name: 'title',
            label: 'Title',
            defaultValue: note.title,
            required: true,
            maxLength: 80,
          },
          {
            type: 'select',
            name: 'tag',
            label: 'Category',
            defaultValue: note.tag,
            options: [
              { value: 'work', label: 'Work' },
              { value: 'personal', label: 'Personal' },
              { value: 'idea', label: 'Idea' },
            ],
          },
          {
            type: 'toggle',
            name: 'done',
            label: 'Completed',
            defaultValue: note.done,
          },
          {
            type: 'textarea',
            name: 'body',
            label: 'Details',
            defaultValue: note.body,
            maxLength: 500,
          },
        ],
      },
      {
        type: 'action-button',
        id: `edit-delete-${note.id}`,
        label: 'Delete Note',
        actionId: 'delete',
        variant: 'danger',
        payload: { id: note.id },
        confirm: {
          title: 'Delete note',
          message: `Delete "${note.title}"? This cannot be undone.`,
          confirmLabel: 'Delete',
          cancelLabel: 'Cancel',
        },
      },
    ],
  }
}

function assertNotAborted(signal) {
  if (signal && signal.aborted) {
    const err = new Error('Operation aborted')
    err.name = 'AbortError'
    throw err
  }
}

export default {
  name: PLUGIN_NAME,
  apply(ctx) {
    const notes = createInitialNotes()
    let nextId = 3

    const contribution = {
      manifest: {
        pluginId: PLUGIN_ID,
        displayName: 'Notes & Todo',
        description: 'Standalone notes and todo manager via declarative native UI',
        version: '1.0.0',
        icon: 'file',
        category: 'productivity',
        uiMode: 'declarative-native',
        capabilities: ['declarative-ui.v1'],
        entryScreen: 'home',
        permissionsSummary: {
          readOnly: false,
          notes: 'Manage local in-memory notes and todo items on Host',
        },
      },
      actions: ['create', 'toggle', 'edit', 'save', 'delete', 'refresh'],

      async describeUi(screenId, params, callCtx) {
        assertNotAborted(callCtx?.signal)
        if (screenId === 'edit') {
          const targetId = typeof params?.id === 'string' ? params.id.trim() : ''
          if (!targetId) {
            return buildHomeDocument(notes)
          }
          return buildEditDocument(notes, targetId)
        }
        return buildHomeDocument(notes)
      },

      async handleAction(req, callCtx) {
        assertNotAborted(callCtx?.signal)
        const payload = req.payload && typeof req.payload === 'object' ? req.payload : {}

        if (req.actionId === 'create') {
          const title = typeof payload.title === 'string' ? payload.title.trim() : ''
          if (!title) {
            return {
              kind: 'toast',
              toast: { message: 'Title is required', tone: 'warning' },
            }
          }
          const tag = typeof payload.tag === 'string' && ['work', 'personal', 'idea'].includes(payload.tag)
            ? payload.tag
            : 'work'
          const body = typeof payload.body === 'string' ? payload.body.trim() : ''
          const done = Boolean(payload.done)
          notes.unshift({ id: `note-${nextId++}`, title, body, tag, done })
          return {
            kind: 'document',
            document: buildHomeDocument(notes),
            toast: { message: 'Note added', tone: 'success' },
          }
        }

        if (req.actionId === 'toggle') {
          const id = typeof payload.id === 'string' ? payload.id : ''
          const item = notes.find(n => n.id === id)
          if (!item) {
            return { kind: 'toast', toast: { message: 'Note not found', tone: 'warning' } }
          }
          item.done = !item.done
          return {
            kind: 'document',
            document: buildHomeDocument(notes),
            toast: { message: item.done ? 'Marked completed' : 'Reopened', tone: 'info' },
          }
        }

        if (req.actionId === 'edit') {
          const id = typeof payload.id === 'string' ? payload.id.trim() : ''
          const item = id ? notes.find(n => n.id === id) : undefined
          if (!item) {
            return { kind: 'toast', toast: { message: 'Note not found', tone: 'warning' } }
          }
          return {
            kind: 'navigate',
            screenId: 'edit',
            params: { id: item.id },
          }
        }

        if (req.actionId === 'save') {
          const id = typeof payload.id === 'string' ? payload.id.trim() : ''
          if (!id) {
            return {
              kind: 'toast',
              toast: { message: 'Note ID is required', tone: 'error' },
            }
          }
          const item = notes.find(n => n.id === id)
          if (!item) {
            return {
              kind: 'document',
              document: buildHomeDocument(notes),
              toast: { message: 'Note no longer exists', tone: 'warning' },
            }
          }
          const title = typeof payload.title === 'string' ? payload.title.trim() : ''
          if (!title) {
            return { kind: 'toast', toast: { message: 'Title is required', tone: 'warning' } }
          }
          item.title = title
          if (typeof payload.tag === 'string' && ['work', 'personal', 'idea'].includes(payload.tag)) {
            item.tag = payload.tag
          }
          if (typeof payload.body === 'string') {
            item.body = payload.body.trim()
          }
          if (typeof payload.done === 'boolean') {
            item.done = payload.done
          }
          return {
            kind: 'document',
            document: buildHomeDocument(notes),
            toast: { message: 'Changes saved', tone: 'success' },
          }
        }

        if (req.actionId === 'delete') {
          const id = typeof payload.id === 'string' ? payload.id.trim() : ''
          if (!id) {
            return {
              kind: 'toast',
              toast: { message: 'Note ID is required', tone: 'error' },
            }
          }
          const idx = notes.findIndex(n => n.id === id)
          if (idx < 0) {
            return {
              kind: 'toast',
              toast: { message: 'Note not found', tone: 'warning' },
            }
          }
          notes.splice(idx, 1)
          return {
            kind: 'document',
            document: buildHomeDocument(notes),
            toast: { message: 'Note deleted', tone: 'info' },
          }
        }

        if (req.actionId === 'refresh') {
          const targetScreen = payload.screenId === 'home' ? 'home' : (req.screenId || 'home')
          const targetId = typeof payload.id === 'string' ? payload.id.trim() : ''
          return {
            kind: 'document',
            document: targetScreen === 'edit' && targetId
              ? buildEditDocument(notes, targetId)
              : buildHomeDocument(notes),
            toast: { message: 'Refreshed', tone: 'info' },
          }
        }

        return { kind: 'noop' }
      },
    }

    ctx.provide(SERVICE_KEY, {
      [REMOTE_PLUGIN_SYMBOL]: contribution,
    })
  },
}
