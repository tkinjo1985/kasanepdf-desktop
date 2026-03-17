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

  const [activeTab, setActiveTab] = useState<'edit' | 'output' | 'pro'>('edit')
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
    <aside className={`w-80 sm:w-96 shrink-0 flex flex-col border-l border-accent-700/20 bg-[#1E2A3A] fixed inset-y-0 right-0 z-40 transform transition-transform duration-300 ease-in-out ${rightOpen ? 'translate-x-0' : 'translate-x-full'} lg:static lg:translate-x-0 lg:z-auto pt-16 lg:pt-0`} role="complementary" aria-label={t('sidebar.tools')}>
      <div className="shrink-0 flex bg-[#1E2A3A] border-b border-accent-700/20 px-4 pt-4 pb-4">
        {(['edit', 'output', 'pro'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 pb-2 text-sm font-medium transition-colors ${
              activeTab === tab
                ? 'text-[#C9A96E] border-b-2 border-[#C9A96E] bg-transparent'
                : 'text-[#E8E0D4]/60 hover:text-[#E8E0D4] border-b-2 border-transparent'
            }`}
          >
            {t(`tab.${tab}`)}
          </button>
        ))}
      </div>
      <div className="overflow-y-auto flex-1 px-4 pb-4">
      <div className="space-y-4 mt-4">
        {activeTab === 'edit' && (
          <>
            <HistorySection />
            <PageOperations />
            <MetadataSection
              meta={meta}
              setTitle={setMetaTitle}
              setAuthor={setMetaAuthor}
              setSubject={setMetaSubject}
              setKeywords={setMetaKeywords}
            />
          </>
        )}
        {activeTab === 'output' && (
          <>
            <ExportSection clean={clean} setClean={setClean} meta={meta} baseBytesAll={baseBytesAll} />
            <ExtractSection clean={clean} meta={meta} />
            <MergeSection clean={clean} meta={meta} baseBytesAll={baseBytesAll} />
            <LightweightSection clean={clean} meta={meta} baseBytesAll={baseBytesAll} />
          </>
        )}
        {activeTab === 'pro' && (
          <ProSection
            clean={clean}
            meta={meta}
            flatQuality={flatQuality}
            flatLongEdge={flatLongEdge}
            onPersistFlatSettings={(q, L) => { setFlatQuality(q); setFlatLongEdge(L) }}
          />
        )}
      </div>
      </div>
    </aside>
    </>
  )
}
