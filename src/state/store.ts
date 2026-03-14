import { create } from 'zustand'
import type { PDFDocumentProxy } from 'pdfjs-dist'

export type FileRecord = {
  id: string
  name: string
  data: Uint8Array
  pageCount: number
  thumbCacheKey: string
  doc?: PDFDocumentProxy
  hasPageLabels?: boolean
}

export type PageItem = {
  uid: string
  srcFileId: string
  pageIndex: number
  rotate: 0 | 90 | 180 | 270
}

type OpType = 'reorder' | 'rotate' | 'delete' | 'merge'

type HistFull = { kind: 'full'; type: OpType; pages: PageItem[]; selection: string[] }
type HistDiffReorder = { kind: 'diff'; type: 'reorder'; prevSelection: string[]; order: string[] }
type HistDiffRotate = { kind: 'diff'; type: 'rotate'; prevSelection: string[]; rotations: Record<string, 0|90|180|270> }
type HistDiffDelete = { kind: 'diff'; type: 'delete'; prevSelection: string[]; removed: { index: number; item: PageItem }[] }
type HistEntry = HistFull | HistDiffReorder | HistDiffRotate | HistDiffDelete

type State = {
  pages: PageItem[]
  selection: string[]
  files: Record<string, FileRecord>
  history: { past: HistEntry[]; future: { pages: PageItem[]; selection: string[] }[]; last?: { type: OpType; ts: number }; sinceFull: number }
  nextFileId: number
}

type Actions = {
  setPages: (pages: PageItem[]) => void
  rotateSelected: (delta: 90 | -90) => void
  addPages: (pages: PageItem[]) => void
  addFileRecord: (file: FileRecord) => void
  allocateFileId: () => string
  selectOnly: (uid: string) => void
  toggleSelect: (uid: string) => void
  selectRangeTo: (uid: string) => void
  clearSelection: () => void
  moveSelectionBy: (delta: number) => void
  reorder: (fromUid: string, toUid: string) => void
  deleteSelected: () => void
  undo: () => void
  redo: () => void
  commitHistory: (type: OpType) => void
  clearAll: () => void
}

