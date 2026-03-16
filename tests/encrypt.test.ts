import { describe, it, expect } from 'vitest'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { _internals, encryptPdfBytes, type EncryptOptions } from '../src/pdf/encrypt'

const { md5, rc4, padPassword, computeOwnerHash, computeUserHash, computeEncryptionKey, permissionInt, hexString } = _internals

describe('md5', () => {
  it('empty string', () => {
    const hash = md5(new Uint8Array(0))
    expect(hexString(hash)).toBe('d41d8cd98f00b204e9800998ecf8427e')
  })

  it('"abc"', () => {
    const hash = md5(new TextEncoder().encode('abc'))
    expect(hexString(hash)).toBe('900150983cd24fb0d6963f7d28e17f72')
  })

  it('"message digest"', () => {
    const hash = md5(new TextEncoder().encode('message digest'))
    expect(hexString(hash)).toBe('f96b697d7cb7938d525a2f31aaf161d0')
  })
})

describe('rc4', () => {
  it('encrypts and decrypts symmetrically', () => {
    const key = new TextEncoder().encode('Key')
    const plain = new TextEncoder().encode('Plaintext')
    const cipher = rc4(key, plain)
    const decrypted = rc4(key, cipher)
    expect(new TextDecoder().decode(decrypted)).toBe('Plaintext')
  })

  it('known test vector: Key + Plaintext', () => {
    const key = new TextEncoder().encode('Key')
    const plain = new TextEncoder().encode('Plaintext')
    const cipher = rc4(key, plain)
    expect(hexString(cipher)).toBe('bbf316e8d940af0ad3')
  })
})

describe('padPassword', () => {
  it('pads short password with PDF padding bytes', () => {
    const result = padPassword('')
    expect(result.length).toBe(32)
    // Should match PDF spec padding bytes
    expect(result[0]).toBe(0x28)
    expect(result[10]).toBe(0x4e) // byte 10 from spec
  })

  it('truncates long password to 32 bytes', () => {
    const result = padPassword('a'.repeat(50))
    expect(result.length).toBe(32)
    expect(result[31]).toBe(0x61) // 'a'
  })
})

describe('permissionInt', () => {
  it('all permissions allowed', () => {
    const p = permissionInt({ print: true, copy: true, modify: true, annotate: true })
    expect(p & 0b000000000100).toBeTruthy() // print (bit 3)
    expect(p & 0b000000001000).toBeTruthy() // modify (bit 4)
    expect(p & 0b000000010000).toBeTruthy() // copy (bit 5)
    expect(p & 0b000000100000).toBeTruthy() // annotate (bit 6)
  })

  it('no permissions', () => {
    const p = permissionInt({ print: false, copy: false, modify: false, annotate: false })
    expect(p & 0b000000000100).toBeFalsy()
    expect(p & 0b000000001000).toBeFalsy()
    expect(p & 0b000000010000).toBeFalsy()
    expect(p & 0b000000100000).toBeFalsy()
  })
})

