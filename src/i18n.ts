import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export type Locale = 'ja' | 'en'

export function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem('locale') as Locale | null
    if (saved === 'ja' || saved === 'en') return saved
  } catch {}
  return navigator.language.startsWith('ja') ? 'ja' : 'en'
}

export function navigateToLocale(locale: Locale) {
  try { localStorage.setItem('locale', locale) } catch {}
  i18n.changeLanguage(locale)
}

export async function initI18n(locale?: Locale): Promise<void> {
  const effective: Locale = (locale || detectLocale()) as Locale
  const loadMessages = async (loc: Locale) => (await (await fetch(`/locales/${loc}/common.json`)).json())
  const resources: Record<string, any> = { [effective]: { common: await loadMessages(effective) } }
  if (effective !== 'en') {
    try { resources.en = { common: await loadMessages('en') } } catch {}
  }
  const maybeICU: any = await importOptional('i18next-icu')
  const chain = maybeICU ? i18n.use(maybeICU.default ?? maybeICU) : i18n
  await chain
    .use(initReactI18next)
    .init({
      lng: effective,
      fallbackLng: 'en',
      ns: ['common'],
      defaultNS: 'common',
      resources,
      interpolation: { escapeValue: false },
    })
  try {
    document.documentElement.lang = effective
    document.documentElement.dir = 'ltr'
    updateHeadMeta(effective)
  } catch {}

  i18n.on('languageChanged', async (lng) => {
    const loc = (lng === 'ja' || lng === 'en') ? (lng as Locale) : 'en'
    if (!i18n.hasResourceBundle(loc, 'common')) {
      try {
        const msgs = await (await fetch(`/locales/${loc}/common.json`)).json()
        i18n.addResourceBundle(loc, 'common', msgs, true, true)
      } catch {}
    }
    try {
      document.documentElement.lang = loc
      updateHeadMeta(loc)
    } catch {}
  })
}

const HEAD_META: Record<Locale, { title: string; description: string }> = {
  ja: {
    title: 'kasanepdf',
    description: 'kasanepdf - PDFエディタ',
  },
  en: {
    title: 'kasanepdf',
    description: 'kasanepdf - PDF editor',
  },
}

function updateHeadMeta(locale: Locale) {
  const meta = HEAD_META[locale]
  document.title = meta.title
  const descEl = document.querySelector('meta[name="description"]')
  if (descEl) descEl.setAttribute('content', meta.description)
}

async function importOptional(mod: string) {
  try {
    // @ts-ignore
    return await import(/* @vite-ignore */ mod)
  } catch {
    return null
  }
}
