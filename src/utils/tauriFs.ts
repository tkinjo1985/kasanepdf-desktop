export function isTauri(): boolean {
  if (typeof window === 'undefined') return false
  return !!(window as any).__TAURI_INTERNALS__ || !!(window as any).__TAURI__
}

export async function saveViaTauri(
  bytes: Uint8Array,
  suggestedName: string,
  filters: { name: string; extensions: string[] }[],
): Promise<void> {
  const { save } = await import('@tauri-apps/plugin-dialog')
  const { writeFile } = await import('@tauri-apps/plugin-fs')
  const path = await save({ defaultPath: suggestedName, filters })
  if (!path) {
    const err: any = new Error('USER_CANCELLED')
    err.code = 'USER_CANCELLED'
    throw err
  }
  await writeFile(path, bytes)
}
