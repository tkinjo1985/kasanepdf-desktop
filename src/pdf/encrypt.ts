/**
 * PDF AES-128 Encryption Module
 *
 * Implements PDF encryption per ISO 32000-1 (PDF 1.6+):
 *   /V 4, /R 4, /Length 128, AES-128-CBC for strings and streams.
 *
 * Post-processes unencrypted PDF bytes produced by pdf-lib.
 * Input PDF is first normalized to traditional xref format via pdf-lib.
 */

import { PDFDocument } from 'pdf-lib'

// ── Tiny MD5 (RFC 1321) ──────────────────────────────────────────────
// PDF encryption key derivation requires MD5; Web Crypto doesn't expose it.

function md5(input: Uint8Array): Uint8Array {
  const K = [
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a,
    0xa8304613, 0xfd469501, 0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be,
    0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821, 0xf61e2562, 0xc040b340,
    0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8,
    0x676f02d9, 0x8d2a4c8a, 0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c,
    0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70, 0x289b7ec6, 0xeaa127fa,
    0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92,
    0xffeff47d, 0x85845dd1, 0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1,
    0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
  ]
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ]

  const origLen = input.length
  const bitLen = origLen * 8
  // Padding: 1 byte 0x80, then zeros until 56 mod 64, then 8-byte length
  const padLen = ((55 - origLen) % 64 + 64) % 64 + 1
  const buf = new Uint8Array(origLen + padLen + 8)
  buf.set(input)
  buf[origLen] = 0x80
  // Write 64-bit little-endian bit length
  const dv = new DataView(buf.buffer, buf.byteOffset)
  dv.setUint32(buf.length - 8, bitLen >>> 0, true)
  dv.setUint32(buf.length - 4, 0, true) // high 32 bits (we don't support >512MB)

  let a0 = 0x67452301 >>> 0
  let b0 = 0xefcdab89 >>> 0
  let c0 = 0x98badcfe >>> 0
  let d0 = 0x10325476 >>> 0

  const M = new Uint32Array(16)
  for (let off = 0; off < buf.length; off += 64) {
    for (let j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true)
    let a = a0, b = b0, c = c0, d = d0
    for (let i = 0; i < 64; i++) {
      let f: number, g: number
      if (i < 16) { f = (b & c) | (~b & d); g = i }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16 }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16 }
      else { f = c ^ (b | ~d); g = (7 * i) % 16 }
      f = (f + a + K[i] + M[g]) >>> 0
      a = d; d = c; c = b
      b = (b + ((f << S[i]) | (f >>> (32 - S[i])))) >>> 0
    }
    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  const out = new Uint8Array(16)
  const odv = new DataView(out.buffer)
  odv.setUint32(0, a0, true)
  odv.setUint32(4, b0, true)
  odv.setUint32(8, c0, true)
  odv.setUint32(12, d0, true)
  return out
}

function md5Iter(input: Uint8Array, rounds: number): Uint8Array {
  let h = input
  for (let i = 0; i < rounds; i++) h = md5(h)
  return h
}

// ── Tiny RC4 ──────────────────────────────────────────────────────────

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = new Uint8Array(256)
  for (let i = 0; i < 256; i++) s[i] = i
  let j = 0
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 0xff
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  const out = new Uint8Array(data.length)
  let ii = 0
  j = 0
  for (let k = 0; k < data.length; k++) {
    ii = (ii + 1) & 0xff
    j = (j + s[ii]) & 0xff
    ;[s[ii], s[j]] = [s[j], s[ii]]
    out[k] = data[k] ^ s[(s[ii] + s[j]) & 0xff]
  }
  return out
}

// ── PDF password padding ──────────────────────────────────────────────

// PDF spec padding string (ISO 32000-1 Table 3.17)
const PDF_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])

function padPassword(pw: string): Uint8Array {
  const bytes = new TextEncoder().encode(pw)
  const padded = new Uint8Array(32)
  padded.set(bytes.subarray(0, 32))
  if (bytes.length < 32) padded.set(PDF_PADDING.subarray(0, 32 - bytes.length), bytes.length)
  return padded
}

// ── Permission flags (ISO 32000-1 Table 22) ───────────────────────────

export type Permissions = {
  print: boolean
  copy: boolean
  modify: boolean
  annotate: boolean
}