describe('encryption key derivation', () => {
  it('computeOwnerHash returns 32 bytes', () => {
    const oh = computeOwnerHash('owner', 'user')
    expect(oh.length).toBe(32)
  })

  it('computeEncryptionKey returns 16 bytes', () => {
    const oh = computeOwnerHash('owner', 'user')
    const perm = permissionInt({ print: true, copy: true, modify: false, annotate: true })
    const fileId = new Uint8Array(16).fill(0x42)
    const key = computeEncryptionKey('user', oh, perm, fileId)
    expect(key.length).toBe(16)
  })

  it('computeUserHash returns 32 bytes', () => {
    const oh = computeOwnerHash('owner', 'user')
    const perm = permissionInt({ print: true, copy: true, modify: false, annotate: true })
    const fileId = new Uint8Array(16).fill(0x42)
    const key = computeEncryptionKey('user', oh, perm, fileId)
    const uh = computeUserHash(key, fileId)
    expect(uh.length).toBe(32)
  })

  it('different passwords produce different keys', () => {
    const fileId = new Uint8Array(16).fill(0x42)
    const perm = permissionInt({ print: true, copy: true, modify: true, annotate: true })
    const oh1 = computeOwnerHash('owner', 'user1')
    const key1 = computeEncryptionKey('user1', oh1, perm, fileId)
    const oh2 = computeOwnerHash('owner', 'user2')
    const key2 = computeEncryptionKey('user2', oh2, perm, fileId)
    expect(hexString(key1)).not.toBe(hexString(key2))
  })

  it('matches pdfjs-dist verification algorithm', () => {
    // Reproduce pdfjs-dist's #prepareKeyData algorithm independently
    const userPw = 'test'
    const ownerPw = 'test'
    const perms = { print: true, copy: true, modify: true, annotate: true }
    const perm = permissionInt(perms)
    const fileId = new Uint8Array(16).fill(0x42)

    const ownerHash = computeOwnerHash(ownerPw, userPw)
    const encKey = computeEncryptionKey(userPw, ownerHash, perm, fileId)
    const userHash = computeUserHash(encKey, fileId)

    // Simulate pdfjs-dist #prepareKeyData
    const PDFJS_PAD = new Uint8Array([0x28,0xbf,0x4e,0x5e,0x4e,0x75,0x8a,0x41,0x64,0x00,0x4e,0x56,0xff,0xfa,0x01,0x08,0x2e,0x2e,0x00,0xb6,0xd0,0x68,0x3e,0x80,0x2f,0x0c,0xa9,0xfe,0x64,0x53,0x69,0x7a])
    const pwBytes = new TextEncoder().encode(userPw)
    const hashData = new Uint8Array(40 + ownerHash.length + fileId.length)
    let idx = 0
    for (let i = 0; i < Math.min(32, pwBytes.length); i++) hashData[idx++] = pwBytes[i]
    let j2 = 0
    while (idx < 32) hashData[idx++] = PDFJS_PAD[j2++]
    hashData.set(ownerHash, idx); idx += ownerHash.length
    hashData[idx++] = perm & 0xff
    hashData[idx++] = (perm >> 8) & 0xff
    hashData[idx++] = (perm >> 16) & 0xff
    hashData[idx++] = (perm >>> 24) & 0xff
    hashData.set(fileId, idx); idx += fileId.length

    let hash = md5(hashData.subarray(0, idx))
    for (let j = 0; j < 50; j++) hash = md5(hash.subarray(0, 16))
    const pdfjsEncKey = hash.subarray(0, 16)
    expect(hexString(pdfjsEncKey)).toBe(hexString(encKey))

    // Verify /U
    const checkInput = new Uint8Array(32 + fileId.length)
    checkInput.set(PDFJS_PAD, 0)
    checkInput.set(fileId, 32)
    let checkData = rc4(pdfjsEncKey, md5(checkInput))
    const dk = new Uint8Array(16)
    for (let j = 1; j <= 19; j++) {
      for (let k = 0; k < 16; k++) dk[k] = pdfjsEncKey[k] ^ j
      checkData = rc4(dk, checkData)
    }
    expect(hexString(checkData)).toBe(hexString(userHash.subarray(0, 16)))
  })
})

async function makePdfLibPdf(useObjStreams: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= 2; i++) {
    const page = doc.addPage([595, 842])
    page.drawText(`Test Page ${i}`, { x: 50, y: 780, size: 24, font, color: rgb(0, 0, 0) })
  }
  return new Uint8Array(await doc.save({ useObjectStreams: useObjStreams }))
}

