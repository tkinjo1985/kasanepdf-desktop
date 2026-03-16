import { describe, it, expect, beforeEach } from 'vitest'
import { useStore, type PageItem } from '../src/state/store'

function makePage(uid: string, srcFileId = 'f1', pageIndex = 0, rotate: 0 | 90 | 180 | 270 = 0): PageItem {
  return { uid, srcFileId, pageIndex, rotate }
}

function resetStore(pages: PageItem[] = [], selection: string[] = []) {
  useStore.setState({
    pages,
    selection,
    files: {},
    history: { past: [], future: [], last: undefined, sinceFull: 0 },
    nextFileId: 0,
  })
}

describe('store', () => {
  beforeEach(() => resetStore())

  // ──────────────────── Selection ────────────────────

  describe('selectOnly', () => {
    it('selects a single page', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().selectOnly('b')
      expect(useStore.getState().selection).toEqual(['b'])
    })

    it('replaces existing selection', () => {
      resetStore([makePage('a'), makePage('b')], ['a'])
      useStore.getState().selectOnly('b')
      expect(useStore.getState().selection).toEqual(['b'])
    })
  })

  describe('toggleSelect', () => {
    it('adds uid when not selected', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().toggleSelect('a')
      expect(useStore.getState().selection).toEqual(['a'])
    })

    it('removes uid when already selected', () => {
      resetStore([makePage('a'), makePage('b')], ['a', 'b'])
      useStore.getState().toggleSelect('a')
      expect(useStore.getState().selection).toEqual(['b'])
    })
  })

  describe('selectRangeTo', () => {
    it('selects range forward', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c'), makePage('d')], ['a'])
      useStore.getState().selectRangeTo('c')
      expect(useStore.getState().selection).toEqual(['a', 'b', 'c'])
    })

    it('selects range backward', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c'), makePage('d')], ['d'])
      useStore.getState().selectRangeTo('b')
      expect(useStore.getState().selection).toEqual(['d', 'b', 'c'])
    })

    it('selects single uid when nothing selected', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().selectRangeTo('b')
      expect(useStore.getState().selection).toEqual(['b'])
    })

    it('no-op for invalid uid', () => {
      resetStore([makePage('a'), makePage('b')], ['a'])
      useStore.getState().selectRangeTo('z')
      expect(useStore.getState().selection).toEqual(['a'])
    })
  })

  describe('clearSelection', () => {
    it('clears all selection', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().clearSelection()
      expect(useStore.getState().selection).toEqual([])
    })
  })

  // ──────────────────── Page Manipulation ────────────────────

  describe('rotateSelected', () => {
    it('rotates selected pages by 90', () => {
      resetStore([makePage('a'), makePage('b')], ['a'])
      useStore.getState().rotateSelected(90)
      expect(useStore.getState().pages[0].rotate).toBe(90)
      expect(useStore.getState().pages[1].rotate).toBe(0)
    })

    it('rotates backward -90 (270 result)', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().rotateSelected(-90)
      expect(useStore.getState().pages[0].rotate).toBe(270)
    })

    it('wraps at 360', () => {
      resetStore([makePage('a', 'f1', 0, 270)], ['a'])
      useStore.getState().rotateSelected(90)
      expect(useStore.getState().pages[0].rotate).toBe(0)
    })

    it('rotates first page when nothing selected', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().rotateSelected(90)
      expect(useStore.getState().pages[0].rotate).toBe(90)
      expect(useStore.getState().pages[1].rotate).toBe(0)
    })

    it('no-op on empty pages', () => {
      resetStore([])
      useStore.getState().rotateSelected(90)
      expect(useStore.getState().pages).toEqual([])
    })
  })

  describe('reorder', () => {
    it('moves page forward', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')])
      useStore.getState().reorder('a', 'c')
      const uids = useStore.getState().pages.map(p => p.uid)
      // splice removes 'a' → [b,c], then inserts at index 2 → [b,c,a]
      expect(uids).toEqual(['b', 'c', 'a'])
    })

    it('moves page backward', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')])
      useStore.getState().reorder('c', 'a')
      const uids = useStore.getState().pages.map(p => p.uid)
      expect(uids).toEqual(['c', 'a', 'b'])
    })

    it('no-op for invalid uids', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().reorder('z', 'a')
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b'])
    })
  })

  describe('moveSelectionBy', () => {
    it('moves selected block forward', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')], ['a'])
      useStore.getState().moveSelectionBy(1)
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['b', 'a', 'c'])
    })

    it('moves selected block backward', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')], ['c'])
      useStore.getState().moveSelectionBy(-1)
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'c', 'b'])
    })

    it('no-op when delta is 0', () => {
      resetStore([makePage('a'), makePage('b')], ['a'])
      useStore.getState().moveSelectionBy(0)
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b'])
    })

    it('no-op when selection is empty', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().moveSelectionBy(1)
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b'])
    })
  })

  describe('deleteSelected', () => {
    it('removes selected pages and clears selection', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')], ['b'])
      useStore.getState().deleteSelected()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'c'])
      expect(useStore.getState().selection).toEqual([])
    })

    it('no-op when selection is empty', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().deleteSelected()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b'])
    })
  })

  describe('addPages', () => {
    it('appends pages', () => {
      resetStore([makePage('a')])
      useStore.getState().addPages([makePage('b'), makePage('c')])
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b', 'c'])
    })
  })

  describe('setPages', () => {
    it('replaces all pages', () => {
      resetStore([makePage('a'), makePage('b')])
      useStore.getState().setPages([makePage('x')])
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['x'])
    })
  })

  // ──────────────────── File Management ────────────────────

  describe('addFileRecord', () => {
    it('adds a file record', () => {
      useStore.getState().addFileRecord({
        id: 'f1', name: 'test.pdf', data: new Uint8Array([1, 2, 3]),
        pageCount: 2, thumbCacheKey: 'c1',
      })
      expect(useStore.getState().files['f1']).toBeDefined()
      expect(useStore.getState().files['f1'].name).toBe('test.pdf')
    })
  })

  describe('allocateFileId', () => {
    it('returns incrementing file ids', () => {
      expect(useStore.getState().allocateFileId()).toBe('f1')
      expect(useStore.getState().allocateFileId()).toBe('f2')
      expect(useStore.getState().allocateFileId()).toBe('f3')
    })
  })

  describe('clearAll', () => {
    it('resets to initial state', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().addFileRecord({
        id: 'f1', name: 'test.pdf', data: new Uint8Array([1]),
        pageCount: 1, thumbCacheKey: 'c1',
      })
      useStore.getState().clearAll()
      const s = useStore.getState()
      expect(s.pages).toEqual([])
      expect(s.selection).toEqual([])
      expect(s.files).toEqual({})
      expect(s.nextFileId).toBe(0)
    })
  })

  // ──────────────────── History (Undo/Redo) ────────────────────

  describe('undo / redo', () => {
    it('undo restores rotation', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().rotateSelected(90)
      expect(useStore.getState().pages[0].rotate).toBe(90)
      useStore.getState().undo()
      expect(useStore.getState().pages[0].rotate).toBe(0)
    })

    it('redo restores undone rotation', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().rotateSelected(90)
      useStore.getState().undo()
      expect(useStore.getState().pages[0].rotate).toBe(0)
      useStore.getState().redo()
      expect(useStore.getState().pages[0].rotate).toBe(90)
    })

    it('undo restores reorder', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')])
      useStore.getState().reorder('a', 'c')
      const afterReorder = useStore.getState().pages.map(p => p.uid)
      expect(afterReorder).toEqual(['b', 'c', 'a'])
      useStore.getState().undo()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b', 'c'])
    })

    it('undo restores deleted pages at correct indices', () => {
      resetStore([makePage('a'), makePage('b'), makePage('c')], ['b'])
      useStore.getState().deleteSelected()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'c'])
      useStore.getState().undo()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a', 'b', 'c'])
    })

    it('undo is no-op with empty past', () => {
      resetStore([makePage('a')])
      useStore.getState().undo()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a'])
    })

    it('redo is no-op with empty future', () => {
      resetStore([makePage('a')])
      useStore.getState().redo()
      expect(useStore.getState().pages.map(p => p.uid)).toEqual(['a'])
    })

    it('full round-trip: rotate -> undo -> redo -> undo', () => {
      resetStore([makePage('a'), makePage('b')], ['a', 'b'])
      useStore.getState().rotateSelected(90)
      expect(useStore.getState().pages.map(p => p.rotate)).toEqual([90, 90])
      useStore.getState().undo()
      expect(useStore.getState().pages.map(p => p.rotate)).toEqual([0, 0])
      useStore.getState().redo()
      expect(useStore.getState().pages.map(p => p.rotate)).toEqual([90, 90])
      useStore.getState().undo()
      expect(useStore.getState().pages.map(p => p.rotate)).toEqual([0, 0])
    })

    it('new action clears future stack', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().rotateSelected(90)
      useStore.getState().undo()
      expect(useStore.getState().history.future.length).toBe(1)
      // New action should clear future
      useStore.getState().rotateSelected(-90)
      expect(useStore.getState().history.future).toEqual([])
    })

    it('history is capped at 50 entries', () => {
      resetStore([makePage('a')], ['a'])
      for (let i = 0; i < 60; i++) {
        // Force sinceFull to always create full snapshots
        useStore.setState(s => ({ history: { ...s.history, sinceFull: 0, last: undefined } }))
        useStore.getState().rotateSelected(90)
      }
      expect(useStore.getState().history.past.length).toBeLessThanOrEqual(50)
    })
  })

  describe('commitHistory grouping', () => {
    it('groups same-type ops within 500ms', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().commitHistory('rotate')
      const countAfterFirst = useStore.getState().history.past.length
      // Second commit of same type should be grouped (within 500ms)
      useStore.getState().commitHistory('rotate')
      expect(useStore.getState().history.past.length).toBe(countAfterFirst)
    })

    it('does not group different types', () => {
      resetStore([makePage('a')], ['a'])
      useStore.getState().commitHistory('rotate')
      const countAfterFirst = useStore.getState().history.past.length
      useStore.getState().commitHistory('reorder')
      expect(useStore.getState().history.past.length).toBe(countAfterFirst + 1)
    })

    it('merge always creates full snapshot', () => {
      resetStore([makePage('a')], ['a'])
      // Set sinceFull to non-zero so non-merge would create diff
      useStore.setState(s => ({ history: { ...s.history, sinceFull: 1 } }))
      useStore.getState().commitHistory('merge')
      const entry = useStore.getState().history.past[0]
      expect(entry.kind).toBe('full')
    })

    it('creates full snapshot every 5th op', () => {
      resetStore([makePage('a')], ['a'])
      // sinceFull=0 → full, sinceFull=1..4 → diff, sinceFull=5 → full
      useStore.setState(s => ({ history: { ...s.history, sinceFull: 0 } }))
      useStore.getState().commitHistory('rotate')
      expect(useStore.getState().history.past[0].kind).toBe('full')

      // Reset last to prevent grouping
      useStore.setState(s => ({ history: { ...s.history, last: undefined, sinceFull: 1 } }))
      useStore.getState().commitHistory('rotate')
      const second = useStore.getState().history.past[1]
      expect(second.kind).toBe('diff')
    })
  })
})
