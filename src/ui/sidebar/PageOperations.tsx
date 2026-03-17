import { useStore } from '../../state/store'
import { useTranslation } from 'react-i18next'
import { useConfirm } from '../../state/confirm'
import { FileText, RotateCcw, RotateCw, Trash2 } from 'lucide-react'

export function PageOperations() {
  const { t } = useTranslation('common')
  const rotateSelected = useStore(s => s.rotateSelected)
  const deleteSelected = useStore(s => s.deleteSelected)
  const pages = useStore(s => s.pages)
  const clearAll = useStore(s => s.clearAll)

  return (
    <section className="card-modern p-4 rounded-xl animate-slide-up">
      <h3 className="font-bold mb-3 text-lg flex items-center gap-2 text-slate-100">
        <FileText size={20} strokeWidth={1.5} />
        {t('right.pages.title')}
      </h3>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <button className="px-3 py-2 glass-light rounded-lg transition-smooth hover:scale-105 hover:bg-primary-500/60 font-medium" onClick={() => rotateSelected(-90)}>
          <span className="flex items-center justify-center gap-1">
            <RotateCcw size={16} strokeWidth={1.5} /> {t('right.rotate_left')}
          </span>
        </button>
        <button className="px-3 py-2 glass-light rounded-lg transition-smooth hover:scale-105 hover:bg-primary-500/60 font-medium" onClick={() => rotateSelected(90)}>
          <span className="flex items-center justify-center gap-1">
            <RotateCw size={16} strokeWidth={1.5} /> {t('right.rotate_right')}
          </span>
        </button>
        <button className="px-3 py-2 glass-light rounded-lg col-span-2 transition-smooth hover:scale-105 hover:bg-red-600/30 font-medium" onClick={deleteSelected}>
          <span className="flex items-center justify-center gap-1">
            <Trash2 size={16} strokeWidth={1.5} /> {t('right.delete')}
          </span>
        </button>
        <button
          className={`px-3 py-2 rounded-lg col-span-2 text-white font-medium transition-smooth ${pages.length ? 'bg-gradient-to-r from-red-700 to-red-800 hover:from-red-700 hover:to-red-800 shadow-lg hover:scale-105' : 'bg-red-600/30 cursor-not-allowed'}`}
          disabled={!pages.length}
          onClick={async () => {
            if (!pages.length) return
            const ok = await useConfirm.getState().confirm(t('right.pages.clear_all_confirm') as string)
            if (!ok) return
            clearAll()
          }}
        >
          {t('right.pages.clear_all')}
        </button>
      </div>
    </section>
  )
}
