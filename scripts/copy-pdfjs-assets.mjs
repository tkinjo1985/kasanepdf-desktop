import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const __dirname = path.dirname(url.fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true })
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest))
  fs.copyFileSync(src, dest)
}

function copyDir(srcDir, destDir) {
  ensureDir(destDir)
  for (const entry of fs.readdirSync(srcDir)) {
    const s = path.join(srcDir, entry)
    const d = path.join(destDir, entry)
    const stat = fs.statSync(s)
    if (stat.isDirectory()) copyDir(s, d)
    else copyFile(s, d)
  }
}

try {
  const nodeModules = path.join(projectRoot, 'node_modules')
  const pdfjsLegacyBuild = path.join(nodeModules, 'pdfjs-dist', 'legacy', 'build')
  const pdfjsCmaps = path.join(nodeModules, 'pdfjs-dist', 'cmaps')
  const publicRoot = path.join(projectRoot, 'public', 'pdfjs')

  copyFile(path.join(pdfjsLegacyBuild, 'pdf.worker.min.mjs'), path.join(publicRoot, 'pdf.worker.min.mjs'))
  copyDir(pdfjsCmaps, path.join(publicRoot, 'cmaps'))
  console.log('[copy-pdfjs-assets] copied worker and cmaps to public/pdfjs')
} catch (e) {
  console.warn('[copy-pdfjs-assets] skipped (packages not installed yet?):', e.message)
}

