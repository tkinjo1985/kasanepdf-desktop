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

export async function initI18n(locale?: Locale) {
  // Ensure URL has /{locale}/ prefix, and determine effective locale
  const effective: Locale = (locale || ensureLocalePrefix()) as Locale
  const resources = {
    en: { common: await (await fetch('/locales/en/common.json')).json() },
    ja: { common: await (await fetch('/locales/ja/common.json')).json() },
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
  // Reflect html attributes
  try {
    document.documentElement.lang = effective
    document.documentElement.dir = 'ltr'
  } catch {}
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

async function importOptional(mod: string) {
  try {
    // @ts-ignore
    return await import(mod)
  } catch {
    return null
  }
}
