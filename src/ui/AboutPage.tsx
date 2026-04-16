import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export function AboutPage() {
  const { t, i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const email = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'
  const handle = (import.meta.env.VITE_CONTACT_TW as string) || 'tkinjo1'

  const content = useMemo(() => {
    if (isJa) {
      return (
        <>
          <p className="text-xs text-[#E8E0D4]/60">最終更新日: 2026年4月16日</p>

          <h3 className="font-medium mt-4 mb-2">kasanepdf について</h3>
          <p>kasanepdfは、デスクトップで動作するPDF編集ツールです。すべての処理がユーザーのデバイス内で完結し、ファイルのアップロードは一切行いません。PDF.js（pdfjs-dist）によるPDFの表示・レンダリングと、pdf-libによるPDFの編集・生成を組み合わせて、高速かつ安全なPDF処理を実現しています。</p>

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
          <p>Windows 10 / 11 に対応しています。</p>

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
          <p className="text-xs text-[#E8E0D4]/60">Last updated: April 16, 2026</p>

          <h3 className="font-medium mt-4 mb-2">About kasanepdf</h3>
          <p>kasanepdf is a desktop PDF editing tool. All processing is done within your device, and no files are ever uploaded. It combines PDF.js (pdfjs-dist) for PDF rendering with pdf-lib for PDF editing and generation, delivering fast and secure PDF processing.</p>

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
          <p>Supports Windows 10 / 11.</p>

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
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