function permissionInt(p: Permissions): number {
  // Bits 1-2 must be 0, bits 7-8 reserved (set to 1), bits 13-32 reserved (set to 1)
  let v = 0xfffff000 // bits 13-32 set
  v |= 0b11000000   // bits 7-8 set (reserved, must be 1)
  if (p.print)    v |= 0b000000000100 // bit 3
  if (p.modify)   v |= 0b000000001000 // bit 4
  if (p.copy)     v |= 0b000000010000 // bit 5 (extract)
  if (p.annotate) v |= 0b000000100000 // bit 6
  if (p.print)    v |= 0b100000000000 // bit 12 (high quality print)
  return v | 0  // ensure signed 32-bit
}

// ── AES-128-CBC encrypt (Web Crypto) ──────────────────────────────────

async function aesCbcEncrypt(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(16))
  const ck = await crypto.subtle.importKey('raw', key as Uint8Array<ArrayBuffer>, 'AES-CBC', false, ['encrypt'])
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, ck, data as Uint8Array<ArrayBuffer>))
  // PDF format: IV (16) + ciphertext
  const out = new Uint8Array(16 + ct.length)
  out.set(iv)
  out.set(ct, 16)
  return out
}

// ── Encryption key computation (Algorithm 2, revision 4) ──────────────

function computeEncryptionKey(
  userPw: string,
  ownerHash: Uint8Array,
  perm: number,
  fileId: Uint8Array,
): Uint8Array {
  const padded = padPassword(userPw)
  const permBytes = new Uint8Array(4)
  new DataView(permBytes.buffer).setInt32(0, perm, true)

  const buf = new Uint8Array(padded.length + ownerHash.length + 4 + fileId.length)
  let off = 0
  buf.set(padded, off); off += padded.length
  buf.set(ownerHash, off); off += ownerHash.length
  buf.set(permBytes, off); off += 4
  buf.set(fileId, off)

  // 50 rounds of MD5 for revision >= 3
  let hash = md5(buf)
  hash = md5Iter(hash, 50)
  return hash // 16 bytes = 128-bit key
}

// ── /O value (Algorithm 3) ────────────────────────────────────────────

function computeOwnerHash(ownerPw: string, userPw: string): Uint8Array {
  const padOwner = padPassword(ownerPw)
  let hash = md5(padOwner)
  hash = md5Iter(hash, 50)
  const key = hash // 16-byte key

  let encrypted = rc4(key, padPassword(userPw))
  for (let i = 1; i <= 19; i++) {
    const xorKey = new Uint8Array(key.length)
    for (let j = 0; j < key.length; j++) xorKey[j] = key[j] ^ i
    encrypted = rc4(xorKey, encrypted)
  }
  return encrypted
}

// ── /U value (Algorithm 5, revision 4) ────────────────────────────────

function computeUserHash(encKey: Uint8Array, fileId: Uint8Array): Uint8Array {
  const buf = new Uint8Array(PDF_PADDING.length + fileId.length)
  buf.set(PDF_PADDING)
  buf.set(fileId, PDF_PADDING.length)
  let hash = md5(buf)

  let encrypted = rc4(encKey, hash)
  for (let i = 1; i <= 19; i++) {
    const xorKey = new Uint8Array(encKey.length)
    for (let j = 0; j < encKey.length; j++) xorKey[j] = encKey[j] ^ i
    encrypted = rc4(xorKey, encrypted)
  }
  // Pad to 32 bytes
  const result = new Uint8Array(32)
  result.set(encrypted)
  return result
}

// ── Per-object key derivation (Algorithm 1, with AES extension) ───────

function objectKey(encKey: Uint8Array, objNum: number, genNum: number): Uint8Array {
  const buf = new Uint8Array(encKey.length + 5 + 4) // +4 for "sAlT" AES marker
  buf.set(encKey)
  const off = encKey.length
  buf[off]     = objNum & 0xff
  buf[off + 1] = (objNum >> 8) & 0xff
  buf[off + 2] = (objNum >> 16) & 0xff
  buf[off + 3] = genNum & 0xff
  buf[off + 4] = (genNum >> 8) & 0xff
  // AES marker bytes
  buf[off + 5] = 0x73 // 's'
  buf[off + 6] = 0x41 // 'A'
  buf[off + 7] = 0x6c // 'l'
  buf[off + 8] = 0x54 // 'T'
  const hash = md5(buf)
  // Key length = min(encKey.length + 5, 16) = 16 for 128-bit
  return hash
}

