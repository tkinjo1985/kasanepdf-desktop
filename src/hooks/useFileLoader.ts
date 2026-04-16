import { useTranslation } from 'react-i18next'
import { useStore } from '../state/store'
import { loadPdf } from '../pdf/pdfLoader'
import { buildThumbCacheKey } from '../utils/thumbCacheKey'
import { useFileLoading } from '../state/fileLoading'
import { useToast } from '../state/toast'
import { usePasswordPrompt } from '../state/passwordPrompt'

function yieldToMain(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0))
}

export function useFileLoader() {
  const { t } = useTranslation('common')
  const addPages = useStore(s => s.addPages)
  const addFileRecord = useStore(s => s.addFileRecord)
  const allocateFileId = useStore(s => s.allocateFileId)
  const selectOnly = useStore(s => s.selectOnly)
  const toast = useToast()

  async function loadFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const fileArray = Array.from(files)
    const fl = useFileLoading.getState()
    fl.start(fileArray.length)

    for (let i = 0; i < fileArray.length; i++) {
      if (useFileLoading.getState().cancel) break

      const file = fileArray[i]
      fl.onFile(i, file.name)

      await yieldToMain()

      try {
        const buf = await file.arrayBuffer()
        let doc
        try {
          doc = await loadPdf(buf.slice(0))
        } catch (e: any) {
          if (e?.code === 'PDF_NEEDS_PASSWORD') {
            doc = await promptPasswordAndLoad(buf, file.name)
            if (!doc) continue // user cancelled
          } else {
            throw e
          }
        }
        const dataForPdfLib = new Uint8Array(buf)
        const fileId = allocateFileId()
        let hasPageLabels = false
        try {
          const labels = await (doc as any).getPageLabels?.()
          hasPageLabels = Array.isArray(labels) && labels.length === doc.numPages
        } catch {}
        const thumbCacheKey = await buildThumbCacheKey({ data: dataForPdfLib, fingerprint: (doc as any)?.fingerprint, fallbackId: fileId })
        addFileRecord({ id: fileId, name: file.name, data: dataForPdfLib, pageCount: doc.numPages, doc, hasPageLabels, thumbCacheKey })
        const newPages = Array.from({ length: doc.numPages }).map((_, j) => ({
          uid: `${fileId}:${j + 1}`,
          srcFileId: fileId,
          pageIndex: j + 1,
          rotate: 0 as 0 | 90 | 180 | 270,
        }))
        addPages(newPages)
        const hasSelection = useStore.getState().selection.length > 0
        if (!hasSelection && newPages.length > 0) selectOnly(newPages[0].uid)

        fl.onFile(i + 1, file.name)
      } catch (e: any) {
        console.error('PDF load error', e)
        toast.error(t('error.pdf_open_failed', { name: file.name }) as string)
      }
    }
    useFileLoading.getState().finish()
  }

  async function promptPasswordAndLoad(buf: ArrayBuffer, filename: string) {
    const prompt = usePasswordPrompt.getState().prompt
    let isRetry = false
    while (true) {
      const pw = await prompt(filename, isRetry)
      if (pw === null) return null
      try {
        return await loadPdf(buf.slice(0), pw)
      } catch (e: any) {
        if (e?.code === 'PDF_NEEDS_PASSWORD') {
          isRetry = true
          continue
        }
        throw e
      }
    }
  }

  return { loadFiles }
}
