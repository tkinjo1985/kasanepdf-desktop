import { useStore } from '../state/store'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseRanges } from '../utils/rangeParser'
import { prepareSaveHandle } from '../utils/saveFile'
import { useExport } from '../state/export'
import { useToast } from '../state/toast'
// Paywall handled globally via store/overlay
import { guard, openPaywall, tryUseTrial } from '../utils/paywall'
import { useEntitlements } from '../state/entitlements'
import { useTrial } from '../state/trial'
import { useUiLayout } from '../state/uiLayout'
import { buildMergedBytesBasic, sanitizeEmbedsBytes, stripJavaScriptBytes } from '../pdf/pro'
import { saveBytes } from '../utils/saveFile'
import { FlattenDialog } from './FlattenDialog'
import { sliderToJpegQ } from '../utils/quality'
import { useExportResult } from '../state/exportResult'

export function SidebarRight() {
  const { t, i18n } = useTranslation('common')
  const rotateSelected = useStore(s => s.rotateSelected)
  const deleteSelected = useStore(s => s.deleteSelected)
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const history = useStore(s => s.history)
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)
  const commitHistory = useStore(s => s.commitHistory)
  const clearAll = useStore(s => s.clearAll)
  const [ranges, setRanges] = useState('')
  const [clean, setClean] = useState(true)
  const [lwQuality, setLwQuality] = useState(75)
  const [lwLongEdge, setLwLongEdge] = useState(1600)
  const [lwMode, setLwMode] = useState<'hybrid'|'raster_all'>('hybrid')
  // Pro: Flatten settings (persisted between openings)
  const [flatQuality, setFlatQuality] = useState(90)
  const [flatLongEdge, setFlatLongEdge] = useState(2560)
  const [flattenOpen, setFlattenOpen] = useState(false)
  const toast = useToast()
  // Paywall overlay is managed globally. Use guard/openPaywall to trigger.
  // metadata edit state
  const [metaTitle, setMetaTitle] = useState('')
  const [metaAuthor, setMetaAuthor] = useState('')
  const [metaSubject, setMetaSubject] = useState('')
  const [metaKeywords, setMetaKeywords] = useState('')
  const [metaLoading, setMetaLoading] = useState(false)
  const exp = useExport()
  const showResult = useExportResult(s => s.show)
  const baseBytesAll = useMemo(() => {
    // 現在のページに含まれるファイルの合計サイズ（重複ファイルは一度だけ）
    const seen = new Set<string>()
    let sum = 0
    for (const p of pages) {
      const fid = p.srcFileId
      if (!seen.has(fid)) { seen.add(fid); const f = files[fid]; if (f) sum += f.data.byteLength }
    }
    return sum
  }, [pages, files])
  // 参考: 値から推測する関数（未使用）
  const inferPreset = (L:number,Q:number,mode:typeof lwMode) => {
    if (mode !== 'hybrid') return 'custom'
    if (L===4096 && Q===85) return 'quality'
    if (L===2048 && Q===70) return 'size'
    return 'custom'
  }

  // UIプリセット適用の単一路
  const applyPreset = (p: 'quality'|'size') => {
    if (p === 'quality') { setLwLongEdge(4096); setLwQuality(85); setLwMode('hybrid') }
    else if (p === 'size') { setLwLongEdge(2048); setLwQuality(70); setLwMode('hybrid') }
  }

  // 現在値からの推定プリセット（表示用・同期崩れ防止）
  const displayPreset = useMemo(() => inferPreset(lwLongEdge, lwQuality, lwMode), [lwLongEdge, lwQuality, lwMode])
  function firstBaseName(files: any, pages: any) {
    const fid = pages[0]?.srcFileId
    const name = (fid && files[fid]?.name) || 'document.pdf'
    return name.replace(/\.pdf$/i, '')
  }
  function tsStamp(d: Date) {
    const p=(n:number,w=2)=>String(n).padStart(w,'0')
    return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
  }
  const parsed = useMemo(() => {
    const hasInput = ranges.trim().length > 0
    return hasInput && pages.length ? parseRanges(ranges, pages.length) : null
  }, [ranges, pages.length])
  const canExport = !!(parsed && parsed.ok && parsed.pages.length > 0)
  const fileOrder = useMemo(() => {
    const firstIndex: Record<string, number> = {}
    const counts: Record<string, number> = {}
    pages.forEach((p, idx) => {
      if (!(p.srcFileId in firstIndex)) firstIndex[p.srcFileId] = idx
      counts[p.srcFileId] = (counts[p.srcFileId] || 0) + 1
    })
    const ids = Object.keys(firstIndex).sort((a,b) => firstIndex[a] - firstIndex[b])
    return ids.map(id => ({ id, name: files[id]?.name || id, count: counts[id] || 0 }))
  }, [pages, files])
  const hasLabelInconsistency = useMemo(() => {
    if (fileOrder.length < 2) return false
    const firstId = fileOrder[0]?.id
    return fileOrder.some(f => f.id !== firstId && (files as any)[f.id]?.hasPageLabels)
  }, [fileOrder, files])
  const canMerge = fileOrder.length >= 2 && pages.length > 0
  const ent = useEntitlements(s => s.entitlements)
  const unlocked = {
    flatten: ent.features.includes('flatten'),
    sanitize_embeds: ent.features.includes('sanitize_embeds'),
    strip_js: ent.features.includes('strip_js'),
  }
  const anyUnlocked = unlocked.flatten || unlocked.sanitize_embeds || unlocked.strip_js
  // Trial state
  const rightOpen = useUiLayout(s => s.rightOpen)
  const trialRemaining = useTrial(s => s.remaining)
  const refreshTrial = useTrial(s => s.refresh)
  useEffect(() => { refreshTrial() }, [])
  return (
    <>
    <aside className={`w-80 sm:w-96 shrink-0 overflow-y-auto border-l border-gray-700/50 glass p-4 fixed inset-y-0 right-0 z-40 transform transition-transform duration-300 ease-in-out ${rightOpen ? 'translate-x-0' : 'translate-x-full'} lg:static lg:translate-x-0 lg:z-auto pt-16 lg:pt-4`} role="complementary" aria-label="ツール">
      <div className="space-y-4">
        <section className="card-modern p-4 rounded-xl animate-slide-up">
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>📄</span>
            {t('right.pages.title')}
          </h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <button className="px-3 py-2 glass-light rounded-lg transition-smooth hover:scale-105 hover:bg-gray-600/60 font-medium" onClick={() => rotateSelected(-90)}>
              <span className="flex items-center justify-center gap-1">
                <span>↶</span> {t('right.rotate_left')}
              </span>
            </button>
            <button className="px-3 py-2 glass-light rounded-lg transition-smooth hover:scale-105 hover:bg-gray-600/60 font-medium" onClick={() => rotateSelected(90)}>
              <span className="flex items-center justify-center gap-1">
                <span>↷</span> {t('right.rotate_right')}
              </span>
            </button>
            <button className="px-3 py-2 glass-light rounded-lg col-span-2 transition-smooth hover:scale-105 hover:bg-red-600/30 font-medium" onClick={deleteSelected}>
              <span className="flex items-center justify-center gap-1">
                <span>🗑️</span> {t('right.delete')}
              </span>
            </button>
            <button
              className={`px-3 py-2 rounded-lg col-span-2 text-white font-medium transition-smooth ${pages.length ? 'bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 shadow-lg hover:scale-105' : 'bg-red-600/30 cursor-not-allowed'}`}
              disabled={!pages.length}
              onClick={() => {
                if (!pages.length) return
                const ok = window.confirm(i18n.language.startsWith('ja') ? '読み込んだPDFとページをすべてクリアします。よろしいですか？' : 'Clear all loaded PDFs and pages?')
                if (!ok) return
                clearAll()
              }}
            >
              {t('right.pages.clear_all')}
            </button>
          </div>
        </section>
        <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>⏳</span>
            {t('right.history.title')}
          </h3>
          <div className="text-xs text-slate-300 mb-2">{t('right.history.steps', { current: history.past.length, max: 50 })} {history.future.length>0?`(redo:${history.future.length})`:''}</div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <button className={`px-3 py-2 rounded-lg transition-smooth font-medium ${history.past.length? 'glass-light hover:scale-105 hover:bg-gray-600/60':'glass-light opacity-50 cursor-not-allowed'}`} disabled={!history.past.length} onClick={undo}>{t('ui.undo')}</button>
            <button className={`px-3 py-2 rounded-lg transition-smooth font-medium ${history.future.length? 'glass-light hover:scale-105 hover:bg-gray-600/60':'glass-light opacity-50 cursor-not-allowed'}`} disabled={!history.future.length} onClick={redo}>{t('ui.redo')}</button>
          </div>
          {history.last ? (
            <div className="mt-2 text-xs text-slate-400 italic">
              {t('history.last_action', { op: t(`history.op.${history.last.type}`) })}
            </div>
          ) : null}
        </section>
        <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>📝</span>
            {t('right.meta.title')}
          </h3>
          <div className="grid grid-cols-1 gap-3 text-sm">
            <label className="flex flex-col gap-1.5">
              <span className="text-slate-300 font-medium">{t('right.meta.field.title')}</span>
              <input className="px-3 py-2 rounded-lg glass-light border border-gray-600/50 focus:border-primary-500 transition-smooth" value={metaTitle} onChange={e=>setMetaTitle(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-slate-300 font-medium">{t('right.meta.field.author')}</span>
              <input className="px-3 py-2 rounded-lg glass-light border border-gray-600/50 focus:border-primary-500 transition-smooth" value={metaAuthor} onChange={e=>setMetaAuthor(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-slate-300 font-medium">{t('right.meta.field.subject')}</span>
              <input className="px-3 py-2 rounded-lg glass-light border border-gray-600/50 focus:border-primary-500 transition-smooth" value={metaSubject} onChange={e=>setMetaSubject(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-slate-300 font-medium">{t('right.meta.field.keywords')}</span>
              <input className="px-3 py-2 rounded-lg glass-light border border-gray-600/50 focus:border-primary-500 transition-smooth" placeholder={t('right.meta.field.keywords_hint') as string} value={metaKeywords} onChange={e=>setMetaKeywords(e.target.value)} />
            </label>
            <div className="flex items-center gap-2">
              <button
                className={`px-3 py-2 rounded-lg font-medium transition-smooth flex-1 ${metaLoading ? 'glass-light opacity-60 cursor-wait' : 'glass-light hover:bg-gray-600/60 hover:scale-105'}`}
                disabled={metaLoading}
                aria-busy={metaLoading}
                onClick={async ()=>{
                  const fid = pages[0]?.srcFileId
                  const fileRec: any = fid ? files[fid] : null
                  if (!fileRec) return
                  setMetaLoading(true)
                  try{
                    let info: any = null
                    if (fileRec.doc?.getMetadata) {
                      try { const res = await (fileRec.doc as any).getMetadata(); info = res?.info || res } catch {}
                    }
                    if (!info) {
                      // Fallback: use pdf.js fresh doc if not cached
                      let fallbackDoc: any = null
                      try {
                        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
                        fallbackDoc = await (pdfjs as any).getDocument({ data: fileRec.data, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true }).promise
                        const res = await (fallbackDoc as any).getMetadata(); info = res?.info || res
                      } catch {} finally {
                        try { fallbackDoc?.destroy?.() } catch {}
                      }
                    }
                    const t0 = info?.Title || ''
                    const a0 = info?.Author || ''
                    const s0 = info?.Subject || ''
                    const k0 = info?.Keywords || ''
                    setMetaTitle(String(t0 || ''))
                    setMetaAuthor(String(a0 || ''))
                    setMetaSubject(String(s0 || ''))
                    setMetaKeywords(String(k0 || ''))
                  }catch{
                    // noop
                  } finally {
                    setMetaLoading(false)
                  }
                }}
              >
                {metaLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-block h-3 w-3 rounded-full border-2 border-slate-300 border-t-transparent animate-spin" aria-hidden="true"></span>
                    {t('right.meta.loading', i18n.language.startsWith('ja') ? 'メタデータを読み取り中…' : 'Reading metadata…')}
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-1">
                    <span>📖</span>
                    {t('right.meta.load_from_doc')}
                  </span>
                )}
              </button>
              <button className="px-3 py-2 rounded-lg glass-light hover:bg-gray-600/60 hover:scale-105 transition-smooth font-medium" onClick={()=>{ setMetaTitle(''); setMetaAuthor(''); setMetaSubject(''); setMetaKeywords('') }}>
                <span>🗑️</span>
              </button>
            </div>
            <div className="text-xs text-slate-400 italic">{t('right.meta.note_apply_on_export')}</div>
          </div>
        </section>
        <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.3s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>🔗</span>
            {t('right.merge.title')}
          </h3>
          <div className="text-xs text-slate-300 mb-2 font-medium">{t('right.merge.loaded', { count: fileOrder.length })}</div>
          <ul className="max-h-24 overflow-auto text-xs text-slate-400 mb-3 list-disc pl-5 space-y-1">
            {fileOrder.map(f => (
              <li key={f.id}>{f.name}{t('right.merge.file_pages', { count: f.count })}</li>
            ))}
          </ul>
          <button disabled={!canMerge} className={`w-full px-3 py-2 rounded-lg font-medium transition-smooth ${canMerge ? 'btn-gradient text-white shadow-lg hover:scale-105' : 'glass-light opacity-50 cursor-not-allowed'}`} onClick={async () => {
            if (!canMerge) return
            const msg = hasLabelInconsistency
              ? (t('right.merge.confirm.inconsistent') as string)
              : (t('right.merge.confirm.default') as string)
            const ok = window.confirm(msg)
            if (!ok) return
            // 履歴に結合確定を1ステップで登録（スナップショット）
            try { commitHistory('merge') } catch {}
            const suggested = `${(fileOrder[0]?.name || 'merged').replace(/\.pdf$/i,'')}-merged-${tsStamp(new Date())}.pdf`
            try {
              const handle = await prepareSaveHandle(suggested)
              exp.start(pages.length, '結合して書き出し')
              const { exportAllPages } = await import('../pdf/exporter')
              const res = await exportAllPages(pages as any, files as any, {
                filename: suggested,
                handle,
                clean,
                meta: { title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords },
                onPage: (done, total) => exp.onPage(done, total),
                shouldCancel: () => useExport.getState().cancel,
              })
              exp.finish()
              showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: baseBytesAll, attempted: res.attempted, added: res.added })
            } catch (e: any) {
              if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
              console.error(e)
              if (String((e as any)?.message) !== 'CANCELLED') toast.error(t('error.export_failed') as string)
              exp.finish()
            }
          }}>{t('right.merge.run')}</button>
        </section>
        
        <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.4s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>💾</span>
            {t('right.export.title')}
          </h3>
          <label className="flex items-center gap-2 text-sm mb-3 cursor-pointer">
            <input type="checkbox" checked={clean} onChange={e => setClean(e.target.checked)} className="w-4 h-4 rounded" />
            <span className="font-medium">{t('right.export.clean')}</span>
          </label>
          <button className="w-full px-3 py-2 btn-gradient text-white rounded-lg font-medium shadow-lg hover:scale-105 transition-smooth" onClick={async () => {
            if (!pages.length) return
            const suggested = `${firstBaseName(files, pages)}-edited-${tsStamp(new Date())}.pdf`
            try {
              const handle = await prepareSaveHandle(suggested)
              exp.start(pages.length, t('right.export.all') as string)
              const { exportAllPages } = await import('../pdf/exporter')
              const res = await exportAllPages(pages as any, files as any, {
                filename: suggested,
                handle,
                clean,
                meta: { title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords },
                onPage: (done, total) => exp.onPage(done, total),
                shouldCancel: () => useExport.getState().cancel,
              })
              exp.finish()
              showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: baseBytesAll, attempted: res.attempted, added: res.added })
            } catch (e: any) {
              if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
              console.error(e)
              if (String(e?.message) !== 'CANCELLED') toast.error(t('error.export_failed') as string)
              exp.finish()
            }
          }}>{t('right.export.all')}</button>
        </section>
        <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.5s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>✂️</span>
            {t('right.extract.title')}
          </h3>
          <label className="block text-sm text-slate-300 mb-2 font-medium" htmlFor="extract-input">{t('right.extract.label')}</label>
          <input id="extract-input" value={ranges} onChange={e => setRanges(e.target.value)} className="w-full px-3 py-2 rounded-lg glass-light border border-gray-600/50 focus:border-primary-500 transition-smooth" placeholder={t('right.extract.placeholder', { pages: pages.length }) as string} aria-describedby="extract-help" />
          <div id="extract-help" className="mt-1 text-xs" aria-live="polite">
            {parsed == null ? null : parsed.ok ? (
              <span className="text-slate-300">{t('right.extract.target', { count: parsed.pages.length, norm: parsed.norm || '—' })}</span>
            ) : (
              <span className="text-red-300">{t('right.extract.error', { message: (parsed as any).message })}</span>
            )}
          </div>
          <button disabled={!canExport} className={`mt-3 w-full px-3 py-2 rounded-lg font-medium transition-smooth ${canExport ? 'btn-gradient text-white shadow-lg hover:scale-105' : 'glass-light opacity-50 cursor-not-allowed'}`} onClick={async () => {
            if (!parsed || !parsed.ok) return
            const suggested = `${firstBaseName(files, pages)}-p${parsed.norm}.pdf`
            try {
              const handle = await prepareSaveHandle(suggested)
              exp.start(parsed.pages.length, t('right.extract.run') as string)
              const { exportExtracted } = await import('../pdf/exporter')
              const res = await exportExtracted(pages as any, parsed.pages, files as any, {
                filename: suggested,
                handle,
                clean,
                meta: { title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords },
                onPage: (done, total) => exp.onPage(done, total),
                shouldCancel: () => useExport.getState().cancel,
              })
              exp.finish()
              // 抽出は対象ファイル合計サイズを再計算
              const seen = new Set<string>()
              let sum = 0
              for (const idx of (parsed.pages || [])) {
                const item = pages[idx - 1]
                if (!item) continue
                const fid = item.srcFileId
                if (!seen.has(fid)) { seen.add(fid); const f = files[fid]; if (f) sum += f.data.byteLength }
              }
              showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: sum, attempted: res.attempted, added: res.added })
            } catch (e: any) {
              if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
              console.error(e)
              if (String(e?.message) !== 'CANCELLED') alert(String((t('error.export_failed') as string)))
              exp.finish()
            }
          }}>{t('right.extract.run')}</button>
        </section>
        <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.6s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>🗜️</span>
            {t('right.lw.title')}
          </h3>
          <div className="flex flex-wrap gap-2 mb-3 text-xs">
            <button className="px-3 py-1.5 rounded-lg glass-light hover:bg-primary-600/30 hover:scale-105 transition-smooth font-medium" onClick={()=>{ applyPreset('quality') }}>{t('right.lw.preset.quality')}</button>
            <button className="px-3 py-1.5 rounded-lg glass-light hover:bg-primary-600/30 hover:scale-105 transition-smooth font-medium" onClick={()=>{ applyPreset('size') }}>{t('right.lw.preset.size')}</button>
          </div>
          <div className="text-xs text-slate-400 mb-2">{t('right.lw.current', { name: displayPreset === 'quality' ? t('right.lw.preset_name.quality') : displayPreset === 'size' ? t('right.lw.preset_name.size') : t('right.lw.preset_name.custom') })}</div>
          <div className="text-xs text-slate-300 mb-1">{t('right.lw.quality', { value: lwQuality, preset: displayPreset })}</div>
          <input type="range" min={10} max={100} value={lwQuality} onChange={e=>{ setLwQuality(parseInt(e.target.value)) }} className="w-full" aria-label="品質" />
          <div className="flex items-center gap-2 mt-2 text-sm">
            <label className="flex items-center gap-1"><input type="radio" checked={lwMode==='hybrid'} onChange={()=>setLwMode('hybrid')} /> {t('right.lw.mode.hybrid')}</label>
            <label className="flex items-center gap-1"><input type="radio" checked={lwMode==='raster_all'} onChange={()=>setLwMode('raster_all')} /> {t('right.lw.mode.raster_all')}</label>
          </div>
          <div className="mt-2 text-xs text-slate-300">
            <label htmlFor="lw-long-edge">{t('right.lw.long_edge')}</label>
            <input id="lw-long-edge" className="ml-2 w-24 bg-gray-600 rounded px-1" type="number" min={512} max={4096} value={lwLongEdge} onChange={e=>{ setLwLongEdge(parseInt(e.target.value||'0')||2048) }} />
          </div>
          <button className="mt-3 w-full px-3 py-2 btn-gradient text-white rounded-lg font-medium shadow-lg hover:scale-105 transition-smooth" onClick={async ()=>{
            if (!pages.length) return
            const suggested = `${firstBaseName(files, pages)}-compressed-${tsStamp(new Date())}.pdf`
            try{
              const ok = window.confirm(t('right.lw.warn_maybe_no_gain') as string)
              if (!ok) return
              const handle = await prepareSaveHandle(suggested)
              exp.start(pages.length, t('right.lw.run') as string)
              const q = sliderToJpegQ(lwQuality)
              const { exportLightweightHybrid } = await import('../pdf/exporter')
              const res = await exportLightweightHybrid(pages as any, files as any, {
                filename: suggested,
                handle,
                clean,
                longEdgePx: lwLongEdge,
                quality: q,
                mode: lwMode,
                meta: { title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords },
                onPage: (done,total)=>exp.onPage(done,total),
                shouldCancel: ()=>useExport.getState().cancel
              })
              exp.finish()
              showResult({ filename: res.filename, outBytes: res.outBytes, baseBytes: baseBytesAll, attempted: res.attempted, added: res.added })
            }catch(e: any){
              if (e?.code === 'USER_CANCELLED' || e?.message === 'USER_CANCELLED') return
              console.error(e)
              if (String((e as any)?.message) !== 'CANCELLED') toast.error(t('error.export_failed') as string)
              exp.finish()
            }
          }}>{t('right.lw.run')}</button>
        </section>
        <section className="card-modern p-4 rounded-xl animate-slide-up border-2 border-accent-600/30" style={{ animationDelay: '0.7s' }}>
          <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
            <span>✨</span>
            {t(anyUnlocked ? 'pro.title_unlocked' : 'pro.title_locked')}
          </h3>
          {/* Trial banner */}
          {!anyUnlocked && (
            <div className={`rounded-lg p-2 mb-3 text-xs font-medium flex items-center gap-2 ${trialRemaining > 0 ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30' : 'bg-gray-700/50 text-slate-400'}`}>
              <span>{trialRemaining > 0 ? '🎁' : '⏰'}</span>
              <span>{t(trialRemaining > 0 ? 'trial.remaining' : 'trial.used_today', { count: trialRemaining })}</span>
            </div>
          )}
          <div className="text-xs text-slate-400 mb-3 italic">{t('pro.desc')}</div>
          <div className="grid grid-cols-1 gap-3 text-sm">
            <button
              className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
              title={t('pro.locked_tooltip') as string}
              onClick={async ()=> guard('flatten', () => setFlattenOpen(true))}
            >
              <span className="flex items-center gap-2"><span>🎨</span>{t('pro.feature.flatten')}</span><span aria-hidden>{unlocked.flatten ? '✓' : '🔒'}</span>
            </button>
            <button
              className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
              title={t('pro.locked_tooltip') as string}
              onClick={async ()=> guard('sanitize_embeds', async () => {
                if (!pages.length) return
                try{
                  exp.start(1, t('pro.progress.sanitize') as string)
                  const merged = await buildMergedBytesBasic(pages as any, files as any)
                  const res = await sanitizeEmbedsBytes(merged)
                  const suggested = `${firstBaseName(files, pages)}-sanitized-${tsStamp(new Date())}.pdf`
                  await saveBytes(res.bytes, suggested, await prepareSaveHandle(suggested))
                  showResult({ filename: suggested, outBytes: res.bytes.byteLength, attempted: pages.length, added: pages.length, notes: [
                    `${t('pro.summary.removed_annots')}: ${res.summary.removedAnnots}`,
                    `${t('pro.summary.removed_page_af')}: ${res.summary.removedAF}`,
                    `${t('pro.summary.removed_catalog_af')}: ${res.summary.removedCatalogAF}`,
                    `${t('pro.summary.removed_portfolio')}: ${res.summary.removedPortfolio}`,
                    `${t('pro.summary.removed_names_embedded')}: ${res.summary.removedNamesEmbedded}`,
                  ] })
                }catch(e){ console.error(e); toast.error(t('error.export_failed') as string) } finally { exp.finish() }
              })}
            >
              <span className="flex items-center gap-2"><span>🛡️</span>{t('pro.feature.sanitize_embeds')}</span><span aria-hidden>{unlocked.sanitize_embeds ? '✓' : '🔒'}</span>
            </button>
            <button
              className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
              title={t('pro.locked_tooltip') as string}
              onClick={async ()=> guard('strip_js', async () => {
                if (!pages.length) return
                try{
                  exp.start(1, t('pro.progress.strip_js') as string)
                  const merged = await buildMergedBytesBasic(pages as any, files as any)
                  const res = await stripJavaScriptBytes(merged)
                  const suggested = `${firstBaseName(files, pages)}-nojs-${tsStamp(new Date())}.pdf`
                  await saveBytes(res.bytes, suggested, await prepareSaveHandle(suggested))
                  showResult({ filename: suggested, outBytes: res.bytes.byteLength, attempted: pages.length, added: pages.length, notes: [
                    `${t('pro.summary.removed_open_action')}: ${res.summary.removedOpenAction}`,
                    `${t('pro.summary.removed_catalog_aa')}: ${res.summary.removedCatalogAA}`,
                    `${t('pro.summary.removed_names_js')}: ${res.summary.removedNamesJS}`,
                    `${t('pro.summary.removed_page_aa')}: ${res.summary.removedPageAA}`,
                    `${t('pro.summary.removed_annot_actions')}: ${res.summary.removedAnnotActions}`,
                    `${t('pro.summary.removed_acro_aa')}: ${res.summary.removedAcroAA}`,
                    `${t('pro.summary.removed_field_actions')}: ${res.summary.removedFieldActions}`,
                    `${t('pro.summary.cleaned_outlines')}: ${res.summary.cleanedOutlines}`,
                  ] })
                }catch(e){ console.error(e); toast.error(t('error.export_failed') as string) } finally { exp.finish() }
              })}
            >
              <span className="flex items-center gap-2"><span>🔒</span>{t('pro.feature.strip_js')}</span><span aria-hidden>{unlocked.strip_js ? '✓' : '🔒'}</span>
            </button>
            {/* batch processing removed */}
          </div>
        </section>
      </div>
    </aside>
    <FlattenDialog
      open={flattenOpen}
      onClose={()=>setFlattenOpen(false)}
      pages={pages as any}
      files={files as any}
      clean={clean}
      meta={{ title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords }}
      initialQuality={flatQuality}
      initialLongEdge={flatLongEdge}
      onPersistSettings={(q,L)=>{ setFlatQuality(q); setFlatLongEdge(L) }}
    />
    </>
  )
}