export const useStore = create<State & Actions>((set, get) => ({
  pages: [],
  selection: [],
  files: {},
  history: { past: [], future: [], last: undefined, sinceFull: 0 },
  nextFileId: 0,
  setPages: (pages) => set({ pages }),
  rotateSelected: (delta) => {
    const { pages, selection } = get()
    if (pages.length === 0) return
    get().commitHistory('rotate')
    // If nothing selected, rotate the current (first) page to match preview UX
    const targetSet = selection.length ? new Set(selection) : new Set([pages[0].uid])
    const rotated = pages.map(p => targetSet.has(p.uid)
      ? { ...p, rotate: (((p.rotate + delta) % 360) + 360) % 360 as 0|90|180|270 }
      : p)
    set({ pages: rotated })
  },
  addPages: (more) => set(state => ({ pages: [...state.pages, ...more] })),
  addFileRecord: (file) => set(state => ({ files: { ...state.files, [file.id]: file } })),
  allocateFileId: () => {
    const next = get().nextFileId + 1
    set({ nextFileId: next })
    return `f${next}`
  },
  selectOnly: (uid) => set({ selection: [uid] }),
  toggleSelect: (uid) => set(state => ({ selection: state.selection.includes(uid) ? state.selection.filter(x => x !== uid) : [...state.selection, uid] })),
  selectRangeTo: (uid) => set(state => {
    const { pages, selection } = state
    if (selection.length === 0) return { selection: [uid] }
    const last = selection[selection.length - 1]
    const ids = pages.map(p => p.uid)
    const a = ids.indexOf(last)
    const b = ids.indexOf(uid)
    if (a < 0 || b < 0) return { selection }
    const [start, end] = a <= b ? [a, b] : [b, a]
    return { selection: Array.from(new Set([...selection, ...ids.slice(start, end + 1)])) }
  }),
  clearSelection: () => set({ selection: [] }),
  moveSelectionBy: (delta) => {
    const state = get()
    if (delta === 0 || state.selection.length === 0) return
    get().commitHistory('reorder')
    const ids = state.pages.map(p => p.uid)
    // Move first selected block by delta
    const selectedSet = new Set(state.selection)
    const block = state.pages.filter(p => selectedSet.has(p.uid))
    const others = state.pages.filter(p => !selectedSet.has(p.uid))
    const insertIndex = Math.max(0, Math.min(others.length, ids.findIndex(id => id === block[0]?.uid) + delta))
    // Reconstruct pages
    const before = others.slice(0, insertIndex)
    const after = others.slice(insertIndex)
    const newPages = [...before, ...block, ...after]
    set({ pages: newPages })
  },
  reorder: (fromUid, toUid) => {
    const state = get()
    const fromIdx = state.pages.findIndex(p => p.uid === fromUid)
    const toIdx = state.pages.findIndex(p => p.uid === toUid)
    if (fromIdx < 0 || toIdx < 0) return
    get().commitHistory('reorder')
    const pages = state.pages.slice()
    const [moved] = pages.splice(fromIdx, 1)
    pages.splice(toIdx, 0, moved)
    set({ pages })
  },
  deleteSelected: () => {
    const state = get()
    if (state.selection.length === 0) return
    get().commitHistory('delete')
    const selected = new Set(state.selection)
    const pages = state.pages.filter(p => !selected.has(p.uid))
    set({ pages, selection: [] })
  },
  undo: () => set(state => {
    const { past, future } = state.history
    if (past.length === 0) return {}
    const curSnapshot = { pages: state.pages, selection: state.selection }
    const last = past[past.length - 1] as HistEntry
    const newPast = past.slice(0, past.length - 1)
    let newPages = state.pages.slice()
    let newSelection = state.selection.slice()
    if (last.kind === 'full') {
      newPages = last.pages.map(p => ({ ...p }))
      newSelection = [...last.selection]
    } else if (last.kind === 'diff') {
      if (last.type === 'reorder') {
        const order = last.order
        const pos = new Map(order.map((id, i) => [id, i]))
        newPages.sort((a, b) => (pos.get(a.uid) ?? Number.MAX_SAFE_INTEGER) - (pos.get(b.uid) ?? Number.MAX_SAFE_INTEGER))
        newSelection = [...last.prevSelection]
      } else if (last.type === 'rotate') {
        const rot = last.rotations
        newPages = newPages.map(p => (p.uid in rot ? { ...p, rotate: rot[p.uid] } : p))
        newSelection = [...last.prevSelection]
      } else if (last.type === 'delete') {
        // reinsert removed items at original indices (ascending)
        const arr = newPages.slice()
        for (const { index, item } of last.removed) {
          arr.splice(index, 0, { ...item })
        }
        newPages = arr
        newSelection = [...last.prevSelection]
      }
    }
    const newFuture = [{ pages: curSnapshot.pages, selection: curSnapshot.selection }, ...future].slice(0, 50)
    return { pages: newPages, selection: newSelection, history: { ...state.history, past: newPast, future: newFuture, last: undefined } }
  }),
  redo: () => set(state => {
    const { past, future } = state.history
    if (future.length === 0) return {}
    const current: { pages: PageItem[]; selection: string[] } = { pages: state.pages, selection: state.selection }
    const next = future[0]
    const newFuture = future.slice(1)
    const newPast: HistEntry[] = [
      ...past,
      { kind: 'full' as const, type: 'reorder' as const, pages: current.pages.map(p => ({ ...p })), selection: [...current.selection] }
    ].slice(-50)
    return { pages: next.pages, selection: next.selection, history: { ...state.history, past: newPast, future: newFuture, last: undefined } }
  }),
  commitHistory: (type) => set(state => {
    const now = Date.now()
    const last = state.history.last
    const withinGroup = last && last.type === type && now - last.ts <= 500
    if (withinGroup) {
      // skip adding new snapshot to group
      return { history: { ...state.history, last: { type, ts: now } } }
    }
    // For non-page-modifying actions like 'merge', always take a full snapshot once
    const doFull = type === 'merge' ? true : (state.history.sinceFull % 5 === 0)
    let entry: HistEntry
    if (doFull) {
      entry = { kind: 'full', type, pages: state.pages.map(p => ({ ...p })), selection: [...state.selection] }
    } else {
      if (type === 'reorder') {
        entry = { kind: 'diff', type, prevSelection: [...state.selection], order: state.pages.map(p => p.uid) }
      } else if (type === 'rotate') {
        const targets = state.selection.length ? state.selection : (state.pages[0] ? [state.pages[0].uid] : [])
        const rot: Record<string, 0|90|180|270> = {}
        for (const id of targets) {
          const p = state.pages.find(pp => pp.uid === id)
          if (p) rot[id] = p.rotate
        }
        entry = { kind: 'diff', type, prevSelection: [...state.selection], rotations: rot }
      } else {
        // delete
        const setSel = new Set(state.selection)
        const removed = state.pages
          .map((p, idx) => ({ p, idx }))
          .filter(x => setSel.has(x.p.uid))
          .map(x => ({ index: x.idx, item: { ...x.p } }))
          .sort((a, b) => a.index - b.index)
        entry = { kind: 'diff', type: 'delete', prevSelection: [...state.selection], removed }
      }
    }
    let newPast = [...state.history.past, entry].slice(-50)
    // Rough memory cap ~10MB for history snapshots
    const MAX_BYTES = 10 * 1024 * 1024
    try {
      let approx = JSON.stringify(newPast).length
      while (approx > MAX_BYTES && newPast.length > 1) {
        newPast = newPast.slice(1)
        approx = JSON.stringify(newPast).length
      }
    } catch {}
    return { history: { past: newPast, future: [], last: { type, ts: now }, sinceFull: state.history.sinceFull + 1 } }
  }),
  clearAll: () => {
    // Destroy pdf.js docs to free resources
    try {
      const files = get().files
      for (const f of Object.values(files)) {
        try { (f.doc as any)?.destroy?.() } catch {}
      }
    } catch {}
    set({ pages: [], selection: [], files: {}, history: { past: [], future: [], last: undefined, sinceFull: 0 }, nextFileId: 0 })
  },
}))
