import { useState } from 'react'
import { Sparkles, Palette, Shield, Lock, Droplet, KeyRound, Hash, Camera } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { prepareSaveHandle, saveBytes } from '../../utils/saveFile'
import { useExport } from '../../state/export'
import { useToast } from '../../state/toast'
import { useExportResult } from '../../state/exportResult'
import { buildMergedBytesBasic, sanitizeEmbedsBytes, stripJavaScriptBytes } from '../../pdf/pro'
import { FlattenDialog } from '../FlattenDialog'
import { WatermarkDialog } from '../WatermarkDialog'
import { ProtectDialog } from '../ProtectDialog'
import { PageNumberingDialog } from '../PageNumberingDialog'
import { ImageExportDialog } from '../ImageExportDialog'

type Meta = { title: string; author: string; subject: string; keywords: string }
type Props = {
  clean: boolean
  meta: Meta
  flatQuality: number
  flatLongEdge: number
  onPersistFlatSettings: (q: number, L: number) => void
}

function firstBaseName(files: any, pages: any) {
  const fid = pages[0]?.srcFileId
  const name = (fid && files[fid]?.name) || 'document.pdf'
  return name.replace(/\.pdf$/i, '')
}

function tsStamp(d: Date) {
  const p=(n:number,w=2)=>String(n).padStart(w,'0')
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function ProSection({ clean, meta, flatQuality, flatLongEdge, onPersistFlatSettings }: Props) {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const selection = useStore(s => s.selection)
  const exp = useExport()
  const toast = useToast()
  const showResult = useExportResult(s => s.show)
  const [flattenOpen, setFlattenOpen] = useState(false)
  const [watermarkOpen, setWatermarkOpen] = useState(false)
  const [protectOpen, setProtectOpen] = useState(false)
  const [pageNumberingOpen, setPageNumberingOpen] = useState(false)
  const [imageExportOpen, setImageExportOpen] = useState(false)

  return (
    <>
      <section className="card-modern p-4 rounded-xl animate-slide-up border-2 border-accent-600/30" style={{ animationDelay: '0.7s' }}>
        <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
          <Sparkles size={20} strokeWidth={1.5} />
          {t('pro.title_unlocked')}
        </h3>
        <div className="text-xs text-[#E8E0D4]/60 mb-3 italic">{t('pro.desc')}</div>
        <div className="grid grid-cols-1 gap-3 text-sm">
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={() => setFlattenOpen(true)}
          >
            <span className="flex items-center gap-2"><Palette size={16} strokeWidth={1.5} />{t('pro.feature.flatten')}</span>
          </button>
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={async () => {
              if (!pages.length) return
              try {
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
              } catch (e: any) { console.error(e); const isEnc = String(e?.message || '').toLowerCase().includes('encrypted'); toast.error(t(isEnc ? 'error.pdf_encrypted_unsupported_export' : 'error.export_failed') as string) } finally { exp.finish() }
            }}
          >
            <span className="flex items-center gap-2"><Shield size={16} strokeWidth={1.5} />{t('pro.feature.sanitize_embeds')}</span>
          </button>
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={async () => {
              if (!pages.length) return
              try {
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
              } catch (e: any) { console.error(e); const isEnc = String(e?.message || '').toLowerCase().includes('encrypted'); toast.error(t(isEnc ? 'error.pdf_encrypted_unsupported_export' : 'error.export_failed') as string) } finally { exp.finish() }
            }}
          >
            <span className="flex items-center gap-2"><Lock size={16} strokeWidth={1.5} />{t('pro.feature.strip_js')}</span>
          </button>
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={() => setWatermarkOpen(true)}
          >
            <span className="flex items-center gap-2"><Droplet size={16} strokeWidth={1.5} />{t('pro.feature.watermark')}</span>
          </button>
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={() => setProtectOpen(true)}
          >
            <span className="flex items-center gap-2"><KeyRound size={16} strokeWidth={1.5} />{t('pro.feature.password_protect')}</span>
          </button>
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={() => setPageNumberingOpen(true)}
          >
            <span className="flex items-center gap-2"><Hash size={16} strokeWidth={1.5} />{t('pro.feature.page_numbering')}</span>
          </button>
          <button
            className="px-3 py-2 rounded-lg glass-light hover:bg-accent-600/20 hover:scale-105 transition-smooth flex items-center justify-between font-medium shadow"
            onClick={() => setImageExportOpen(true)}
          >
            <span className="flex items-center gap-2"><Camera size={16} strokeWidth={1.5} />{t('pro.feature.image_export')}</span>
          </button>
        </div>
      </section>
      {createPortal(
        <FlattenDialog
          open={flattenOpen}
          onClose={()=>setFlattenOpen(false)}
          pages={pages as any}
          files={files as any}
          clean={clean}
          meta={meta}
          initialQuality={flatQuality}
          initialLongEdge={flatLongEdge}
          onPersistSettings={onPersistFlatSettings}
        />,
        document.body
      )}
      {createPortal(
        <WatermarkDialog
          open={watermarkOpen}
          onClose={()=>setWatermarkOpen(false)}
          pages={pages as any}
          files={files as any}
          clean={clean}
          meta={meta}
          selection={selection}
        />,
        document.body
      )}
      {createPortal(
        <ProtectDialog
          open={protectOpen}
          onClose={()=>setProtectOpen(false)}
          pages={pages as any}
          files={files as any}
          clean={clean}
          meta={meta}
        />,
        document.body
      )}
      {createPortal(
        <PageNumberingDialog
          open={pageNumberingOpen}
          onClose={()=>setPageNumberingOpen(false)}
          pages={pages as any}
          files={files as any}
          clean={clean}
          meta={meta}
          selection={selection}
        />,
        document.body
      )}
      {createPortal(
        <ImageExportDialog
          open={imageExportOpen}
          onClose={()=>setImageExportOpen(false)}
          pages={pages as any}
          files={files as any}
          selection={selection}
        />,
        document.body
      )}
    </>
  )
}