describe('encryptPdfBytes', () => {
  it('produces encrypted PDF with /Encrypt dictionary', async () => {
    const pdf = await makePdfLibPdf(false)
    const opts: EncryptOptions = {
      userPassword: 'test123',
      ownerPassword: 'admin456',
      permissions: { print: true, copy: false, modify: false, annotate: false },
    }
    const encrypted = await encryptPdfBytes(pdf, opts)
    const text = new TextDecoder('latin1').decode(encrypted)
    expect(text).toContain('/Encrypt')
    expect(text).toContain('/Filter /Standard')
    expect(text).toContain('/V 4')
    expect(text).toContain('/R 4')
    expect(text).toContain('/StmF /StdCF')
    expect(text).toContain('/StrF /StdCF')
    expect(text).toContain('/O <')
    expect(text).toContain('/U <')
    expect(text).toContain('/P ')
  })

  it('has valid xref structure with correct byte offsets', async () => {
    const pdf = await makePdfLibPdf(false)
    const opts: EncryptOptions = {
      userPassword: 'pw',
      ownerPassword: 'pw',
      permissions: { print: true, copy: true, modify: true, annotate: true },
    }
    const encrypted = await encryptPdfBytes(pdf, opts)
    const findBytes = (needle: string, from = 0) => {
      const nb = new TextEncoder().encode(needle)
      for (let i = from; i <= encrypted.length - nb.length; i++) {
        let ok = true
        for (let j = 0; j < nb.length; j++) { if (encrypted[i+j] !== nb[j]) { ok = false; break } }
        if (ok) return i
      }
      return -1
    }

    // Find startxref
    let sxPos = -1, searchFrom = 0
    while (true) {
      const pos = findBytes('startxref', searchFrom)
      if (pos === -1) break
      sxPos = pos; searchFrom = pos + 9
    }
    expect(sxPos).toBeGreaterThan(0)

    // Parse offset
    let ns = sxPos + 'startxref'.length
    while (encrypted[ns] === 0x0a || encrypted[ns] === 0x0d || encrypted[ns] === 0x20) ns++
    let ne = ns
    while (encrypted[ne] >= 0x30 && encrypted[ne] <= 0x39) ne++
    const xrefOffset = parseInt(new TextDecoder().decode(encrypted.subarray(ns, ne)), 10)

    // xref at that byte offset
    expect(new TextDecoder().decode(encrypted.subarray(xrefOffset, xrefOffset + 4))).toBe('xref')

    // First in-use entry points to valid object
    const xrefHeaderEnd = findBytes('\n', xrefOffset) + 1
    const subsectionEnd = findBytes('\n', xrefHeaderEnd) + 1
    const entry1Start = subsectionEnd + 20
    const entry1Text = new TextDecoder().decode(encrypted.subarray(entry1Start, entry1Start + 20))
    const obj1Offset = parseInt(entry1Text.substring(0, 10), 10)
    expect(new TextDecoder().decode(encrypted.subarray(obj1Offset, obj1Offset + 7))).toBe('1 0 obj')
  })

  it('handles PDF with object streams (useObjectStreams: true)', async () => {
    const pdf = await makePdfLibPdf(true)
    const opts: EncryptOptions = {
      userPassword: 'mypass',
      ownerPassword: 'mypass',
      permissions: { print: true, copy: true, modify: true, annotate: true },
    }
    const encrypted = await encryptPdfBytes(pdf, opts)
    const text = new TextDecoder('latin1').decode(encrypted)
    expect(text).toContain('/Encrypt')
    expect(text).toContain('trailer')
    expect(text).toMatch(/\/Root\s+\d+\s+\d+\s+R/)
  })

  it('password verification: values from encrypted PDF are self-consistent', async () => {
    const pdf = await makePdfLibPdf(false)
    const opts: EncryptOptions = {
      userPassword: 'hello123',
      ownerPassword: 'owner456',
      permissions: { print: true, copy: true, modify: true, annotate: true },
    }
    const encrypted = await encryptPdfBytes(pdf, opts)
    const text = new TextDecoder('latin1').decode(encrypted)

    // Extract values from the encrypted PDF binary
    const oHex = text.match(/\/O\s*<([0-9a-fA-F]+)>/)![1]
    const uHex = text.match(/\/U\s*<([0-9a-fA-F]+)>/)![1]
    const pStr = text.match(/\/P\s+(-?\d+)/)![1]
    const idHex = text.match(/\/ID\s*\[\s*<([0-9a-fA-F]+)>/)![1]

    const oBytes = new Uint8Array(oHex.length / 2)
    for (let i = 0; i < oBytes.length; i++) oBytes[i] = parseInt(oHex.substring(i*2, i*2+2), 16)
    const uBytes = new Uint8Array(uHex.length / 2)
    for (let i = 0; i < uBytes.length; i++) uBytes[i] = parseInt(uHex.substring(i*2, i*2+2), 16)
    const fileId = new Uint8Array(idHex.length / 2)
    for (let i = 0; i < fileId.length; i++) fileId[i] = parseInt(idHex.substring(i*2, i*2+2), 16)
    const flags = parseInt(pStr, 10)

    // Recompute using the same algorithm pdfjs-dist uses
    const PDFJS_PAD = new Uint8Array([0x28,0xbf,0x4e,0x5e,0x4e,0x75,0x8a,0x41,0x64,0x00,0x4e,0x56,0xff,0xfa,0x01,0x08,0x2e,0x2e,0x00,0xb6,0xd0,0x68,0x3e,0x80,0x2f,0x0c,0xa9,0xfe,0x64,0x53,0x69,0x7a])
    const pwBytes = new TextEncoder().encode('hello123')
    const hashData = new Uint8Array(40 + oBytes.length + fileId.length)
    let idx = 0
    for (let i = 0; i < Math.min(32, pwBytes.length); i++) hashData[idx++] = pwBytes[i]
    let j2 = 0
    while (idx < 32) hashData[idx++] = PDFJS_PAD[j2++]
    hashData.set(oBytes, idx); idx += oBytes.length
    hashData[idx++] = flags & 0xff
    hashData[idx++] = (flags >> 8) & 0xff
    hashData[idx++] = (flags >> 16) & 0xff
    hashData[idx++] = (flags >>> 24) & 0xff
    hashData.set(fileId, idx); idx += fileId.length

    let hash = md5(hashData.subarray(0, idx))
    for (let j = 0; j < 50; j++) hash = md5(hash.subarray(0, 16))
    const encKey = hash.subarray(0, 16)

    const checkInput = new Uint8Array(32 + fileId.length)
    checkInput.set(PDFJS_PAD, 0)
    checkInput.set(fileId, 32)
    let checkData = rc4(encKey, md5(checkInput))
    const dk = new Uint8Array(16)
    for (let j = 1; j <= 19; j++) {
      for (let k = 0; k < 16; k++) dk[k] = encKey[k] ^ j
      checkData = rc4(dk, checkData)
    }

    // First 16 bytes of /U must match
    expect(hexString(checkData)).toBe(hexString(uBytes.subarray(0, 16)))
  })
})
