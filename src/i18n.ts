import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export type Locale = 'ja' | 'en'

// --- Locale routing helpers ---
function parseLocaleFromPath(pathname: string): Locale | null {
  const m = pathname.match(/^\/(ja|en)(?:\b|\/)/)
  if (m) return m[1] as Locale
  return null
}

function normalizedPathWithLocale(locale: Locale, pathname: string): string {
  // If already has /{locale}/ or exactly /{locale}, normalize to trailing slash and return
  const current = parseLocaleFromPath(pathname)
  if (current === locale) {
    return pathname.replace(/^\/(ja|en)$/, `/${locale}/`)
  }
  // strip existing leading locale if any, then prefix
  let rest = pathname.replace(/^\/(ja|en)(?:\/)?/, '/')
  if (rest === '/') return `/${locale}/`
  return `/${locale}${rest}`
}

export function ensureLocalePrefix(): Locale {
  const url = new URL(window.location.href)
  let locale = parseLocaleFromPath(url.pathname)
  if (!locale) {
    // decide locale (saved > navigator > default 'ja') then replace state
    locale = detectLocale()
    const newPath = normalizedPathWithLocale(locale, url.pathname)
    const newUrl = `${newPath}${url.search}${url.hash}`
    window.history.replaceState({}, '', newUrl)
  } else {
    // normalize '/ja' to '/ja/'
    const fixed = url.pathname.replace(/^\/(ja|en)$/, `/${locale}/`)
    if (fixed !== url.pathname) {
      const newUrl = `${fixed}${url.search}${url.hash}`
      window.history.replaceState({}, '', newUrl)
    }
  }
  return locale
}

export function navigateToLocale(locale: Locale) {
  const url = new URL(window.location.href)
  const next = normalizedPathWithLocale(locale, url.pathname)
  const newUrl = `${next}${url.search}${url.hash}`
  // Persist user choice for non-prefixed hits later
  try { localStorage.setItem('locale', locale) } catch {}
  window.history.pushState({}, '', newUrl)
}

export async function initI18n(locale?: Locale): Promise<string> {
  // Ensure URL has /{locale}/ prefix, and determine effective locale
  const effective: Locale = (locale || ensureLocalePrefix()) as Locale
  // 動的ロード: 必要なロケールのみ読み込み（フォールバック用にenは同時に用意）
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
  // Reflect html attributes & meta
  try {
    document.documentElement.lang = effective
    document.documentElement.dir = 'ltr'
    updateHeadMeta(effective)
  } catch {}

  // 言語切替時に動的ロード（未ロード時のみ）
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

  // URLのpopstateに追従してロケール反映
  window.addEventListener('popstate', () => {
    const current = parseLocaleFromPath(window.location.pathname)
    const target = (current || detectLocale()) as Locale
    if (i18n.language !== target) i18n.changeLanguage(target)
  })

  return `/${effective}`
}

export function detectLocale(): Locale {
  // 1) URL prefix
  const fromPath = parseLocaleFromPath(window.location.pathname)
  if (fromPath) return fromPath
  // 2) saved
  const saved = localStorage.getItem('locale') as Locale | null
  if (saved === 'ja' || saved === 'en') return saved
  // 3) navigator
  return navigator.language.startsWith('ja') ? 'ja' : 'en'
}

const HEAD_META: Record<Locale, { title: string; description: string }> = {
  ja: {
    title: 'kasanepdf - 無料ブラウザPDFエディタ（アップロード不要）',
    description: '結合・回転・抽出・軽量化。すべてブラウザ内で完結、ファイルのアップロードなし。無料で使えるPDF編集ツール。',
  },
  en: {
    title: 'kasanepdf - Free Browser PDF Editor (No Uploads)',
    description: 'Merge, rotate, extract, compress. 100% in-browser, no file uploads. Free PDF editing tool.',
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
