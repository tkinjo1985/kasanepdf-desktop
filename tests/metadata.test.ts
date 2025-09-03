import { describe, it, expect } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { finalizeMetadata, applyMetaOverrides, hasOverrides } from '../src/pdf/exporter'

describe('metadata functionality', () => {
  it('should create a PDF with custom metadata', async () => {
    const pdfDoc = await PDFDocument.create()
    pdfDoc.setTitle('Test Title')
    pdfDoc.setAuthor('Test Author')
    pdfDoc.setSubject('Test Subject')
    pdfDoc.setKeywords(['test', 'pdf'])

    const bytes = await pdfDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)

    // メタデータを確認
    expect((loadedDoc as any).getTitle()).toBe('Test Title')
    expect((loadedDoc as any).getAuthor()).toBe('Test Author')
    expect((loadedDoc as any).getSubject()).toBe('Test Subject')
    // pdf-libではキーワードは文字列として保存される
    expect((loadedDoc as any).getKeywords()).toBe('test pdf')
  })

  it('should handle empty metadata', async () => {
    const pdfDoc = await PDFDocument.create()
    const bytes = await pdfDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)

    // 空のPDFではgetTitle()などがundefinedを返す
    expect((loadedDoc as any).getTitle()).toBeUndefined()
    expect((loadedDoc as any).getAuthor()).toBeUndefined()
    expect((loadedDoc as any).getSubject()).toBeUndefined()
    expect((loadedDoc as any).getKeywords()).toBeUndefined()
  })

  it('should apply metadata overrides correctly', async () => {
    const pdfDoc = await PDFDocument.create()
    const bytes = await pdfDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)

    // メタデータを設定
    loadedDoc.setTitle('New Title')
    loadedDoc.setAuthor('New Author')
    loadedDoc.setSubject('New Subject')
    loadedDoc.setKeywords(['new', 'keywords'])

    const newBytes = await loadedDoc.save()
    const reloadedDoc = await PDFDocument.load(newBytes)

    expect((reloadedDoc as any).getTitle()).toBe('New Title')
    expect((reloadedDoc as any).getAuthor()).toBe('New Author')
    expect((reloadedDoc as any).getSubject()).toBe('New Subject')
    expect((reloadedDoc as any).getKeywords()).toBe('new keywords')
  })

  it('should apply metadata overrides using applyMetaOverrides function', async () => {
    const pdfDoc = await PDFDocument.create()
    
    const meta = {
      title: 'Override Title',
      author: 'Override Author',
      subject: 'Override Subject',
      keywords: 'override, keywords'
    }
    
    applyMetaOverrides(pdfDoc, meta)
    
    const bytes = await pdfDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)
    
    expect((loadedDoc as any).getTitle()).toBe('Override Title')
    expect((loadedDoc as any).getAuthor()).toBe('Override Author')
    expect((loadedDoc as any).getSubject()).toBe('Override Subject')
    expect((loadedDoc as any).getKeywords()).toBe('override keywords')
  })

  it('should finalize metadata with clean option', async () => {
    const pdfDoc = await PDFDocument.create()
    // PDFにページを追加
    pdfDoc.addPage()
    // メタデータを設定
    pdfDoc.setTitle('Original Title')
    pdfDoc.setAuthor('Original Author')
    pdfDoc.setSubject('Original Subject')
    pdfDoc.setKeywords(['original', 'keywords'])

    const now = new Date()
    
    const overrides = {
      title: 'Override Title',
      author: 'Override Author',
      subject: 'Override Subject',
      keywords: 'override, keywords'
    }
    
    finalizeMetadata(pdfDoc, {
      clean: true,
      overrides,
      now
    })
    
    const bytes = await pdfDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)
    
    // クリーンオプションがtrueの場合、ユーザーの入力したメタデータが適用されるはず
    expect((loadedDoc as any).getTitle()).toBe('Override Title')
    expect((loadedDoc as any).getAuthor()).toBe('Override Author')
    expect((loadedDoc as any).getSubject()).toBe('Override Subject')
    expect((loadedDoc as any).getKeywords()).toBe('override keywords')
  })

  it('should finalize metadata with clean option and no overrides', async () => {
    const pdfDoc = await PDFDocument.create()
    // PDFにページを追加
    pdfDoc.addPage()
    // メタデータを設定
    pdfDoc.setTitle('Original Title')
    pdfDoc.setAuthor('Original Author')
    pdfDoc.setSubject('Original Subject')
    pdfDoc.setKeywords(['original', 'keywords'])

    // 一度保存して読み込み直す
    const originalBytes = await pdfDoc.save()
    const originalLoadedDoc = await PDFDocument.load(originalBytes)
    
    // クリーン処理前の確認
    expect((originalLoadedDoc as any).getTitle()).toBe('Original Title')
    expect((originalLoadedDoc as any).getAuthor()).toBe('Original Author')
    expect((originalLoadedDoc as any).getSubject()).toBe('Original Subject')
    expect((originalLoadedDoc as any).getKeywords()).toBe('original keywords')

    const now = new Date()
    
    finalizeMetadata(originalLoadedDoc, {
      clean: true,
      now
    })
    
    const bytes = await originalLoadedDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)
    
    // クリーンオプションがtrueでoverridesがない場合、メタデータが削除されるはず
    expect((loadedDoc as any).getTitle()).toBe('')
    expect((loadedDoc as any).getAuthor()).toBe('')
    expect((loadedDoc as any).getSubject()).toBe('')
    expect((loadedDoc as any).getKeywords()).toBe('')
  })

  it('should finalize metadata with clean option and empty overrides', async () => {
    const pdfDoc = await PDFDocument.create()
    // PDFにページを追加
    pdfDoc.addPage()
    // メタデータを設定
    pdfDoc.setTitle('Original Title')
    pdfDoc.setAuthor('Original Author')
    pdfDoc.setSubject('Original Subject')
    pdfDoc.setKeywords(['original', 'keywords'])

    // 一度保存して読み込み直す
    const originalBytes = await pdfDoc.save()
    const originalLoadedDoc = await PDFDocument.load(originalBytes)
    
    // クリーン処理前の確認
    expect((originalLoadedDoc as any).getTitle()).toBe('Original Title')
    expect((originalLoadedDoc as any).getAuthor()).toBe('Original Author')
    expect((originalLoadedDoc as any).getSubject()).toBe('Original Subject')
    expect((originalLoadedDoc as any).getKeywords()).toBe('original keywords')

    const now = new Date()
    
    // 空のoverridesオブジェクトを渡す場合（UIで実際に起こりうる状況）
    finalizeMetadata(originalLoadedDoc, {
      clean: true,
      overrides: {},
      now
    })
    
    const bytes = await originalLoadedDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)
    
    // クリーンオプションがtrueで空のoverridesがある場合、メタデータが削除されるはず
    expect((loadedDoc as any).getTitle()).toBe('')
    expect((loadedDoc as any).getAuthor()).toBe('')
    expect((loadedDoc as any).getSubject()).toBe('')
    expect((loadedDoc as any).getKeywords()).toBe('')
  })

  it('should finalize metadata with clean option and empty string overrides', async () => {
    const pdfDoc = await PDFDocument.create()
    // PDFにページを追加
    pdfDoc.addPage()
    // メタデータを設定
    pdfDoc.setTitle('Original Title')
    pdfDoc.setAuthor('Original Author')
    pdfDoc.setSubject('Original Subject')
    pdfDoc.setKeywords(['original', 'keywords'])

    // 一度保存して読み込み直す
    const originalBytes = await pdfDoc.save()
    const originalLoadedDoc = await PDFDocument.load(originalBytes)
    
    // クリーン処理前の確認
    expect((originalLoadedDoc as any).getTitle()).toBe('Original Title')
    expect((originalLoadedDoc as any).getAuthor()).toBe('Original Author')
    expect((originalLoadedDoc as any).getSubject()).toBe('Original Subject')
    expect((originalLoadedDoc as any).getKeywords()).toBe('original keywords')

    const now = new Date()
    
    // 空文字列のoverridesを渡す場合（UIで実際に起こりうる状況）
    finalizeMetadata(originalLoadedDoc, {
      clean: true,
      overrides: {
        title: '',
        author: '',
        subject: '',
        keywords: ''
      },
      now
    })
    
    const bytes = await originalLoadedDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)
    
    // クリーンオプションがtrueで空文字列のoverridesがある場合、メタデータが削除されるはず
    expect((loadedDoc as any).getTitle()).toBe('')
    expect((loadedDoc as any).getAuthor()).toBe('')
    expect((loadedDoc as any).getSubject()).toBe('')
    expect((loadedDoc as any).getKeywords()).toBe('')
  })

  it('should finalize metadata with clean option and whitespace overrides', async () => {
    const pdfDoc = await PDFDocument.create()
    // PDFにページを追加
    pdfDoc.addPage()
    // メタデータを設定
    pdfDoc.setTitle('Original Title')
    pdfDoc.setAuthor('Original Author')
    pdfDoc.setSubject('Original Subject')
    pdfDoc.setKeywords(['original', 'keywords'])

    // 一度保存して読み込み直す
    const originalBytes = await pdfDoc.save()
    const originalLoadedDoc = await PDFDocument.load(originalBytes)
    
    // クリーン処理前の確認
    expect((originalLoadedDoc as any).getTitle()).toBe('Original Title')
    expect((originalLoadedDoc as any).getAuthor()).toBe('Original Author')
    expect((originalLoadedDoc as any).getSubject()).toBe('Original Subject')
    expect((originalLoadedDoc as any).getKeywords()).toBe('original keywords')

    const now = new Date()
    
    // 空白のoverridesを渡す場合（UIで実際に起こりうる状況）
    finalizeMetadata(originalLoadedDoc, {
      clean: true,
      overrides: {
        title: '   ',
        author: ' \t ',
        subject: '\n',
        keywords: '  '
      },
      now
    })
    
    const bytes = await originalLoadedDoc.save()
    const loadedDoc = await PDFDocument.load(bytes)
    
    // クリーンオプションがtrueで空白のoverridesがある場合、メタデータが削除されるはず
    expect((loadedDoc as any).getTitle()).toBe('')
    expect((loadedDoc as any).getAuthor()).toBe('')
    expect((loadedDoc as any).getSubject()).toBe('')
    expect((loadedDoc as any).getKeywords()).toBe('')
  })

  it('should debug hasOverrides function behavior', () => {
    // 各種パターンをテスト
    expect(hasOverrides(undefined)).toBe(false)
    expect(hasOverrides({})).toBe(false)
    expect(hasOverrides({ title: '', author: '', subject: '', keywords: '' })).toBe(false)
    expect(hasOverrides({ title: '   ', author: ' \t ', subject: '\n', keywords: '  ' })).toBe(false)
    expect(hasOverrides({ title: 'value', author: '', subject: '', keywords: '' })).toBe(true)
    expect(hasOverrides({ title: '', author: 'value', subject: '', keywords: '' })).toBe(true)
    expect(hasOverrides({ title: '', author: '', subject: 'value', keywords: '' })).toBe(true)
    expect(hasOverrides({ title: '', author: '', subject: '', keywords: 'value' })).toBe(true)
  })

  it('should reproduce the actual UI scenario', async () => {
    // 実際のUIシナリオを再現：ユーザーがメタデータフィールドに何かを入力してから削除
    const pdfDoc = await PDFDocument.create()
    pdfDoc.addPage()
    pdfDoc.setTitle('Original Title')
    pdfDoc.setAuthor('Original Author')
    pdfDoc.setSubject('Original Subject')
    pdfDoc.setKeywords(['original', 'keywords'])

    const originalBytes = await pdfDoc.save()
    const loadedDoc = await PDFDocument.load(originalBytes)
    
    // 確認：元のメタデータがある
    expect((loadedDoc as any).getTitle()).toBe('Original Title')
    expect((loadedDoc as any).getAuthor()).toBe('Original Author')

    const now = new Date()
    
    // UIのような状況：ユーザーがフィールドをタッチしたが空文字列で残している
    // この場合もhasOverridesはfalseを返すはず
    const uiMetadata = {
      title: '',    // ユーザーがフィールドをクリアした
      author: '',   // ユーザーがフィールドをクリアした  
      subject: '',  // ユーザーがフィールドをクリアした
      keywords: ''  // ユーザーがフィールドをクリアした
    }
    
    // hasOverridesをテスト
    expect(hasOverrides(uiMetadata)).toBe(false)
    
    finalizeMetadata(loadedDoc, {
      clean: true,
      overrides: uiMetadata,
      now
    })
    
    const bytes = await loadedDoc.save()
    const result = await PDFDocument.load(bytes)
    
    // メタデータがクリアされるはず
    expect((result as any).getTitle()).toBe('')
    expect((result as any).getAuthor()).toBe('')
    expect((result as any).getSubject()).toBe('')
    expect((result as any).getKeywords()).toBe('')
  })
})
