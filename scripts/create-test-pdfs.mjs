import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'
import { PDFDocument, PDFName, PDFString, PDFHexString, PDFArray, PDFDict, PDFStream, StandardFonts } from 'pdf-lib'

const __dirname = path.dirname(url.fileURLToPath(import.meta.url))
const outDir = path.resolve(__dirname, '..', 'test-fixtures')

fs.mkdirSync(outDir, { recursive: true })

// ---------------------------------------------------------------------------
// 1. test-with-attachment.pdf
// ---------------------------------------------------------------------------
async function createAttachmentPdf() {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595.28, 841.89]) // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  page.drawText('This PDF has an embedded file attachment', {
    x: 50,
    y: 750,
    size: 16,
    font,
  })

  const context = pdfDoc.context

  // Create the dummy file content
  const fileContent = 'Hello from the attached file!'
  const fileBytes = new TextEncoder().encode(fileContent)

  // Build the embedded file stream
  const embeddedFileStream = context.stream(fileBytes, {
    Type: 'EmbeddedFile',
    Subtype: 'text/plain',
    Params: context.obj({
      Size: fileBytes.length,
    }),
  })
  const embeddedFileStreamRef = context.register(embeddedFileStream)

  // Build the filespec dictionary
  const filespecDict = context.obj({
    Type: 'Filespec',
    F: PDFString.of('attachment.txt'),
    UF: PDFHexString.fromText('attachment.txt'),
    EF: context.obj({
      F: embeddedFileStreamRef,
    }),
    Desc: PDFString.of('A dummy text file attachment'),
  })
  const filespecRef = context.register(filespecDict)

  // --- Add /EmbeddedFiles name tree to the catalog's /Names dict ---
  const namesArray = context.obj([
    PDFHexString.fromText('attachment.txt'),
    filespecRef,
  ])
  const embeddedFilesNameTree = context.obj({
    Names: namesArray,
  })
  const embeddedFilesRef = context.register(embeddedFilesNameTree)

  const catalog = pdfDoc.catalog
  const namesDict = context.obj({
    EmbeddedFiles: embeddedFilesRef,
  })
  catalog.set(PDFName.of('Names'), context.register(namesDict))

  // --- Add a /FileAttachment annotation on the page ---
  const pageRef = pdfDoc.getPages()[0].ref
  const pageDict = context.lookup(pageRef)

  const annotDict = context.obj({
    Type: 'Annot',
    Subtype: 'FileAttachment',
    Rect: [400, 700, 450, 750],
    FS: filespecRef,
    Contents: PDFString.of('attachment.txt'),
    Name: 'PushPin',
    F: 4, // print flag
  })
  const annotRef = context.register(annotDict)

  // Set /Annots on the page
  pageDict.set(PDFName.of('Annots'), context.obj([annotRef]))

  const bytes = await pdfDoc.save()
  const outPath = path.join(outDir, 'test-with-attachment.pdf')
  fs.writeFileSync(outPath, bytes)
  console.log(`Created: ${outPath}`)
}

// ---------------------------------------------------------------------------
// 2. test-with-javascript.pdf
// ---------------------------------------------------------------------------
async function createJavaScriptPdf() {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595.28, 841.89]) // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  page.drawText('This PDF has JavaScript actions', {
    x: 50,
    y: 750,
    size: 16,
    font,
  })

  const context = pdfDoc.context
  const catalog = pdfDoc.catalog

  // --- Add /OpenAction with /S /JavaScript ---
  const openActionJs = 'app.alert("OpenAction JS triggered!");'
  const openActionDict = context.obj({
    S: 'JavaScript',
    JS: PDFString.of(openActionJs),
  })
  const openActionRef = context.register(openActionDict)
  catalog.set(PDFName.of('OpenAction'), openActionRef)

  // --- Add /Names /JavaScript name tree ---
  const namedJs = 'app.alert("Named JavaScript action!");'
  const namedJsActionDict = context.obj({
    S: 'JavaScript',
    JS: PDFString.of(namedJs),
  })
  const namedJsActionRef = context.register(namedJsActionDict)

  const jsNamesArray = context.obj([
    PDFHexString.fromText('MyScript'),
    namedJsActionRef,
  ])
  const jsNameTree = context.obj({
    Names: jsNamesArray,
  })
  const jsNameTreeRef = context.register(jsNameTree)

  const namesDict = context.obj({
    JavaScript: jsNameTreeRef,
  })
  catalog.set(PDFName.of('Names'), context.register(namesDict))

  const bytes = await pdfDoc.save()
  const outPath = path.join(outDir, 'test-with-javascript.pdf')
  fs.writeFileSync(outPath, bytes)
  console.log(`Created: ${outPath}`)
}

// ---------------------------------------------------------------------------
// Run both
// ---------------------------------------------------------------------------
await createAttachmentPdf()
await createJavaScriptPdf()
console.log('Done.')
