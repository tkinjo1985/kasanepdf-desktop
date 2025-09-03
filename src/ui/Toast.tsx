import { useToast } from '../state/toast'

export function Toast() {
  const { message, type, hide } = useToast()
  if (!message) return null
  const color = type === 'error' ? 'bg-red-700 border-red-600' : 'bg-gray-800 border-gray-700'
  const role = type === 'error' ? 'alert' : 'status'
  return (
    <div className={`fixed bottom-4 left-4 z-50 ${color} border rounded p-3 shadow-lg text-sm flex items-center gap-3`} role={role as any} aria-live="polite">
      <div>{message}</div>
      <button className="px-2 py-1 rounded bg-black/20 hover:bg-black/30" onClick={hide}>×</button>
    </div>
  )
}