// ── Minimal PDF byte-level parser ─────────────────────────────────────

function findAll(haystack: Uint8Array, needle: Uint8Array): number[] {
  const positions: number[] = []
  for (let i = 0; i <= haystack.length - needle.length; i++) {
    let match = true
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) { match = false; break }
    }
    if (match) positions.push(i)
  }
  return positions
}

const ENC = new TextEncoder()
// CRITICAL: Use latin1 (ISO-8859-1) so byte positions = character positions.
// UTF-8 decoding of binary stream data would replace invalid sequences with U+FFFD,
// causing character offsets to diverge from byte offsets and corrupting the PDF.
const DEC = new TextDecoder('latin1')

function toBytes(s: string): Uint8Array { return ENC.encode(s) }

interface PdfObject {
  objNum: number
  genNum: number
  headerEnd: number // byte position after "N G obj\n" (or \r\n)
  bodyStart: number // start of object content (after obj keyword + whitespace)
  endObj: number    // byte position of "endobj"
}

function parseObjects(pdf: Uint8Array): PdfObject[] {
  const text = DEC.decode(pdf)

  // Parse the xref table to get trusted object positions
  const xrefOffsets = parseXrefTable(text)

  const objects: PdfObject[] = []
  // Sort by offset for sequential processing
  const entries = [...xrefOffsets.entries()].sort((a, b) => a[1].offset - b[1].offset)

  for (let i = 0; i < entries.length; i++) {
    const [, entry] = entries[i]
    if (entry.free) continue
    const offset = entry.offset

    // Verify object header at this offset
    const headerMatch = text.substring(offset, offset + 40).match(/^(\d+)\s+(\d+)\s+obj\b/)
    if (!headerMatch) continue
    const objNum = parseInt(headerMatch[1], 10)
    const genNum = parseInt(headerMatch[2], 10)
    const headerEnd = offset + headerMatch[0].length
    let bodyStart = headerEnd
    while (bodyStart < pdf.length && (pdf[bodyStart] === 0x20 || pdf[bodyStart] === 0x0a || pdf[bodyStart] === 0x0d)) bodyStart++

    // Find endobj: search up to the next object or end of file
    const nextOffset = i + 1 < entries.length ? entries[i + 1][1].offset : text.length
    let endIdx = -1
    let searchFrom = headerEnd
    while (true) {
      const idx = text.indexOf('endobj', searchFrom)
      if (idx === -1 || idx >= nextOffset) break
      endIdx = idx
      searchFrom = idx + 6
    }
    if (endIdx === -1) continue
    objects.push({ objNum, genNum, headerEnd, bodyStart, endObj: endIdx })
  }
  return objects
}

function parseXrefTable(text: string): Map<number, { offset: number; gen: number; free: boolean }> {
  const result = new Map<number, { offset: number; gen: number; free: boolean }>()
  // Find the xref keyword (last one before startxref)
  const startxrefIdx = text.lastIndexOf('startxref')
  if (startxrefIdx === -1) return result
  // Read xref offset
  const sxMatch = text.substring(startxrefIdx + 9).match(/\s*(\d+)/)
  if (!sxMatch) return result
  const xrefStart = parseInt(sxMatch[1], 10)

  // Parse xref sections
  let pos = xrefStart
  if (text.substring(pos, pos + 4) !== 'xref') return result
  pos = text.indexOf('\n', pos) + 1 // skip "xref\n"

  while (pos < text.length) {
    // Parse subsection header "startObj count"
    const subMatch = text.substring(pos, pos + 30).match(/^(\d+)\s+(\d+)\s*\n/)
    if (!subMatch) break
    const startObj = parseInt(subMatch[1], 10)
    const count = parseInt(subMatch[2], 10)
    pos += subMatch[0].length

    for (let j = 0; j < count; j++) {
      const entry = text.substring(pos, pos + 20)
      const offset = parseInt(entry.substring(0, 10), 10)
      const gen = parseInt(entry.substring(11, 16), 10)
      const type = entry.charAt(17)
      result.set(startObj + j, { offset, gen, free: type === 'f' })
      pos += 20
    }
  }
  return result
}

interface StreamRange {
  dictStart: number   // start of "<<" for stream dict
  streamStart: number // byte after "stream\n" (or \r\n)
  streamEnd: number   // byte position of "endstream"
}

