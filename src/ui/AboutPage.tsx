import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Footer } from './Footer'

export function AboutPage() {
  const { i18n } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')

  const content = useMemo(() => {
    if (isJa) {
      return (
        <>
          <p className="text-xs text-slate-400">最終更新日: 2025年9月8日</p>
          <h3 className="font-medium mt-4 mb-2">kasanepdf について</h3>
          <p>kasanepdfは、ブラウザ上で動作するPDF編集ツールです。すべての処理がユーザーのデバイス内で完結し、ファイルのアップロードは一切行いません。</p>

          <h4 className="font-medium mt-4 mb-2">主な機能</h4>
          <ul className="list-disc pl-5 mt-1">
            <li><strong>ページ操作:</strong> 回転、並べ替え、削除</li>
            <li><strong>結合:</strong> 複数のPDFファイルを1つに結合</li>
            <li><strong>抽出:</strong> 指定したページ範囲を新しいPDFとして抽出</li>
            <li><strong>メタデータ編集:</strong> タイトル、作成者、件名などの編集とクリーン</li>
            <li><strong>軽量化:</strong> ファイルサイズの削減（画質調整可能）</li>
            <li><strong>書き出し:</strong> 編集結果の保存</li>
          </ul>

          <h4 className="font-medium mt-4 mb-2">特徴</h4>
          <ul className="list-disc pl-5 mt-1">
            <li><strong>プライバシー重視:</strong> すべての処理がブラウザ内で完結</li>
            <li><strong>オフライン対応:</strong> PWAとしてインストール可能</li>
            <li><strong>高速処理:</strong> WebAssemblyを使用した高速なPDF処理</li>
            <li><strong>アクセシビリティ:</strong> WCAG 2.2 AA相当の対応</li>
            <li><strong>オープンソース:</strong> 主要ライブラリとしてPDF.jsを使用</li>
          </ul>

          <h4 className="font-medium mt-4 mb-2">対応環境</h4>
          <p>最新版のChrome、Edge、Firefox、Safariに対応しています。</p>

          <h4 className="font-medium mt-4 mb-2">開発者</h4>
          <p>このアプリは個人開発者によって作成されています。</p>
        </>
      )
    } else {
      return (
        <>
          <p className="text-xs text-slate-400">Last updated: September 8, 2025</p>
          <h3 className="font-medium mt-4 mb-2">About kasanepdf</h3>
          <p>kasanepdf is a PDF editing tool that runs in your browser. All processing is done entirely within your device, and no files are uploaded.</p>

          <h4 className="font-medium mt-4 mb-2">Main Features</h4>
          <ul className="list-disc pl-5 mt-1">
            <li><strong>Page Operations:</strong> Rotate, reorder, delete pages</li>
            <li><strong>Merge:</strong> Combine multiple PDF files into one</li>
            <li><strong>Extract:</strong> Extract specified page ranges as a new PDF</li>
            <li><strong>Metadata Editing:</strong> Edit and clean title, author, subject, etc.</li>
            <li><strong>Compression:</strong> Reduce file size (with quality adjustment)</li>
            <li><strong>Export:</strong> Save edited results</li>
          </ul>

          <h4 className="font-medium mt-4 mb-2">Features</h4>
          <ul className="list-disc pl-5 mt-1">
            <li><strong>Privacy-Focused:</strong> All processing done within the browser</li>
            <li><strong>Offline Support:</strong> Can be installed as a PWA</li>
            <li><strong>Fast Processing:</strong> High-speed PDF processing using WebAssembly</li>
            <li><strong>Accessibility:</strong> WCAG 2.2 AA compliant</li>
            <li><strong>Open Source:</strong> Uses PDF.js as the main library</li>
          </ul>

          <h4 className="font-medium mt-4 mb-2">Supported Environments</h4>
          <p>Supports the latest versions of Chrome, Edge, Firefox, and Safari.</p>

          <h4 className="font-medium mt-4 mb-2">Developer</h4>
          <p>This app was created by an individual developer.</p>
        </>
      )
    }
  }, [isJa])

  return (
    <div className="min-h-screen bg-gray-900 text-slate-200 flex flex-col">
      <div className="flex-1 p-4 overflow-auto pb-14">
        <div className="max-w-4xl mx-auto">
          <Link to="/" className="text-blue-400 hover:underline mb-4 inline-block">&larr; {isJa ? '戻る' : 'Back'}</Link>
          <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
            <h1 className="text-xl font-semibold mb-4">{isJa ? 'このアプリについて' : 'About'}</h1>
            <div className="prose prose-invert max-w-none">
              {content}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  )
}
