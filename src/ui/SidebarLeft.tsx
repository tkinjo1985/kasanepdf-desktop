import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ThumbScheduler, calcPriority } from '../pdf/thumbScheduler'
import { useTranslation } from 'react-i18next'
import { useUiLayout } from '../state/uiLayout'
import { navigateToLocale, type Locale } from '../i18n'
import { useEntitlements } from '../state/entitlements'
import { useAuth } from '../state/auth'
import { Settings, HelpCircle } from 'lucide-react'

function ThumbItem({ uid, pageNumber, pos, setsize, focusable }: { uid: string; pageNumber: number; pos: number; setsize: number; focusable: boolean }) {
  const selection = useStore(s => s.selection)
  const selectOnly = useStore(s => s.selectOnly)
  const toggleSelect = useStore(s => s.toggleSelect)
  const selectRangeTo = useStore(s => s.selectRangeTo)
  const page = useStore(s => s.pages.find(p => p.uid === uid))
  const file = useStore(s => s.files[page?.srcFileId || ''])
  const [thumbUrl, setThumbUrl] = useState<string | null>(null)
  const [visible, setVisible] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const obsRef = useRef<IntersectionObserver | null>(null)
  const runningId = useRef<string | null>(null)
  const lastRenderKeyRef = useRef<string | null>(null)
  const isSelected = selection.includes(uid)
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: uid })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }
  useEffect(() => {
    // Observe visibility relative to the aside scroll container
    if (!rootRef.current) return
    obsRef.current?.disconnect()
    const scrollRoot = rootRef.current.closest('aside') || undefined
    const obs = new IntersectionObserver((entries) => {
      const e = entries[0]
      setVisible(!!e?.isIntersecting)
    }, { root: scrollRoot as Element | undefined, threshold: 0.01 })
    obs.observe(rootRef.current)
    obsRef.current = obs
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!file || !file.doc || !page) return
      const renderKey = `${uid}:${page.pageIndex}:${page.rotate}`
      runningId.current = renderKey
      // Only clear the image when the render key actually changes
      if (lastRenderKeyRef.current !== renderKey) {
        setThumbUrl(null)
        lastRenderKeyRef.current = renderKey
      }
      try {
        const fp = (file.doc as any)?.fingerprint
        const prefix = file.thumbCacheKey ?? fp ?? `file:${file.id}`
        const focusedUid = useStore.getState().selection.slice(-1)[0]
        const idx = useStore.getState().pages.findIndex(p => p.uid === uid)
        const focusIdx = useStore.getState().pages.findIndex(p => p.uid === focusedUid)
        const distance = focusIdx >= 0 && idx >= 0 ? Math.abs(idx - focusIdx) : 999
        const prio = calcPriority(100, distance, visible, isSelected)
        const url = await ThumbScheduler.enqueue({
          id: renderKey,
          priority: prio,
          doc: file.doc,
          pageIndex: page.pageIndex,
          rotate: page.rotate,
          cacheKeyPrefix: prefix,
        })
        if (!cancelled && runningId.current === renderKey) setThumbUrl(url)
      } catch (e) {
        // ignore (abort or render error)
      }
    }
    run()
    const t = setTimeout(run, 500) // rotate等の再生成デバウンス
    return () => { cancelled = true; clearTimeout(t); if (runningId.current) ThumbScheduler.cancel(runningId.current) }
  }, [file?.doc, file?.id, page?.pageIndex, page?.rotate, visible, isSelected])

  // When selection changes, only trigger render if we don't yet have a thumbnail.
  useEffect(() => {
    if (!isSelected) return
    if (thumbUrl != null) return
    // trigger priority render without clearing existing UI
    let cancelled = false
    ;(async () => {
      if (!file || !file.doc || !page) return
      const renderKey = `${uid}:${page.pageIndex}:${page.rotate}`
      try {
        const fp = (file.doc as any)?.fingerprint
        const prefix = file.thumbCacheKey ?? fp ?? `file:${file.id}`
        const focusedUid = useStore.getState().selection.slice(-1)[0]
        const idx = useStore.getState().pages.findIndex(p => p.uid === uid)
        const focusIdx = useStore.getState().pages.findIndex(p => p.uid === focusedUid)
        const distance = focusIdx >= 0 && idx >= 0 ? Math.abs(idx - focusIdx) : 999
        const prio = calcPriority(100, distance, true, true)
        const url = await ThumbScheduler.enqueue({
          id: renderKey,
          priority: prio,
          doc: file.doc,
          pageIndex: page.pageIndex,
          rotate: page.rotate,
          cacheKeyPrefix: prefix,
        })
        if (!cancelled) setThumbUrl(u => u ?? url)
      } catch {}
    })()
    return () => { cancelled = true }
  }, [isSelected])
  function onClick(e: React.MouseEvent) {
    if (e.shiftKey) selectRangeTo(uid)
    else if (e.metaKey || e.ctrlKey) toggleSelect(uid)
    else selectOnly(uid)
  }
  return (
  <div ref={(el)=>{ setNodeRef(el); rootRef.current = el }} style={style} {...attributes} {...listeners}
      role="option" aria-selected={isSelected} aria-posinset={pos} aria-setsize={setsize}
      className={`group p-2 rounded-xl cursor-pointer transition-smooth ${isSelected ? 'bg-gradient-to-br from-primary-500 to-accent-500 shadow-lg scale-105' : 'card-modern hover:scale-105'}`}
      tabIndex={focusable ? 0 : -1}
      onClick={onClick}
      >
      {thumbUrl ? (
        <img src={thumbUrl} alt={`Page ${pageNumber}`} className="w-full h-auto rounded-lg mb-2 shadow-md border border-accent-700/20" />
      ) : (
        <div className="w-full h-20 bg-gradient-to-br from-primary-700 to-primary-800 rounded-lg mb-2 text-xs flex items-center justify-center text-[#E8E0D4]/60 animate-pulse">
          <span className="animate-fade-in">Page {pageNumber}</span>
        </div>
      )}
      <p className="text-[11px] text-center text-[#E8E0D4] font-medium">{pageNumber}</p>
    </div>
  )
}

