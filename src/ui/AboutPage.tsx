import { type ReactNode, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Camera, Droplet, Hash, KeyRound, Lock, Palette, Shield } from 'lucide-react'
import { Footer } from './Footer'

const PRO_FEATURES: readonly { key: string; icon: ReactNode }[] = [
  { key: 'flatten', icon: <Palette size={24} /> },
  { key: 'sanitize_embeds', icon: <Shield size={24} /> },
  { key: 'strip_js', icon: <Lock size={24} /> },
  { key: 'watermark', icon: <Droplet size={24} /> },
  { key: 'password_protect', icon: <KeyRound size={24} /> },
  { key: 'page_numbering', icon: <Hash size={24} /> },
  { key: 'image_export', icon: <Camera size={24} /> },
]

export function AboutPage() {
  const { t, i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const email = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'
  const handle = (import.meta.env.VITE_CONTACT_TW as string) || 'tkinjo1'

  const content = useMemo(() => {
    if (isJa) {
      return (
        <>
          <p className="text-xs text-[#E8E0D4]/60">最終更新日: 2026年3月17日</p>

          <h3 className="font-medium mt-4 mb-2">kasanepdf について</h3>
          <p>kasanepdfは、ブラウザ上で動作するPDF編集ツールです。すべての処理がユーザーのデバイス内で完結し、ファイルのアップロードは一切行いません。PDF.js（pdfjs-dist）によるPDFの表示・レンダリングと、pdf-libによるPDFの編集・生成を組み合わせて、高速かつ安全なPDF処理を実現しています。PWAとしてインストールすることで、オフラインでもご利用いただけます。</p>

          <h4 className="font-medium mt-6 mb-2">基本機能（無料）</h4>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li><strong>PDF結合:</strong> 複数のPDFファイルを1つに結合</li>
            <li><strong>ページ抽出:</strong> 指定したページ範囲を新しいPDFとして抽出</li>
            <li><strong>ページ削除:</strong> 不要なページを削除</li>
            <li><strong>ページ回転:</strong> ページを90度単位で回転</li>
            <li><strong>ページ並べ替え:</strong> ドラッグ&ドロップでページを自由に並べ替え</li>
            <li><strong>ファイル軽量化:</strong> 画質を調整してファイルサイズを削減</li>
            <li><strong>メタデータ編集:</strong> タイトル、作成者、件名などの編集・クリーン</li>
            <li><strong>元に戻す/やり直し:</strong> 50段階の操作履歴</li>
          </ul>

          <h4 className="font-medium mt-6 mb-3">Pro機能</h4>
        </>
      )
    } else {
      return (
        <>
          <p className="text-xs text-[#E8E0D4]/60">Last updated: March 17, 2026</p>

          <h3 className="font-medium mt-4 mb-2">About kasanepdf</h3>
          <p>kasanepdf is a PDF editing tool that runs entirely in your browser. All processing is done within your device, and no files are ever uploaded. It combines PDF.js (pdfjs-dist) for PDF rendering with pdf-lib for PDF editing and generation, delivering fast and secure PDF processing. Install it as a PWA for offline use.</p>

          <h4 className="font-medium mt-6 mb-2">Basic Features (Free)</h4>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li><strong>Merge PDFs:</strong> Combine multiple PDF files into one</li>
            <li><strong>Extract Pages:</strong> Extract specified page ranges as a new PDF</li>
            <li><strong>Delete Pages:</strong> Remove unwanted pages</li>
            <li><strong>Rotate Pages:</strong> Rotate pages in 90-degree increments</li>
            <li><strong>Reorder Pages:</strong> Freely rearrange pages with drag &amp; drop</li>
            <li><strong>Compress:</strong> Reduce file size with adjustable quality</li>
            <li><strong>Metadata Editing:</strong> Edit and clean title, author, subject, and more</li>
            <li><strong>Undo/Redo:</strong> 50-step operation history</li>
          </ul>

          <h4 className="font-medium mt-6 mb-3">Pro Features</h4>
        </>
      )
    }
  }, [isJa])

  const proSection = (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
      {PRO_FEATURES.map(f => (
        <div
          key={f.key}
          className="bg-[#1A1A2E]/40 border border-accent-700/20 rounded-xl p-4 text-center"
        >
          <span className="block mb-2 flex justify-center">{f.icon}</span>
          <div className="font-semibold text-slate-100 text-sm mb-1">{t(`pro.feature.${f.key}`)}</div>
          <div className="text-xs text-[#E8E0D4]/60 leading-relaxed">{t(`pro.feature.${f.key}_desc`)}</div>
        </div>
      ))}
    </div>
  )

  const bottomContent = useMemo(() => {
    if (isJa) {
      return (
        <>
          <h4 className="font-medium mt-6 mb-2">料金・トライアル</h4>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li><strong>Pro機能:</strong> ¥1,980（税込）の買い切り。一度購入すれば、すべてのPro機能を無制限にご利用いただけます。</li>
            <li><strong>無料トライアル:</strong> Googleアカウントでログインすると、各Pro機能を1日1回無料でお試しいただけます。</li>
            <li><strong>決済:</strong> Stripeの安全な決済システムを利用しています。</li>
          </ul>

          <h4 className="font-medium mt-6 mb-2">技術情報・ライセンス</h4>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li><strong>pdfjs-dist (PDF.js):</strong> Mozilla Foundation — Apache License 2.0</li>
            <li><strong>pdf-lib:</strong> MIT License</li>
            <li><strong>React / TypeScript / Tailwind CSS</strong></li>
          </ul>
          <pre className="text-xs whitespace-pre-wrap bg-[#1A1A2E]/60 p-3 rounded border border-accent-700/20 mt-2">
{`PDF.js
Copyright 2012 Mozilla Foundation
Licensed under the Apache License, Version 2.0`}
          </pre>

          <h4 className="font-medium mt-6 mb-2">対応環境</h4>
          <p>最新版のChrome、Edge、Firefox、Safariに対応しています。</p>

          <h4 className="font-medium mt-6 mb-2">開発者・お問い合わせ</h4>
          <p>このアプリは個人開発者によって作成されています。</p>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li>
              メール: <a className="text-blue-400 hover:underline" href={`mailto:${email}`}>{email}</a>
            </li>
            <li>
              Twitter: <a className="text-blue-400 hover:underline" href={`https://twitter.com/${handle}`} target="_blank" rel="noreferrer noopener">@{handle}</a>
            </li>
          </ul>
        </>
      )
    } else {
      return (
        <>
          <h4 className="font-medium mt-6 mb-2">Pricing & Trial</h4>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li><strong>Pro Features:</strong> One-time purchase of ¥1,980 (tax included). Once purchased, you get unlimited access to all Pro features.</li>
            <li><strong>Free Trial:</strong> Sign in with your Google account to try each Pro feature once per day for free.</li>
            <li><strong>Payment:</strong> Powered by Stripe's secure payment system.</li>
          </ul>

          <h4 className="font-medium mt-6 mb-2">Technology & Licenses</h4>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li><strong>pdfjs-dist (PDF.js):</strong> Mozilla Foundation — Apache License 2.0</li>
            <li><strong>pdf-lib:</strong> MIT License</li>
            <li><strong>React / TypeScript / Tailwind CSS</strong></li>
          </ul>
          <pre className="text-xs whitespace-pre-wrap bg-[#1A1A2E]/60 p-3 rounded border border-accent-700/20 mt-2">
{`PDF.js
Copyright 2012 Mozilla Foundation
Licensed under the Apache License, Version 2.0`}
          </pre>

          <h4 className="font-medium mt-6 mb-2">Supported Environments</h4>
          <p>Supports the latest versions of Chrome, Edge, Firefox, and Safari.</p>

          <h4 className="font-medium mt-6 mb-2">Developer & Contact</h4>
          <p>This app is created by an individual developer.</p>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            <li>
              Email: <a className="text-blue-400 hover:underline" href={`mailto:${email}`}>{email}</a>
            </li>
            <li>
              Twitter: <a className="text-blue-400 hover:underline" href={`https://twitter.com/${handle}`} target="_blank" rel="noreferrer noopener">@{handle}</a>
            </li>
          </ul>
        </>
      )
    }
  }, [isJa, email, handle])

  return (
    <div className="min-h-screen bg-[#1A1A2E] text-[#E8E0D4] flex flex-col">
      <div className="flex-1 p-4 overflow-auto pb-14">
        <div className="max-w-4xl mx-auto">
          <Link to="/" className="text-blue-400 hover:underline mb-4 inline-block">&larr; {isJa ? '戻る' : 'Back'}</Link>
          <div className="bg-primary-700 border border-accent-700/20 rounded-lg p-6">
            <h1 className="text-xl font-semibold mb-4">{isJa ? 'このアプリについて' : 'About'}</h1>
            <div className="prose prose-invert max-w-none">
              {content}
              {proSection}
              {bottomContent}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  )
}
