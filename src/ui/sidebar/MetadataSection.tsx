import { useStore } from '../../state/store'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { pdfjsLib } from '../../pdf/pdfLoader'
import { FileEdit, BookOpen, Trash2 } from 'lucide-react'

type Meta = { title: string; author: string; subject: string; keywords: string }
type MetaSetters = {
  setTitle: (v: string) => void
  setAuthor: (v: string) => void
  setSubject: (v: string) => void
  setKeywords: (v: string) => void
}

type Props = { meta: Meta } & MetaSetters

export function MetadataSection({ meta, setTitle, setAuthor, setSubject, setKeywords }: Props) {
  const { t, i18n } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const [metaLoading, setMetaLoading] = useState(false)

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <FileEdit size={20} strokeWidth={1.5} />
        {t('right.meta.title')}
      </h3>
      <div className="grid grid-cols-1 gap-3 text-sm">
        <label className="flex flex-col gap-1.5">
          <span className="text-[#E8E0D4]/80 font-medium">{t('right.meta.field.title')}</span>
          <input className="px-3 py-2 rounded-lg glass-light border border-accent-700/20 focus:border-primary-500 transition-smooth" value={meta.title} onChange={e=>setTitle(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[#E8E0D4]/80 font-medium">{t('right.meta.field.author')}</span>
          <input className="px-3 py-2 rounded-lg glass-light border border-accent-700/20 focus:border-primary-500 transition-smooth" value={meta.author} onChange={e=>setAuthor(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[#E8E0D4]/80 font-medium">{t('right.meta.field.subject')}</span>
          <input className="px-3 py-2 rounded-lg glass-light border border-accent-700/20 focus:border-primary-500 transition-smooth" value={meta.subject} onChange={e=>setSubject(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[#E8E0D4]/80 font-medium">{t('right.meta.field.keywords')}</span>
          <input className="px-3 py-2 rounded-lg glass-light border border-accent-700/20 focus:border-primary-500 transition-smooth" placeholder={t('right.meta.field.keywords_hint') as string} value={meta.keywords} onChange={e=>setKeywords(e.target.value)} />
        </label>
        <div className="flex items-center gap-2">
          <button
            className={`px-3 py-2 rounded-lg font-medium transition-smooth flex-1 ${metaLoading ? 'glass-light opacity-60 cursor-wait' : 'glass-light hover:bg-primary-500/60 hover:scale-105'}`}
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
                  let fallbackDoc: any = null
                  try {
                    fallbackDoc = await (pdfjsLib as any).getDocument({ data: fileRec.data, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true }).promise
                    const res = await (fallbackDoc as any).getMetadata(); info = res?.info || res
                  } catch {} finally {
                    try { fallbackDoc?.destroy?.() } catch {}
                  }
                }
                const t0 = info?.Title || ''
                const a0 = info?.Author || ''
                const s0 = info?.Subject || ''
                const k0 = info?.Keywords || ''
                setTitle(String(t0 || ''))
                setAuthor(String(a0 || ''))
                setSubject(String(s0 || ''))
                setKeywords(String(k0 || ''))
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
                {t('right.meta.loading')}
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1">
                <BookOpen size={16} strokeWidth={1.5} />
                {t('right.meta.load_from_doc')}
              </span>
            )}
          </button>
          <button className="px-3 py-2 rounded-lg glass-light hover:bg-primary-500/60 hover:scale-105 transition-smooth font-medium" onClick={()=>{ setTitle(''); setAuthor(''); setSubject(''); setKeywords('') }}>
            <Trash2 size={16} strokeWidth={1.5} />
          </button>
        </div>
        <div className="text-xs text-[#E8E0D4]/60 italic">{t('right.meta.note_apply_on_export')}</div>
      </div>
    </section>
  )
}
