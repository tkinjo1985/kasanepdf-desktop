import { isTauri, saveViaTauri } from './tauriFs'

export async function prepareSaveHandle(suggestedName: string): Promise<any | null> {
  if (isTauri()) {
    // Tauri環境ではprompt→書き込みを1ステップで行うため、ここではsuggestedNameを一時的に保持する
    return { __tauriSuggested: ensurePdfExt(sanitizeBaseName(suggestedName)) }
  }
  const name = ensurePdfExt(sanitizeBaseName(suggestedName))
  const isAutomation = () => {
    try { return (navigator as any).webdriver || /HeadlessChrome/i.test(navigator.userAgent) } catch { return false }
  }
  if ('showSaveFilePicker' in window) {
    try {
      // @ts-ignore
      const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }] })
      return handle
    } catch (e: any) {
      const isAbort = e?.name === 'AbortError' || /abort/i.test(String(e?.message || ''))
      if (isAbort && isAutomation()) return null
      if (isAbort) {
        const err: any = new Error('USER_CANCELLED')
        err.code = 'USER_CANCELLED'
        throw err
      }
      return null
    }
  }
  return null
}

export async function saveBytes(data: Uint8Array, suggestedName: string, handle?: any) {
  const name = ensurePdfExt(sanitizeBaseName(suggestedName))
  if (isTauri()) {
    await saveViaTauri(data, name, [{ name: 'PDF', extensions: ['pdf'] }])
    return
  }
  if (handle && !handle.__tauriSuggested) {
    try {
      const writable = await handle.createWritable()
      const ab = new Uint8Array(data).slice(0).buffer as ArrayBuffer
      await writable.write(new Blob([ab], { type: 'application/pdf' }))
      await writable.close()
      return
    } catch {
      // fall through to blob
    }
  }
  const ab2 = new Uint8Array(data).slice(0).buffer
  const url = URL.createObjectURL(new Blob([ab2 as ArrayBuffer], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => { try { URL.revokeObjectURL(url) } catch {} }, 1000)
}

export function sanitizeBaseName(name: string): string {
  let base = (name || '').normalize('NFC')
  base = base.replace(/[\x00-\x1F\x7F]/g, '')
  base = base.replace(/[<>:"/\\|?*]/g, '-')
  base = base.replace(/-+/g, '-')
  base = base.replace(/^[\.\s-]+/g, '')
  base = base.replace(/[\.\s-]+$/g, '')
  const reserved = new Set(['CON','PRN','AUX','NUL', ...Array.from({length:9},(_,i)=>`COM${i+1}`), ...Array.from({length:9},(_,i)=>`LPT${i+1}`)])
  if (reserved.has(base.toUpperCase())) base = base + '-file'
  if (!base) base = 'document'
  const MAX = 120
  if (base.length > MAX - 4) base = base.slice(0, MAX - 4)
  return base
}

export function ensurePdfExt(name: string): string { return name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf` }

export async function saveBlob(blob: Blob, suggestedName: string, accept: Record<string, string[]>): Promise<void> {
  if (isTauri()) {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const filters = Object.entries(accept).map(([mime, exts]) => ({
      name: mime.split('/').pop() || 'file',
      extensions: exts.map(e => e.replace(/^\./, '')),
    }))
    await saveViaTauri(bytes, suggestedName, filters)
    return
  }
  const isAutomation = () => {
    try { return (navigator as any).webdriver || /HeadlessChrome/i.test(navigator.userAgent) } catch { return false }
  }
  if ('showSaveFilePicker' in window) {
    try {
      // @ts-ignore
      const handle = await window.showSaveFilePicker({
        suggestedName,
        types: [{ description: suggestedName, accept }],
      })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
      return
    } catch (e: any) {
      const isAbort = e?.name === 'AbortError' || /abort/i.test(String(e?.message || ''))
      if (isAbort && isAutomation()) { /* fall through */ }
      else if (isAbort) {
        const err: any = new Error('USER_CANCELLED')
        err.code = 'USER_CANCELLED'
        throw err
      }
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = suggestedName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => { try { URL.revokeObjectURL(url) } catch {} }, 1000)
}
