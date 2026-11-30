/**
 * Hardened stateless URL-hash encoder/decoder for the PraisonAI Diagram Playground.
 *
 * Security invariants:
 * - Zero third-party compression libraries: uses native CompressionStream('deflate-raw')
 *   with an uncompressed base64url fallback (#b=).
 * - Hard input caps: MAX_SOURCE_BYTES (32 KiB) and MAX_HASH_CHARS (24 KiB).
 * - Anti-zip-bomb streaming decompression: aborts immediately if inflated output exceeds
 *   MAX_INFLATED_BYTES (40 KiB) so crafted URLs cannot OOM or freeze a visitor's tab.
 * - Prototype-pollution-safe JSON validation with strict key & enum allow-lists.
 */

export const MAX_SOURCE_BYTES = 32 * 1024
export const MAX_HASH_CHARS = 24 * 1024
export const MAX_INFLATED_BYTES = 40 * 1024

export const ALLOWED_THEMES = new Set(['auto', 'light', 'dark'])
export const ALLOWED_ACCENTS = new Set(['amber', 'indigo', 'teal', 'rose'])
export const ALLOWED_FRAMES = new Set(['card', 'minimal', 'none'])

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: false })

export function byteLength(str) {
  return encoder.encode(String(str ?? '')).byteLength
}

function toBase64Url(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(str) {
  if (typeof str !== 'string' || !/^[A-Za-z0-9_-]+$/.test(str)) {
    throw new Error('Malformed base64url payload')
  }
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4))
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function deflateRaw(bytes) {
  const cs = new CompressionStream('deflate-raw')
  const writer = cs.writable.getWriter()
  const writePromise = writer.write(bytes).then(() => writer.close())
  const reader = cs.readable.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.byteLength
  }
  await writePromise
  const merged = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.byteLength
  }
  return merged
}

async function inflateRawBounded(bytes, maxBytes = MAX_INFLATED_BYTES) {
  const ds = new DecompressionStream('deflate-raw')
  const writer = ds.writable.getWriter()
  const writePromise = writer.write(bytes).then(() => writer.close()).catch(() => {})
  const reader = ds.readable.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel('Decompressed payload exceeds safety limit')
        throw new Error('Shared link exceeds maximum safe size (32 KB).')
      }
      chunks.push(value)
    }
  } finally {
    await writePromise
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.byteLength
  }
  return merged
}

/** Validate and normalize an untrusted playground state object with strict allow-lists. */
export function validateState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid shared state payload.' }
  }
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return { ok: false, error: 'Rejected unsafe payload property.' }
    }
  }
  const code = typeof raw.code === 'string' ? raw.code : ''
  if (!code.trim()) {
    return { ok: false, error: 'Shared diagram code is empty.' }
  }
  if (byteLength(code) > MAX_SOURCE_BYTES) {
    return { ok: false, error: `Diagram exceeds maximum size of ${MAX_SOURCE_BYTES / 1024} KB.` }
  }
  const theme = ALLOWED_THEMES.has(raw.theme) ? raw.theme : 'auto'
  const accent = ALLOWED_ACCENTS.has(raw.accent) ? raw.accent : 'amber'
  const frame = ALLOWED_FRAMES.has(raw.frame) ? raw.frame : 'card'
  return {
    ok: true,
    state: Object.assign(Object.create(null), { code, theme, accent, frame }),
  }
}

/**
 * Encode `{ code, theme, accent, frame }` into a stateless URL fragment (`#z=...` or `#v=...`).
 * Falls back to `#b=...` (or `#vb=...`) if CompressionStream is unavailable.
 */
export async function encodeShareHash(rawState, { viewOnly = false } = {}) {
  const checked = validateState(rawState)
  if (!checked.ok) return { ok: false, error: checked.error }
  const json = JSON.stringify({
    code: checked.state.code,
    theme: checked.state.theme,
    accent: checked.state.accent,
    frame: checked.state.frame,
  })
  const bytes = encoder.encode(json)
  let hash = ''
  if (typeof CompressionStream === 'function') {
    const compressed = await deflateRaw(bytes)
    hash = `#${viewOnly ? 'v' : 'z'}=${toBase64Url(compressed)}`
  } else {
    hash = `#${viewOnly ? 'vb' : 'b'}=${toBase64Url(bytes)}`
  }
  if (hash.length > MAX_HASH_CHARS) {
    return { ok: false, error: 'Diagram is too large to encode in a shareable URL.' }
  }
  return { ok: true, hash }
}

/**
 * Decode a stateless URL fragment (`#z=`, `#v=`, `#b=`, `#vb=`) safely with zip-bomb protection.
 */
export async function decodeShareHash(rawHash) {
  if (typeof rawHash !== 'string' || !rawHash || rawHash === '#') {
    return { ok: false, empty: true }
  }
  if (rawHash.length > MAX_HASH_CHARS) {
    return { ok: false, error: 'Shared URL exceeds maximum safe length.' }
  }
  const clean = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash
  const m = /^(z|v|b|vb)=([A-Za-z0-9_-]+)$/.exec(clean)
  if (!m) {
    return { ok: false, error: 'Unrecognized share link format.' }
  }
  const prefix = m[1]
  const payload = m[2]
  const viewOnly = prefix === 'v' || prefix === 'vb'
  const compressed = prefix === 'z' || prefix === 'v'
  try {
    const rawBytes = fromBase64Url(payload)
    if (!compressed && rawBytes.byteLength > MAX_INFLATED_BYTES) {
      return { ok: false, error: 'Shared payload exceeds maximum safe size.' }
    }
    const jsonBytes = compressed ? await inflateRawBounded(rawBytes, MAX_INFLATED_BYTES) : rawBytes
    const parsed = JSON.parse(decoder.decode(jsonBytes), (key, value) => {
      if (FORBIDDEN_KEYS.has(key)) return undefined
      return value
    })
    const checked = validateState(parsed)
    if (!checked.ok) return { ok: false, error: checked.error }
    return { ok: true, viewOnly, state: checked.state }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to decode shared link.' }
  }
}
