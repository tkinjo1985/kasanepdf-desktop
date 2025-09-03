import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export async function initI18n(locale: 'ja' | 'en' = detectLocale()) {
  const resources = {
    en: { common: await (await fetch('/locales/en/common.json')).json() },
    ja: { common: await (await fetch('/locales/ja/common.json')).json() },
  }
  const maybeICU: any = await importOptional('i18next-icu')
  const chain = maybeICU ? i18n.use(maybeICU.default ?? maybeICU) : i18n
  await chain
    .use(initReactI18next)
    .init({
      lng: locale,
      fallbackLng: 'en',
      ns: ['common'],
      defaultNS: 'common',
      resources,
      interpolation: { escapeValue: false },
    })
}

export function detectLocale(): 'ja' | 'en' {
  const saved = localStorage.getItem('locale') as 'ja' | 'en' | null
  if (saved === 'ja' || saved === 'en') return saved
  return navigator.language.startsWith('ja') ? 'ja' : 'en'
}

async function importOptional(mod: string) {
  try {
    // @ts-ignore
    return await import(mod)
  } catch {
    return null
  }
}
