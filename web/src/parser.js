/**
 * Zero-dependency YAML/JSON parser & security sanitizer for praisonai-visual specs.
 *
 * Security guarantees:
 * - Blocks prototype pollution (__proto__, constructor, prototype).
 * - Sanitizes href links (allows http:, https:, root-relative /, or # anchors only).
 * - Sanitizes custom theme tokens to strict #rgb / #rrggbb hex values only.
 */

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const THEME_KEYS = new Set([
  'ink', 'body', 'muted', 'line', 'card', 'soft',
  'acc', 'accbg', 'ok', 'okbg', 'back', 'hi', 'bg',
])

export function safeHref(raw) {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('#')) return trimmed
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  try {
    const u = new URL(trimmed)
    if (u.protocol === 'http:' || u.protocol === 'https:') return trimmed
  } catch {
    return undefined
  }
  return undefined
}

function sanitizeThemeMode(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out = {}
  let count = 0
  for (const [k, v] of Object.entries(raw)) {
    if (!THEME_KEYS.has(k) || typeof v !== 'string') continue
    const trimmed = v.trim()
    if (HEX_COLOR.test(trimmed)) {
      out[k] = trimmed
      count++
    }
  }
  return count > 0 ? out : undefined
}

function stripComment(line) {
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote) {
      if (ch === '\\' && quote === '"') { i++; continue }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; continue }
    if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i)
  }
  return line
}

function splitTopLevel(src, sep) {
  const parts = []
  let cur = ''
  let quote = null
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      cur += ch
      if (ch === '\\' && quote === '"' && i + 1 < src.length) { cur += src[++i]; continue }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue }
    if (ch === '{' || ch === '[') { depth++; cur += ch; continue }
    if (ch === '}' || ch === ']') { depth = Math.max(0, depth - 1); cur += ch; continue }
    if (ch === sep && depth === 0) { parts.push(cur); cur = ''; continue }
    cur += ch
  }
  if (cur.trim().length > 0 || parts.length > 0) parts.push(cur)
  return parts
}

function findKeyColon(src) {
  let quote = null
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      if (ch === '\\' && quote === '"') { i++; continue }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; continue }
    if (ch === '{' || ch === '[') { depth++; continue }
    if (ch === '}' || ch === ']') { depth = Math.max(0, depth - 1); continue }
    if (ch === ':' && depth === 0 && (i + 1 === src.length || /\s/.test(src[i + 1]))) return i
  }
  return -1
}

function unquote(s) {
  const t = s.trim()
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    try { return JSON.parse(t) } catch { return t.slice(1, -1) }
  }
  if (t.length >= 2 && t.startsWith("'") && t.endsWith("'")) {
    return t.slice(1, -1).replaceAll("''", "'")
  }
  return t
}

function parseScalarOrFlow(raw) {
  const t = raw.trim()
  if (!t || t === 'null' || t === '~') return null
  if (t === 'true') return true
  if (t === 'false') return false
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(t)) return Number(t)
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return unquote(t)
  if (t.startsWith('[') && t.endsWith(']')) {
    const inner = t.slice(1, -1).trim()
    if (!inner) return []
    return splitTopLevel(inner, ',').filter((p) => p.trim().length > 0).map(parseScalarOrFlow)
  }
  if (t.startsWith('{') && t.endsWith('}')) {
    const inner = t.slice(1, -1).trim()
    const obj = Object.create(null)
    if (!inner) return obj
    for (const part of splitTopLevel(inner, ',')) {
      const idx = findKeyColon(part)
      if (idx < 0) continue
      const key = unquote(part.slice(0, idx)).trim()
      if (!key || FORBIDDEN_KEYS.has(key)) continue
      obj[key] = parseScalarOrFlow(part.slice(idx + 1))
    }
    return obj
  }
  return t
}

function tokenizeYaml(src) {
  const out = []
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const cleaned = stripComment(raw)
    if (!cleaned.trim()) continue
    const indent = cleaned.length - cleaned.trimStart().length
    out.push({ indent, text: cleaned.trim(), raw })
  }
  return out
}

function parseBlockScalar(lines, pos, parentIndent, folded) {
  const parts = []
  let baseIndent = null
  while (pos.i < lines.length) {
    const ln = lines[pos.i]
    if (ln.indent <= parentIndent) break
    if (baseIndent === null) baseIndent = ln.indent
    parts.push(ln.raw.slice(Math.min(baseIndent, ln.raw.length)))
    pos.i++
  }
  return folded ? parts.map((p) => p.trim()).join(' ') : parts.join('\n')
}

function parseBlock(lines, pos, minIndent) {
  if (pos.i >= lines.length) return null
  const first = lines[pos.i]
  if (first.indent < minIndent) return null
  if (first.text === '-' || first.text.startsWith('- ')) return parseSeq(lines, pos, first.indent)
  return parseMap(lines, pos, first.indent)
}

