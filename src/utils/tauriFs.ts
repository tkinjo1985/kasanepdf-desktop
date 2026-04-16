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
  const { invoke } = await import('@tauri-apps/api/core')
  const path = await save({ defaultPath: suggestedName, filters })
  if (!path) {
    const err: any = new Error('USER_CANCELLED')
    err.code = 'USER_CANCELLED'
    throw err
  }
  await invoke('save_bytes_to_path', { path, bytes: Array.from(bytes) })
}