export function SidebarLeft({ onOpenHelp, onOpenSettings }: { onOpenHelp?: () => void; onOpenSettings?: () => void } = {}) {
  const { t, i18n } = useTranslation('common')
  const listRef = useRef<HTMLDivElement>(null)
  const pages = useStore(s => s.pages)
  const reorder = useStore(s => s.reorder)
  const moveSelectionBy = useStore(s => s.moveSelectionBy)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const selection = useStore(s => s.selection)
  const leftOpen = useUiLayout(s => s.leftOpen)
  const closeAll = useUiLayout(s => s.closeAll)
  const plan = useEntitlements(s => s.entitlements.plan)
  const user = useAuth(s => s.user)
  const authLoading = useAuth(s => s.loading)
  const signIn = useAuth(s => s.signIn)
  const signOut = useAuth(s => s.signOut)

  function switchLang(lang: 'ja'|'en') {
    try { localStorage.setItem('locale', lang) } catch {}
    i18n.changeLanguage(lang)
    navigateToLocale(lang as Locale)
  }
  const focusUid = selection[selection.length - 1] || pages[0]?.uid
  useEffect(() => {
    const el = listRef.current
    if (el) el.setAttribute('tabindex', '0')
    const handler = (e: KeyboardEvent) => {
      if (!e.altKey) return
      if (e.key === 'ArrowUp') { e.preventDefault(); moveSelectionBy(-1) }
      if (e.key === 'ArrowDown') { e.preventDefault(); moveSelectionBy(1) }
    }
    el?.addEventListener('keydown', handler)
    return () => el?.removeEventListener('keydown', handler)
  }, [moveSelectionBy])
  // Light prefetch around focused page (via scheduler, lower priority)
  useEffect(() => {
    const focusedIndex = pages.findIndex(p => p.uid === focusUid)
    if (focusedIndex < 0) return
    const neighbors = [focusedIndex - 1, focusedIndex + 1, focusedIndex + 2].filter(i => i >= 0 && i < pages.length)
    const run = async () => {
      for (const idx of neighbors) {
        const p = pages[idx]
        const file = useStore.getState().files[p.srcFileId]
        try {
          if (!file || !file.doc) continue
          const fp = (file.doc as any)?.fingerprint
          const prefix = file.thumbCacheKey ?? fp ?? `file:${file.id}`
          const prio = calcPriority(200, Math.abs(idx - focusedIndex), true, false)
          ThumbScheduler.enqueue({ id: `prefetch:${p.uid}:${p.pageIndex}`, priority: prio, doc: file.doc, pageIndex: p.pageIndex, rotate: p.rotate, cacheKeyPrefix: prefix }).catch(()=>{})
        } catch {}
      }
    }
    const t = setTimeout(run, 300)
    return () => clearTimeout(t)
  }, [focusUid, pages])
  return (
    <aside className={`w-64 shrink-0 overflow-y-auto border-r border-accent-700/20 bg-[#1E2A3A] p-4 fixed inset-y-0 left-0 z-40 transform transition-transform duration-300 ease-in-out ${leftOpen ? 'translate-x-0' : '-translate-x-full'} lg:static lg:translate-x-0 lg:z-auto pt-16 lg:pt-4 flex flex-col`}
      role="region" aria-label={t('sidebar_left.title') as string}>
  <h2 id="thumbs-heading" className="text-xs uppercase text-[#E8E0D4]/80 mb-3 font-semibold tracking-wide">{t('sidebar_left.title')}</h2>
      <DndContext sensors={sensors} onDragEnd={({ active, over }) => { if (over && active.id !== over.id) reorder(String(active.id), String(over.id)) }}>
        <SortableContext items={pages.map(p => p.uid)} strategy={verticalListSortingStrategy}>
          <div
            ref={listRef}
            role="listbox"
            aria-multiselectable="true"
            aria-labelledby="thumbs-heading"
            className="grid grid-cols-2 gap-3"
          >
            {pages.map((p, idx) => (
              <ThumbItem key={p.uid} uid={p.uid} pageNumber={p.pageIndex} pos={idx+1} setsize={pages.length} focusable={p.uid === focusUid} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <div className="sr-only" role="status" aria-live="polite">Selected: {selection.length}</div>

      {/* Mobile-only menu section */}
      <div className="lg:hidden mt-auto pt-4 border-t border-accent-700/20 space-y-2 text-sm">
        {!authLoading && !user && (
          <button
            className="w-full px-3 py-2 rounded-lg btn-gradient text-sm font-medium text-white shadow hover:shadow-lg transition-smooth"
            onClick={() => { signIn(); closeAll() }}
          >
            {t('auth.login')}
          </button>
        )}
        {user && (
          <div className="flex items-center gap-2 px-2 py-1.5">
            {user.photoURL && (
              <img src={user.photoURL} alt="" className="w-7 h-7 rounded-full border border-accent-700/20" referrerPolicy="no-referrer" />
            )}
            <span className="text-xs text-[#E8E0D4]/80 truncate flex-1">{user.displayName || user.email}</span>
            <button
              className="px-2 py-1 rounded-lg glass-light hover:bg-primary-600/60 text-xs text-[#E8E0D4]/80 transition-smooth"
              onClick={() => { signOut(); closeAll() }}
            >
              {t('auth.logout')}
            </button>
          </div>
        )}
        <div className="flex items-center justify-between px-2">
          <span aria-live="polite" className={`px-3 py-1.5 rounded-lg font-medium text-xs transition-smooth ${plan==='pro' ? 'bg-gradient-to-r from-accent-500/30 to-accent-600/30 border border-accent-500/50 text-accent-100 shadow-lg' : 'glass-light text-[#E8E0D4]'}`}>
            {t(plan === 'pro' ? 'plan.pro' : 'plan.free')}
          </span>
        </div>
        <button
          className="w-full px-3 py-2 rounded-lg glass-light hover:bg-primary-600/60 border border-accent-700/20 text-[#E8E0D4] transition-smooth text-left"
          onClick={() => { onOpenSettings?.(); closeAll() }}
        >
          <span className="flex items-center gap-1.5">
            <Settings size={16} strokeWidth={1.5} />
            {t('ui.settings')}
          </span>
        </button>
        <button
          className="w-full px-3 py-2 rounded-lg glass-light hover:bg-primary-600/60 border border-accent-700/20 text-[#E8E0D4] transition-smooth text-left"
          onClick={() => { onOpenHelp?.(); closeAll() }}
        >
          <span className="flex items-center gap-1.5">
            <HelpCircle size={16} strokeWidth={1.5} />
            {t('ui.help')}
          </span>
        </button>
        <div className="flex items-center gap-2 glass-light px-3 py-2 rounded-lg border border-accent-700/20">
          <span className="text-[#E8E0D4]/80 text-xs">{t('lang.switch')}:</span>
          <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('ja') ? 'bg-primary-600 text-white shadow' : 'hover:bg-primary-600/60'}`} onClick={() => switchLang('ja')}>{t('lang.ja')}</button>
          <button className={`px-2 py-1 rounded-md transition-smooth ${i18n.language.startsWith('en') ? 'bg-primary-600 text-white shadow' : 'hover:bg-primary-600/60'}`} onClick={() => switchLang('en')}>{t('lang.en')}</button>
        </div>
      </div>
    </aside>
  )
}
