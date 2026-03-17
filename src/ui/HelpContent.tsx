import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Plus, GripVertical, RotateCw, Trash2, Scissors,
  Link as LinkIcon, Save, FileEdit, Package,
  Palette, Shield, Lock, Droplet, KeyRound, Hash, Camera,
  Sparkles,
} from 'lucide-react'

const BASIC_FEATURES: readonly { key: string; icon: ReactNode; tKey: string; tDescKey: string }[] = [
  { key: 'load', icon: <Plus size={28} />, tKey: 'help.basic.load', tDescKey: 'help.basic.load_desc' },
  { key: 'reorder', icon: <GripVertical size={28} />, tKey: 'help.basic.reorder', tDescKey: 'help.basic.reorder_desc' },
  { key: 'rotate', icon: <RotateCw size={28} />, tKey: 'empty.feature.rotate', tDescKey: 'empty.feature.rotate_desc' },
  { key: 'delete', icon: <Trash2 size={28} />, tKey: 'empty.feature.delete', tDescKey: 'empty.feature.delete_desc' },
  { key: 'extract', icon: <Scissors size={28} />, tKey: 'empty.feature.extract', tDescKey: 'empty.feature.extract_desc' },
  { key: 'merge', icon: <LinkIcon size={28} />, tKey: 'empty.feature.merge', tDescKey: 'empty.feature.merge_desc' },
  { key: 'export', icon: <Save size={28} />, tKey: 'empty.feature.export', tDescKey: 'empty.feature.export_desc' },
  { key: 'compress', icon: <Package size={28} />, tKey: 'empty.feature.compress', tDescKey: 'empty.feature.compress_desc' },
  { key: 'metadata', icon: <FileEdit size={28} />, tKey: 'empty.feature.metadata', tDescKey: 'empty.feature.metadata_desc' },
]

const PRO_FEATURES: readonly { key: string; icon: ReactNode }[] = [
  { key: 'flatten', icon: <Palette size={24} /> },
  { key: 'sanitize_embeds', icon: <Shield size={24} /> },
  { key: 'strip_js', icon: <Lock size={24} /> },
  { key: 'watermark', icon: <Droplet size={24} /> },
  { key: 'password_protect', icon: <KeyRound size={24} /> },
  { key: 'page_numbering', icon: <Hash size={24} /> },
  { key: 'image_export', icon: <Camera size={24} /> },
]

export function HelpContent() {
  const { t } = useTranslation('common')
  const email = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'

  return (
    <div className="space-y-5">
      {/* Intro */}
      <p className="text-sm text-[#E8E0D4]/70 text-center">{t('help.intro')}</p>

      {/* Basic operations */}
      <section>
        <h3 className="text-sm font-semibold text-slate-100 mb-3">{t('help.section.basic')}</h3>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {BASIC_FEATURES.map(f => (
            <div
              key={f.key}
              className="glass-light rounded-xl p-3 text-center border border-transparent hover:border-primary-400/30 transition-smooth"
            >
              <span className="flex justify-center text-primary-300 mb-1.5">{f.icon}</span>
              <div className="font-semibold text-slate-100 text-sm">{t(f.tKey)}</div>
              <div className="text-[10px] text-[#E8E0D4]/50 leading-snug mt-0.5">{t(f.tDescKey)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Pro features */}
      <section>
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
          <Sparkles size={16} className="text-accent-400" />
          <span className="bg-gradient-to-r from-accent-400 via-accent-500 to-accent-400 bg-clip-text text-transparent">
            {t('help.section.pro')}
          </span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {PRO_FEATURES.map(f => (
            <div
              key={f.key}
              className="bg-[#1A1A2E]/40 border border-accent-700/20 rounded-xl p-3 text-center hover:border-accent-500/40 transition-smooth"
            >
              <span className="flex justify-center text-accent-400 mb-1.5">{f.icon}</span>
              <div className="font-semibold text-slate-100 text-sm">{t(`pro.feature.${f.key}`)}</div>
              <div className="text-[10px] text-[#E8E0D4]/50 leading-snug mt-0.5">{t(`pro.feature.${f.key}_desc`)}</div>
            </div>
          ))}
        </div>
        <div className="glass-light rounded-lg p-2.5 mt-2.5 text-center text-xs text-[#E8E0D4]/60 border border-accent-700/20">
          <Sparkles size={12} className="inline mr-1 text-accent-400" />
          {t('help.pro_cta')}
        </div>
      </section>

      {/* Footer info */}
      <div className="glass-light rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#E8E0D4]/50">
        <span>{t('ui.app_title')} {t('ui.version', { version: __APP_VERSION__ })}</span>
        <span>Chrome / Edge / Firefox / Safari</span>
        <a href={`mailto:${email}`} className="text-blue-400 hover:underline">
          {t('contact.email', { email })}
        </a>
      </div>
    </div>
  )
}
