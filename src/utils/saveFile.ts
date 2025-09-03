export async function prepareSaveHandle(suggestedName: string): Promise<any | null> {
  const name = ensurePdfExt(sanitizeBaseName(suggestedName))
  if ('showSaveFilePicker' in window) {
    try {
      // @ts-ignore
      const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }] })
      return handle
    } catch (e: any) {
      // Distinguish user cancel from unsupported/other errors
      const isAbort = e?.name === 'AbortError' || /abort/i.test(String(e?.message || ''))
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
      await writable.write(new Blob([data], { type: 'application/pdf' }))
      await writable.close()
      return
    } catch {
      // fall through to blob
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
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
  // Keep only a safe ASCII-ish set by mapping others to '-'
  base = base.split('').map(ch => /[A-Za-z0-9 _\-.]/.test(ch) ? ch : '-').join('')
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
