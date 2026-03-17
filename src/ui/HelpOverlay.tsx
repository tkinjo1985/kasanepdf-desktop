import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export function HelpOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { i18n, t } = useTranslation('common')
  const isJa = i18n.language.startsWith('ja')
  const containerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const email = import.meta.env.VITE_CONTACT_EMAIL || 't.kinjo@tkdeveloper.jp'

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])

  const content = useMemo(() => {
    if (isJa) {
      return (
        <>
          <p className="mb-2">kasanepdfは、ブラウザ上でPDFのページを並べ替えたり、回転・削除したり、複数のPDFを一つにまとめたり（結合）できるツールです。すべての処理は、お使いのコンピュータの中で完結するため、ファイルが外部のサーバーに送信されることはありません。</p>

          <h3 className="font-medium mt-4 mb-2">基本的な使い方</h3>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              <strong>PDFの読み込み</strong>
              <ul className="list-disc pl-5">
                <li>画面上の「ファイル追加」ボタンをクリックし、編集したいPDFファイルを選択します。複数のファイルを一度に選択することも可能です。</li>
              </ul>
            </li>
            <li>
              <strong>ページの並べ替え</strong>
              <ul className="list-disc pl-5">
                <li>左側のサイドバーに、読み込んだPDFの全ページがサムネイル表示されます。</li>
                <li>ページをドラッグ＆ドロップすることで、自由に順序を入れ替えることができます。</li>
              </ul>
            </li>
            <li>
              <strong>ページの回転と削除</strong>
              <ul className="list-disc pl-5">
                <li>回転または削除したいページをサムネイル一覧でクリックして選択します（複数選択も可能）。</li>
                <li>右側のサイドバーにある「ページ操作」メニューから、「回転 -90°」「回転 +90°」「削除」ボタンを押して操作します。</li>
              </ul>
            </li>
            <li>
              <strong>ページの抽出</strong>
              <ul className="list-disc pl-5">
                <li>右側の「抽出」メニューで、取り出したいページの範囲を指定します（例: <code>1, 3-5, 8</code>）。</li>
                <li>「抽出して保存」ボタンを押すと、指定したページだけで構成される新しいPDFが作成されます。</li>
              </ul>
            </li>
            <li>
              <strong>PDFの結合</strong>
              <ul className="list-disc pl-5">
                <li>複数のPDFファイルを読み込むと、右側の「結合」メニューにファイルリストが表示されます。</li>
                <li>「結合して保存」ボタンを押すと、現在プレビューに表示されているページの順序で、すべてのページが1つのPDFファイルに結合されます。</li>
              </ul>
            </li>
            <li>
              <strong>PDFの書き出し</strong>
              <ul className="list-disc pl-5">
                <li>編集が終わったら、右側の「書き出し」または「軽量化」メニューから、PDFを保存します。</li>
                <li><strong>全ページを書き出し</strong>: 現在のページの並び順で、新しいPDFとして保存します。</li>
                <li><strong>軽量化して書き出し</strong>: 画像の品質を調整し、ファイルサイズを小さくして保存します。</li>
              </ul>
            </li>
            <li>
              <strong>メタデータの編集</strong>
              <ul className="list-disc pl-5">
                <li>右側の「メタデータ」メニューで、PDFのタイトル、作成者、件名、キーワードを編集できます。</li>
                <li>編集したメタデータは、PDFを書き出す際に適用されます。</li>
              </ul>
            </li>
          </ol>

          <h3 className="font-medium mt-4 mb-2">Pro機能</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>注釈/フォームのフラット化</strong>: ページの見た目を画像化して焼き付け、編集不能にします。品質と長辺の解像度を設定できます。</li>
            <li><strong>埋め込みのサニタイズ</strong>: 添付ファイルやリッチメディア、ページ/カタログの関連ファイルなどを削除します。</li>
            <li><strong>JavaScriptの除去</strong>: CatalogのOpenAction/AA、Names.JavaScript、ページのAA、注釈/AcroForm/フィールド/アウトラインに含まれるスクリプト関連アクションを取り除きます。</li>
            <li><strong>ウォーターマーク</strong>: テキストの透かしを追加します。フォントサイズ、色、透明度、角度を自由に設定でき、全ページまたは選択ページに適用可能です。</li>
            <li><strong>パスワード保護</strong>: PDFにユーザーパスワード（閲覧制限）とオーナーパスワード（操作制限）を設定できます。印刷・コピー・変更・注釈の許可を個別に制御できます。</li>
            <li><strong>ページ番号</strong>: ページ番号を追加します。6種類のフォーマットと6箇所の配置位置を選択でき、開始番号や適用範囲も指定できます。</li>
            <li><strong>画像エクスポート</strong>: ページをPNGまたはJPEG画像として書き出します。DPI（72/150/300/カスタム）を選択でき、ZIPファイルで一括ダウンロードできます。</li>
          </ul>

          <h3 className="font-medium mt-4 mb-2">Proの利用方法</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>無料お試し</strong>: Googleアカウントでログインすると、各Pro機能を1日1回無料でお試しいただけます。</li>
            <li><strong>Pro購入</strong>: ¥1,980（税込）の買い切りで、すべてのPro機能を制限なくご利用いただけます。ヘッダーの「ログイン」ボタンからGoogleアカウントでログイン後、購入できます。</li>
          </ul>

          <h3 className="font-medium mt-4 mb-2">対応ブラウザ</h3>
          <ul className="list-disc pl-5">
            <li>Google Chrome</li>
            <li>Microsoft Edge</li>
            <li>Mozilla Firefox</li>
            <li>Safari</li>
          </ul>
          <p className="mt-1">最新版のブラウザのご利用を推奨します。</p>

          <h3 className="font-medium mt-4 mb-2">バージョン情報</h3>
          <ul className="list-disc pl-5">
            <li>アプリ: {t('ui.app_title')}</li>
            <li>バージョン: {t('ui.version', { version: __APP_VERSION__ })}</li>
          </ul>

          <h3 className="font-medium mt-4 mb-2">お問い合わせ</h3>
          <p>ご意見、ご要望、不具合の報告は、以下の連絡先までお気軽にお寄せください。</p>
          <p className="mt-1"><a className="text-blue-400 hover:underline" href={`mailto:${email}`}>{t('contact.email', { email })}</a></p>
        </>
      )
    }
    return (
      <>
        <p className="mb-2">kasanepdf is a tool that allows you to reorder, rotate, delete, and merge pages of PDF files directly in your browser. All processing is done on your computer, so your files are never sent to an external server.</p>

        <h3 className="font-medium mt-4 mb-2">Basic Usage</h3>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Load a PDF</strong>
            <ul className="list-disc pl-5">
              <li>Click the "Add File" button to select the PDF file(s) you want to edit. You can select multiple files at once.</li>
            </ul>
          </li>
          <li>
            <strong>Reorder Pages</strong>
            <ul className="list-disc pl-5">
              <li>The left sidebar displays thumbnails of all pages from the loaded PDF(s).</li>
              <li>You can reorder the pages by dragging and dropping the thumbnails.</li>
            </ul>
          </li>
          <li>
            <strong>Rotate and Delete Pages</strong>
            <ul className="list-disc pl-5">
              <li>Click to select one or more pages in the thumbnail list.</li>
              <li>Use the "Rotate -90°", "Rotate +90°", and "Delete" buttons in the "Page Operations" menu on the right sidebar.</li>
            </ul>
          </li>
          <li>
            <strong>Extract Pages</strong>
            <ul className="list-disc pl-5">
              <li>In the "Extract" menu on the right, specify the range of pages you want to pull out (e.g., <code>1, 3-5, 8</code>).</li>
              <li>Click the "Extract and Save" button to create a new PDF containing only the selected pages.</li>
            </ul>
          </li>
          <li>
            <strong>Merge PDFs</strong>
            <ul className="list-disc pl-5">
              <li>After loading multiple PDF files, you will see a list of them in the "Merge" menu on the right.</li>
              <li>Click the "Merge and Save" button to combine all pages currently shown in the preview area into a single PDF file, based on their current order.</li>
            </ul>
          </li>
          <li>
            <strong>Export a PDF</strong>
            <ul className="list-disc pl-5">
              <li>Once you have finished editing, save your work using the "Export" or "Compress" menus on the right.</li>
              <li><strong>Export All Pages</strong>: Saves a new PDF with the pages in their current order.</li>
              <li><strong>Compress and Export</strong>: Saves a new PDF with adjusted image quality to reduce the file size.</li>
            </ul>
          </li>
          <li>
            <strong>Edit Metadata</strong>
            <ul className="list-disc pl-5">
              <li>In the "Metadata" menu on the right, you can edit the PDF's title, author, subject, and keywords.</li>
              <li>This edited metadata will be applied when you export the PDF.</li>
            </ul>
          </li>
        </ol>

        <h3 className="font-medium mt-4 mb-2">Pro Features</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Flatten annotations/forms</strong>: Rasterizes each page to visually burn in annotations and form appearances. You can configure quality and long edge resolution.</li>
          <li><strong>Sanitize embedded content</strong>: Removes attachments, rich media, page/catalog associated files and related entries.</li>
          <li><strong>Strip JavaScript</strong>: Removes Catalog OpenAction/AA, Names.JavaScript, page AA, actions inside annotations/AcroForm/fields/outlines.</li>
          <li><strong>Watermark</strong>: Adds a text watermark to your pages. Customize font size, color, opacity, and rotation angle. Apply to all pages or selected pages only.</li>
          <li><strong>Password Protection</strong>: Set a user password (to restrict opening) and an owner password (to restrict operations). Control printing, copying, modifying, and annotation permissions individually.</li>
          <li><strong>Page Numbering</strong>: Adds page numbers to your document. Choose from 6 formats and 6 positions, with customizable start number and page range.</li>
          <li><strong>Image Export</strong>: Exports pages as PNG or JPEG images. Select DPI (72/150/300/custom) and download all images as a ZIP file.</li>
        </ul>

        <h3 className="font-medium mt-4 mb-2">How to Get Pro</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Free Trial</strong>: Sign in with your Google account to try each Pro feature once per day for free.</li>
          <li><strong>Purchase Pro</strong>: A one-time payment of ¥1,980 (tax included) unlocks all Pro features with no restrictions. Sign in with Google via the "Login" button in the header to purchase.</li>
        </ul>

        <h3 className="font-medium mt-4 mb-2">Supported Browsers</h3>
        <ul className="list-disc pl-5">
          <li>Google Chrome</li>
          <li>Microsoft Edge</li>
          <li>Mozilla Firefox</li>
          <li>Safari</li>
        </ul>
        <p className="mt-1">We recommend using the latest version of your browser for the best experience.</p>

        <h3 className="font-medium mt-4 mb-2">Version Info</h3>
        <ul className="list-disc pl-5">
          <li>App: {t('ui.app_title')}</li>
          <li>Version: {t('ui.version', { version: __APP_VERSION__ })}</li>
        </ul>

        <h3 className="font-medium mt-4 mb-2">Contact Us</h3>
        <p>If you have any feedback, feature requests, or bug reports, please feel free to reach out to us:</p>
        <p className="mt-1"><a className="text-blue-400 hover:underline" href={`mailto:${email}`}>{t('contact.email', { email })}</a></p>
      </>
    )
  }, [isJa])

  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label={isJa ? 'ヘルプ' : 'Help'}>
      <div ref={containerRef} className="bg-primary-700 border border-accent-700/20 rounded-lg p-4 w-[min(760px,92%)] h-[min(80vh,720px)] text-[#E8E0D4] shadow-lg flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold">{t('ui.help')}</h2>
          </div>
          <button ref={closeBtnRef} className="px-2 py-1 rounded bg-primary-600 hover:bg-primary-500/60 text-sm" onClick={onClose}>{isJa ? '閉じる' : 'Close'}</button>
        </div>
        <div className="flex-1 min-h-0 overflow-auto pr-1">
          {content}
        </div>
      </div>
    </div>
  )
}
