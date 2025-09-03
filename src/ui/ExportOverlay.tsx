import { useExport } from '../state/export'
import { useTranslation } from 'react-i18next'

export function ExportOverlay() {
  const { t } = useTranslation('common')
  const { exporting, total, done, message, requestCancel } = useExport()
  if (!exporting) return null
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t('overlay.export.title') as string}>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 w-[min(420px,92%)] text-slate-200 shadow-lg">
        <div className="text-sm mb-2">{message || (t('overlay.export.message') as string)}（{done}/{total}）</div>
        <div className="w-full h-2 bg-gray-700 rounded" role="progressbar" aria-label={t('overlay.export.title') as string} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className="h-2 bg-blue-600 rounded" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <div>{pct}%</div>
          <button className="px-3 py-1 rounded bg-gray-600 hover:bg-gray-500" onClick={requestCancel}>{t('overlay.cancel')}</button>
        </div>
      </div>
    </div>
  )
}
