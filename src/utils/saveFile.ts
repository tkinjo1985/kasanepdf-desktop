export async function prepareSaveHandle(suggestedName: string): Promise<any | null> {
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
      // Distinguish user cancel from unsupported/other errors
      const isAbort = e?.name === 'AbortError' || /abort/i.test(String(e?.message || ''))
      // In automation (E2E), bypass picker by falling back to anchor download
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
  if (handle) {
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
  // Revoke URL after a short delay to ensure download starts (headless/E2E browsers may miss it otherwise)
  setTimeout(() => { try { URL.revokeObjectURL(url) } catch {} }, 1000)
}

export function sanitizeBaseName(name: string): string {
  // Unicode NFC
  let base = (name || '').normalize('NFC')
  // Remove control chars
  base = base.replace(/[\x00-\x1F\x7F]/g, '')
  // Replace forbidden chars with '-'
  base = base.replace(/[<>:"/\\|?*]/g, '-')
  // Collapse consecutive '-'
  base = base.replace(/-+/g, '-')
  // Trim leading/trailing dots/spaces/hyphens to avoid hidden names and dangling hyphens
  base = base.replace(/^[\.\s-]+/g, '')
  base = base.replace(/[\.\s-]+$/g, '')
  // Reserved names (Windows): CON, PRN, AUX, NUL, COM1..9, LPT1..9
  const reserved = new Set(['CON','PRN','AUX','NUL', ...Array.from({length:9},(_,i)=>`COM${i+1}`), ...Array.from({length:9},(_,i)=>`LPT${i+1}`)])
  if (reserved.has(base.toUpperCase())) base = base + '-file'
  if (!base) base = 'document'
  // Length limit 120 (leave room for .pdf)
  const MAX = 120
  if (base.length > MAX - 4) base = base.slice(0, MAX - 4)
  return base
}

export function ensurePdfExt(name: string): string { return name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf` }

export async function saveBlob(blob: Blob, suggestedName: string, accept: Record<string, string[]>): Promise<void> {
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
      // fall through to blob download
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
