import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Public assets layout (per spec): /pdfjs/pdf.worker.min.mjs and /pdfjs/cmaps/**
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

export async function loadPdf(data: ArrayBuffer | Uint8Array) {
  const loadingTask: any = pdfjsLib.getDocument({ 
    data, 
    cMapUrl: '/pdfjs/cmaps/', 
    cMapPacked: true
  });
  // If the PDF is encrypted, signal unsupported
  loadingTask.onPassword = (_updatePassword: any, _reason: number) => {
    const err: any = new Error('PDF_ENCRYPTED_UNSUPPORTED')
    err.code = 'PDF_ENCRYPTED_UNSUPPORTED'
    throw err
  }
  try {
    const doc = await loadingTask.promise;
    return doc;
  } catch (e: any) {
    if (e?.name === 'PasswordException' || e?.code === 'PDF_ENCRYPTED_UNSUPPORTED') {
      const err: any = new Error('Password-protected PDF is not supported')
      err.code = 'PDF_ENCRYPTED_UNSUPPORTED'
      throw err
    }
    throw e
  }
}
