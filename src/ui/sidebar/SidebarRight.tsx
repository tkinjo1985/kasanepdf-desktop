import { useMemo, useState } from 'react'
import { useStore } from '../../state/store'
import { useUiLayout } from '../../state/uiLayout'
import { useTranslation } from 'react-i18next'
import { PageOperations } from './PageOperations'
import { HistorySection } from './HistorySection'
import { MetadataSection } from './MetadataSection'
import { MergeSection } from './MergeSection'
import { ExportSection } from './ExportSection'
import { ExtractSection } from './ExtractSection'
import { LightweightSection } from './LightweightSection'
import { ProSection } from './ProSection'

export function SidebarRight() {
  const { t } = useTranslation('common')
  const pages = useStore(s => s.pages)
  const files = useStore(s => s.files)
  const rightOpen = useUiLayout(s => s.rightOpen)

  const [clean, setClean] = useState(true)
  const [metaTitle, setMetaTitle] = useState('')
  const [metaAuthor, setMetaAuthor] = useState('')
  const [metaSubject, setMetaSubject] = useState('')
  const [metaKeywords, setMetaKeywords] = useState('')
  const [flatQuality, setFlatQuality] = useState(90)
  const [flatLongEdge, setFlatLongEdge] = useState(2560)

  const meta = useMemo(() => ({
    title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords
  }), [metaTitle, metaAuthor, metaSubject, metaKeywords])

  const baseBytesAll = useMemo(() => {
    const seen = new Set<string>()
    let sum = 0
    for (const p of pages) {
      const fid = p.srcFileId
      if (!seen.has(fid)) { seen.add(fid); const f = files[fid]; if (f) sum += f.data.byteLength }
    }
    return sum
  }, [pages, files])

  return (
    <>
    <aside className={`w-80 sm:w-96 shrink-0 overflow-y-auto border-l border-gray-700/50 glass p-4 fixed inset-y-0 right-0 z-40 transform transition-transform duration-300 ease-in-out ${rightOpen ? 'translate-x-0' : 'translate-x-full'} lg:static lg:translate-x-0 lg:z-auto pt-16 lg:pt-4`} role="complementary" aria-label={t('sidebar.tools')}>
      <div className="space-y-4">
        <HistorySection />
        <PageOperations />
        <MetadataSection
          meta={meta}
          setTitle={setMetaTitle}
          setAuthor={setMetaAuthor}
          setSubject={setMetaSubject}
          setKeywords={setMetaKeywords}
        />
        <MergeSection clean={clean} meta={meta} baseBytesAll={baseBytesAll} />
        <ExportSection clean={clean} setClean={setClean} meta={meta} baseBytesAll={baseBytesAll} />
        <ExtractSection clean={clean} meta={meta} />
        <LightweightSection clean={clean} meta={meta} baseBytesAll={baseBytesAll} />
        <ProSection
          clean={clean}
          meta={meta}
          flatQuality={flatQuality}
          flatLongEdge={flatLongEdge}
          onPersistFlatSettings={(q, L) => { setFlatQuality(q); setFlatLongEdge(L) }}
        />
      </div>
    </aside>
    </>
  )
}
