import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { Clock } from 'lucide-react'

export function HistorySection() {
  const { t } = useTranslation('common')
  const history = useStore(s => s.history)
  const undo = useStore(s => s.undo)
  const redo = useStore(s => s.redo)

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up" style={{ animationDelay: '0.1s' }}>
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <Clock size={20} strokeWidth={1.5} />
        {t('right.history.title')}
      </h3>
      <div className="text-xs text-[#E8E0D4]/80 mb-2">{t('right.history.steps', { current: history.past.length, max: 50 })} {history.future.length>0?`(redo:${history.future.length})`:''}</div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <button className={`px-3 py-2 rounded-lg transition-smooth font-medium ${history.past.length? 'glass-light hover:scale-105 hover:bg-primary-500/60':'glass-light opacity-50 cursor-not-allowed'}`} disabled={!history.past.length} onClick={undo}>{t('ui.undo')}</button>
        <button className={`px-3 py-2 rounded-lg transition-smooth font-medium ${history.future.length? 'glass-light hover:scale-105 hover:bg-primary-500/60':'glass-light opacity-50 cursor-not-allowed'}`} disabled={!history.future.length} onClick={redo}>{t('ui.redo')}</button>
      </div>
      {history.last ? (
        <div className="mt-2 text-xs text-[#E8E0D4]/60 italic">
          {t('history.last_action', { op: t(`history.op.${history.last.type}`) })}
        </div>
      ) : null}
    </section>
  )
}