function parseSeq(lines, pos, seqIndent) {
  const arr = []
  while (pos.i < lines.length) {
    const ln = lines[pos.i]
    if (ln.indent !== seqIndent || !(ln.text === '-' || ln.text.startsWith('- '))) break
    const rest = ln.text.slice(1).trim()
    pos.i++
    if (!rest) {
      arr.push(parseBlock(lines, pos, seqIndent + 1))
      continue
    }
    const colon = !rest.startsWith('{') && !rest.startsWith('[') && !rest.startsWith('"') && !rest.startsWith("'")
      ? findKeyColon(rest)
      : -1
    if (colon > 0) {
      const obj = Object.create(null)
      const k = unquote(rest.slice(0, colon)).trim()
      const vRaw = rest.slice(colon + 1).trim()
      const itemIndent = ln.indent + 2
      if (!FORBIDDEN_KEYS.has(k)) {
        if (vRaw === '|' || vRaw === '>') obj[k] = parseBlockScalar(lines, pos, ln.indent, vRaw === '>')
        else if (vRaw) obj[k] = parseScalarOrFlow(vRaw)
        else obj[k] = parseBlock(lines, pos, itemIndent)
      }
      if (pos.i < lines.length && lines[pos.i].indent >= itemIndent) {
        const extra = parseMap(lines, pos, lines[pos.i].indent)
        for (const [ek, ev] of Object.entries(extra)) {
          if (!FORBIDDEN_KEYS.has(ek)) obj[ek] = ev
        }
      }
      arr.push(obj)
      continue
    }
    arr.push(parseScalarOrFlow(rest))
  }
  return arr
}

function parseMap(lines, pos, mapIndent) {
  const obj = Object.create(null)
  while (pos.i < lines.length) {
    const ln = lines[pos.i]
    if (ln.indent !== mapIndent) break
    if (ln.text === '-' || ln.text.startsWith('- ')) break
    const colon = findKeyColon(ln.text)
    if (colon < 0) { pos.i++; continue }
    const key = unquote(ln.text.slice(0, colon)).trim()
    const vRaw = ln.text.slice(colon + 1).trim()
    pos.i++
    if (!key || FORBIDDEN_KEYS.has(key)) continue
    if (vRaw === '|' || vRaw === '>') obj[key] = parseBlockScalar(lines, pos, mapIndent, vRaw === '>')
    else if (vRaw) obj[key] = parseScalarOrFlow(vRaw)
    else if (pos.i < lines.length && lines[pos.i].indent > mapIndent) obj[key] = parseBlock(lines, pos, lines[pos.i].indent)
    else obj[key] = null
  }
  return obj
}

import { hasOptOutComment, isMermaidSource, looksLikeMermaid, mermaidToDiagram } from './importers/mermaid.js'

export function normalizeFrame(raw) {
  if (raw === true) return 'card'
  if (raw === false) return 'none'
  if (typeof raw !== 'string') return undefined
  const v = raw.trim().toLowerCase()
  if (v === 'card' || v === 'full' || v === 'true') return 'card'
  if (v === 'minimal' || v === 'hover' || v === 'floating') return 'minimal'
  if (v === 'none' || v === 'frameless' || v === 'false') return 'none'
  return undefined
}

export function normalizeAttribution(raw) {
  if (raw === true) return true
  if (raw === false) return false
  if (typeof raw !== 'string') return undefined
  const v = raw.trim().toLowerCase()
  if (v === 'true' || v === 'on' || v === 'yes') return true
  if (v === 'false' || v === 'off' || v === 'no') return false
  return undefined
}

/** Parse a YAML, JSON, or supported Mermaid string (or object) into a normalized diagram spec. */
export function parseVisualSpec(input) {
  let raw = input
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return { ok: false, error: 'Diagram spec is empty.' }
    if (isMermaidSource(trimmed)) {
      if (hasOptOutComment(trimmed)) {
        return {
          ok: false,
          fallback: 'mermaid',
          reason: 'opt-out',
          source: input,
          error: 'Interactive diagram enhancement disabled by opt-out comment. Original Mermaid source preserved.',
        }
      }
      const converted = looksLikeMermaid(trimmed) ? mermaidToDiagram(trimmed) : null
      if (!converted) {
        return {
          ok: false,
          fallback: 'mermaid',
          reason: 'unsupported',
          source: input,
          error: 'This Mermaid diagram uses syntax outside the interactive walkthrough subset. Original Mermaid source preserved.',
        }
      }
      raw = converted
    } else if (trimmed.startsWith('{')) {
      try {
        raw = JSON.parse(trimmed)
      } catch (err) {
        return { ok: false, error: `Invalid JSON spec: ${err.message}` }
      }
    } else {
      const lines = tokenizeYaml(trimmed)
      if (!lines.length) return { ok: false, error: 'Diagram spec is empty.' }
      raw = parseBlock(lines, { i: 0 }, 0)
    }
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Visual spec must be a YAML/JSON mapping with `type`.' }
  }
  const type = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : ''
  if (!type) return { ok: false, error: "spec: 'type' is required." }

  const label = typeof raw.label === 'string' && raw.label.trim()
    ? raw.label.trim()
    : typeof raw.eyebrow === 'string' && raw.eyebrow.trim()
      ? raw.eyebrow.trim()
      : `${type} diagram`

  const themeRaw = raw.theme && typeof raw.theme === 'object' && !Array.isArray(raw.theme) ? raw.theme : null
  const light = sanitizeThemeMode(themeRaw?.light)
  const dark = sanitizeThemeMode(themeRaw?.dark)
  const frame = normalizeFrame(raw.frame !== undefined ? raw.frame : raw.chrome)
  const attribution = normalizeAttribution(raw.attribution)

  return {
    ok: true,
    spec: {
      ...raw,
      type,
      label,
      ...(frame !== undefined ? { frame } : {}),
      ...(attribution !== undefined ? { attribution } : {}),
      theme: light || dark ? { light, dark } : undefined,
    },
  }
}
