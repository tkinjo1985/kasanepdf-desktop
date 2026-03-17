import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Public assets layout (per spec): /pdfjs/pdf.worker.min.mjs and /pdfjs/cmaps/**
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

export { pdfjsLib };

export async function loadPdf(data: ArrayBuffer | Uint8Array, password?: string) {
  const loadingTask: any = pdfjsLib.getDocument({
    data,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true
  });
  loadingTask.onPassword = (updatePassword: any, reason: number) => {
    // reason 1 = need password, reason 2 = incorrect password
    if (password && reason === 1) {
      updatePassword(password)
      return
    }
    const err: any = new Error('PDF_NEEDS_PASSWORD')
    err.code = 'PDF_NEEDS_PASSWORD'
    throw err
  }
  try {
    const doc = await loadingTask.promise;
    return doc;
  } catch (e: any) {
    if (e?.name === 'PasswordException' || e?.code === 'PDF_NEEDS_PASSWORD') {
      const err: any = new Error('PDF requires a password')
      err.code = 'PDF_NEEDS_PASSWORD'
      throw err
    }
    throw e
  }
}
