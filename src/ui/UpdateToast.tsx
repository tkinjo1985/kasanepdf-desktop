import { useSwUpdate } from '../state/swUpdate'
import { useTranslation } from 'react-i18next'

export function UpdateToast() {
  const { t } = useTranslation('common')
  const { updateAvailable, applyNow, dismiss } = useSwUpdate()
  if (!updateAvailable) return null
  return (
    <div className="fixed bottom-4 right-4 z-50 bg-gray-800 border border-gray-700 rounded p-3 shadow-lg text-sm flex items-center gap-3">
      <div>{t('update.available')}</div>
      <button className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700" onClick={applyNow}>{t('update.now')}</button>
      <button className="px-2 py-1 rounded bg-gray-600 hover:bg-gray-500" onClick={dismiss}>{t('update.later')}</button>
    </div>
  )
}