function findStream(pdf: Uint8Array, obj: PdfObject): StreamRange | null {
  const text = DEC.decode(pdf.subarray(obj.bodyStart, obj.endObj))
  const idx = text.indexOf('stream')
  if (idx === -1) return null
  // Verify there's no "endstream" before "stream" at this position
  const absStream = obj.bodyStart + idx
  let start = absStream + 6 // skip "stream"
  // Skip \r\n or \n after "stream"
  if (pdf[start] === 0x0d) start++
  if (pdf[start] === 0x0a) start++

  // Find endstream
  const endText = 'endstream'
  const endBytes = toBytes(endText)
  let endPos = -1
  for (let i = start; i <= obj.endObj - endBytes.length; i++) {
    let match = true
    for (let j = 0; j < endBytes.length; j++) {
      if (pdf[i + j] !== endBytes[j]) { match = false; break }
    }
    if (match) { endPos = i; break }
  }
  if (endPos === -1) return null

  // Find dict start (the "<<" before "stream")
  const dictStart = obj.bodyStart
  return { dictStart, streamStart: start, streamEnd: endPos }
}

// Find /Length value in a stream dictionary and update it
function updateStreamLength(dict: string, newLen: number): string {
  return dict.replace(/\/Length\s+\d+/, `/Length ${newLen}`)
}

// ── Find trailer and file ID ─────────────────────────────────────────

function findFileId(pdf: Uint8Array): Uint8Array | null {
  const text = DEC.decode(pdf)
  // Look for /ID [<hex><hex>] in trailer
  const idMatch = text.match(/\/ID\s*\[\s*<([0-9a-fA-F]+)>/)
  if (idMatch) {
    const hex = idMatch[1]
    const bytes = new Uint8Array(hex.length / 2)
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16)
    return bytes
  }
  return null
}

function hexString(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
}

// ── String literal encryption ─────────────────────────────────────────

// Find PDF string literals within object body (not inside streams).
// Handles nested parentheses.
interface StringLiteral {
  start: number // position of opening '('
  end: number   // position after closing ')'
  content: Uint8Array // raw bytes between parens
}

function findStringLiterals(pdf: Uint8Array, from: number, to: number): StringLiteral[] {
  const results: StringLiteral[] = []
  let i = from
  while (i < to) {
    if (pdf[i] === 0x28) { // '('
      const start = i
      let depth = 1
      i++
      const content: number[] = []
      while (i < to && depth > 0) {
        if (pdf[i] === 0x5c) { // backslash escape
          i++
          if (i < to) { content.push(pdf[i]); i++ }
        } else if (pdf[i] === 0x28) { depth++; content.push(pdf[i]); i++ }
        else if (pdf[i] === 0x29) { depth--; if (depth > 0) { content.push(pdf[i]) }; i++ }
        else { content.push(pdf[i]); i++ }
      }
      results.push({ start, end: i, content: new Uint8Array(content) })
    } else if (pdf[i] === 0x3c && i + 1 < to && pdf[i + 1] === 0x3c) {
      i += 2 // skip << (dict start)
    } else if (pdf[i] === 0x3e && i + 1 < to && pdf[i + 1] === 0x3e) {
      i += 2 // skip >> (dict end)
    } else if (pdf[i] === 0x3c) {
      // Hex string <...>
      const start = i
      i++ // skip <
      let hex = ''
      while (i < to && pdf[i] !== 0x3e) {
        const ch = pdf[i]
        if ((ch >= 0x30 && ch <= 0x39) || (ch >= 0x41 && ch <= 0x46) || (ch >= 0x61 && ch <= 0x66)) {
          hex += String.fromCharCode(ch)
        }
        i++
      }
      if (i < to) i++ // skip >
      if (hex.length % 2 === 1) hex += '0'
      const bytes = new Uint8Array(hex.length / 2)
      for (let j = 0; j < bytes.length; j++) bytes[j] = parseInt(hex.substring(j * 2, j * 2 + 2), 16)
      results.push({ start, end: i, content: bytes })
    } else {
      i++
    }
  }
  return results
}

// ── Public API ────────────────────────────────────────────────────────

export type EncryptOptions = {
  userPassword: string
  ownerPassword: string
  permissions: Permissions
}

export async function encryptPdfBytes(
  bytes: Uint8Array,
  options: EncryptOptions,
): Promise<Uint8Array> {
  const { userPassword, ownerPassword, permissions } = options
  const perm = permissionInt(permissions)

  // Normalize PDF to traditional xref format (no object streams, no xref streams)
  // This ensures parseObjects() can find all objects and extractTrailerDict() works
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const normalizedBytes = new Uint8Array(await doc.save({ useObjectStreams: false }))

  // Get or generate file ID
  let fileId = findFileId(normalizedBytes)
  if (!fileId) {
    fileId = crypto.getRandomValues(new Uint8Array(16))
  }

  // Compute encryption values
  const ownerHash = computeOwnerHash(ownerPassword, userPassword)
  const encKey = computeEncryptionKey(userPassword, ownerHash, perm, fileId)
  const userHash = computeUserHash(encKey, fileId)

  // Parse all objects from normalized PDF
  const objects = parseObjects(normalizedBytes)

  // Build encrypted PDF by processing each object
  // We'll build a new PDF from scratch with encrypted content
  const chunks: Uint8Array[] = []
  const xrefEntries: { objNum: number; genNum: number; offset: number }[] = []
  let offset = 0

  function write(data: Uint8Array) {
    chunks.push(data)
    offset += data.length
  }
  function writeStr(s: string) { write(toBytes(s)) }

  // Copy header
  const headerEnd = findHeaderEnd(normalizedBytes)
  write(normalizedBytes.subarray(0, headerEnd))

  // Sort objects by objNum
  objects.sort((a, b) => a.objNum - b.objNum || a.genNum - b.genNum)

  // Determine the next available object number for the Encrypt dict
  let maxObjNum = 0
  for (const obj of objects) {
    if (obj.objNum > maxObjNum) maxObjNum = obj.objNum
  }
  const encryptObjNum = maxObjNum + 1

  // Process each object
  for (const obj of objects) {
    xrefEntries.push({ objNum: obj.objNum, genNum: obj.genNum, offset })

    const stream = findStream(normalizedBytes, obj)
    if (stream) {
      // Object with stream — encrypt stream data and strings in dict
      const objKey = objectKey(encKey, obj.objNum, obj.genNum)
      const streamData = normalizedBytes.subarray(stream.streamStart, stream.streamEnd)
      const encryptedStream = await aesCbcEncrypt(objKey, streamData)

      // Get dict portion
      const dictBytes = normalizedBytes.subarray(obj.bodyStart, stream.streamStart)
      let dictStr = DEC.decode(dictBytes)
      // Update /Length
      dictStr = dictStr.replace(/\/Length\s+\d+/, `/Length ${encryptedStream.length}`)
      // Remove "stream\r\n" or "stream\n" from end of dict string
      dictStr = dictStr.replace(/stream[\r\n]+$/, '')

      writeStr(`${obj.objNum} ${obj.genNum} obj\n`)
      writeStr(dictStr)
      writeStr(`stream\n`)
      write(encryptedStream)
      writeStr(`\nendstream\n`)
      writeStr(`endobj\n`)
    } else {
      // Non-stream object — encrypt string literals
      const objKey = objectKey(encKey, obj.objNum, obj.genNum)
      const bodyBytes = normalizedBytes.subarray(obj.bodyStart, obj.endObj)
      const strings = findStringLiterals(normalizedBytes, obj.bodyStart, obj.endObj)

      writeStr(`${obj.objNum} ${obj.genNum} obj\n`)

      if (strings.length === 0) {
        // No strings to encrypt, copy as-is
        write(bodyBytes)
      } else {
        // Encrypt each string and rebuild the body
        let pos = obj.bodyStart
        for (const sl of strings) {
          // Copy bytes before this string
          if (sl.start > pos) write(normalizedBytes.subarray(pos, sl.start))
          // Encrypt string content
          const encrypted = await aesCbcEncrypt(objKey, sl.content)
          // Write as hex string
          writeStr(`<${hexString(encrypted)}>`)
          pos = sl.end
        }
        if (pos < obj.endObj) write(normalizedBytes.subarray(pos, obj.endObj))
      }

      writeStr(`\nendobj\n`)
    }
  }

  // Write Encrypt dictionary object
  const encryptObjOffset = offset
  xrefEntries.push({ objNum: encryptObjNum, genNum: 0, offset: encryptObjOffset })
  writeStr(`${encryptObjNum} 0 obj\n`)
  writeStr(`<<\n`)
  writeStr(`/Type /Encrypt\n`)
  writeStr(`/Filter /Standard\n`)
  writeStr(`/V 4\n`)
  writeStr(`/R 4\n`)
  writeStr(`/Length 128\n`)
  writeStr(`/CF << /StdCF << /Type /CryptFilter /CFM /AESV2 /Length 16 >> >>\n`)
  writeStr(`/StmF /StdCF\n`)
  writeStr(`/StrF /StdCF\n`)
  writeStr(`/O <${hexString(ownerHash)}>\n`)
  writeStr(`/U <${hexString(userHash)}>\n`)
  writeStr(`/P ${perm}\n`)
  writeStr(`>>\n`)
  writeStr(`endobj\n`)

  // Write xref table
  const xrefOffset = offset
  // Sort by object number
  xrefEntries.sort((a, b) => a.objNum - b.objNum)
  const maxObj = xrefEntries[xrefEntries.length - 1].objNum
  writeStr(`xref\n`)
  writeStr(`0 ${maxObj + 1}\n`)
  // Object 0 (free)
  writeStr(`0000000000 65535 f \n`)

  // Build a map for quick lookup
  const entryMap = new Map<number, typeof xrefEntries[0]>()
  for (const e of xrefEntries) entryMap.set(e.objNum, e)

  for (let i = 1; i <= maxObj; i++) {
    const e = entryMap.get(i)
    if (e) {
      writeStr(`${String(e.offset).padStart(10, '0')} ${String(e.genNum).padStart(5, '0')} n \n`)
    } else {
      writeStr(`0000000000 00000 f \n`)
    }
  }

  // Write trailer
  writeStr(`trailer\n`)
  writeStr(`<<\n`)

  // Copy relevant trailer entries from normalized PDF
  const trailerDict = extractTrailerDict(normalizedBytes)
  // Copy /Size, /Root, /Info entries
  const sizeMatch = trailerDict.match(/\/Size\s+\d+/)
  const rootMatch = trailerDict.match(/\/Root\s+(\d+)\s+(\d+)\s+R/)
  const infoMatch = trailerDict.match(/\/Info\s+(\d+)\s+(\d+)\s+R/)

  writeStr(`/Size ${maxObj + 1}\n`)
  if (rootMatch) writeStr(`/Root ${rootMatch[1]} ${rootMatch[2]} R\n`)
  if (infoMatch) writeStr(`/Info ${infoMatch[1]} ${infoMatch[2]} R\n`)
  writeStr(`/Encrypt ${encryptObjNum} 0 R\n`)
  writeStr(`/ID [<${hexString(fileId)}> <${hexString(fileId)}>]\n`)
  writeStr(`>>\n`)
  writeStr(`startxref\n`)
  writeStr(`${xrefOffset}\n`)
  writeStr(`%%EOF\n`)

  // Concatenate all chunks
  const totalLen = chunks.reduce((s, c) => s + c.length, 0)
  const result = new Uint8Array(totalLen)
  let pos = 0
  for (const chunk of chunks) {
    result.set(chunk, pos)
    pos += chunk.length
  }
  return result
}

function findHeaderEnd(pdf: Uint8Array): number {
  // Find end of first line (PDF header)
  for (let i = 0; i < Math.min(pdf.length, 1024); i++) {
    if (pdf[i] === 0x0a) return i + 1
    if (pdf[i] === 0x0d) {
      if (i + 1 < pdf.length && pdf[i + 1] === 0x0a) return i + 2
      return i + 1
    }
  }
  return 0
}

function extractTrailerDict(pdf: Uint8Array): string {
  const text = DEC.decode(pdf)
  // Find last "trailer" keyword
  const idx = text.lastIndexOf('trailer')
  if (idx === -1) {
    // Try to find in xref stream (cross-reference stream)
    return ''
  }
  const startXref = text.indexOf('startxref', idx)
  if (startXref === -1) return text.substring(idx + 7)
  return text.substring(idx + 7, startXref)
}

// Export internals for testing
export const _internals = {
  md5,
  rc4,
  padPassword,
  computeOwnerHash,
  computeUserHash,
  computeEncryptionKey,
  permissionInt,
  objectKey,
  hexString,
}
