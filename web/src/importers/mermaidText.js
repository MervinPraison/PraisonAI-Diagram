/**
 * Shared text-cleaning helpers for Mermaid importers.
 * Decodes HTML & Mermaid `#`-entities, strips Mermaid Markdown-string backticks
 * and inline emphasis, cleans FontAwesome icon prefixes, strips inline HTML
 * formatting tags, and unescapes punctuation.
 */

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rarr: '→',
  larr: '←',
  harr: '↔',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  times: '×',
  divide: '÷',
  plusmn: '±',
  le: '≤',
  ge: '≥',
  ne: '≠',
  deg: '°',
  bull: '•',
  middot: '·',
  sect: '§',
  para: '¶',
}

const INLINE_HTML_TAG_RE = /<\/?(?:b|i|u|s|em|strong|code|small|span|sub|sup|mark|kbd|font|div|p|center|h[1-6]|a|img|hr|pre|del|ins)\b[^>]*>/gi

function decodeCodePoint(num) {
  if (!Number.isFinite(num) || num <= 0 || num > 0x10ffff) return ''
  if (num < 0x20 && num !== 0x09 && num !== 0x0a) return ''
  try {
    return String.fromCodePoint(num)
  } catch {
    return ''
  }
}

/** Decode HTML entities (`&lt;`, `&#40;`, `&#x28;`) and Mermaid `#`-entities (`#quot;`, `#9829;`). */
export function decodeMermaidEntities(s) {
  if (!s || (s.indexOf('&') === -1 && s.indexOf('#') === -1)) return s
  return s
    .replace(/&#x([0-9a-f]+);/gi, (m, hex) => decodeCodePoint(parseInt(hex, 16)) || m)
    .replace(/&#(\d+);/g, (m, dec) => decodeCodePoint(parseInt(dec, 10)) || m)
    .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m)
    .replace(/#x([0-9a-f]+);/gi, (m, hex) => decodeCodePoint(parseInt(hex, 16)) || m)
    .replace(/#(\d+);/g, (m, dec) => decodeCodePoint(parseInt(dec, 10)) || m)
    .replace(/#([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m)
}

/**
 * Unquote & normalize Mermaid label text while preserving `<br/>` line breaks
 * (so `splitTitleNote` can split title vs subtitle). Strips inline HTML tags
 * BEFORE decoding `&lt;`/`#lt;` so decoded angle brackets like `<file>` stay intact.
 */
export function unquoteMermaidRaw(s) {
  let t = String(s ?? '').trim()
  if (t.length >= 2 && ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'")))) {
    t = t.slice(1, -1)
  }
  // Mermaid Markdown string syntax: "`The **cat** in the hat`"
  if (t.length >= 2 && t.startsWith('`') && t.endsWith('`')) {
    t = t.slice(1, -1)
    t = t
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1')
  }
  // Strip harmless inline HTML formatting tags (preserve <br/> for splitTitleNote)
  t = t.replace(INLINE_HTML_TAG_RE, '')
  // Unescape Mermaid/Markdown punctuation escapes (e.g. `1\. Embed`, `\"`, `\(`, `\)`, `\\`)
  t = t.replace(/\\([.\\"'()[\]{}*_#+-])/g, '$1')
  // Decode HTML & Mermaid `#`-entities
  t = decodeMermaidEntities(t)
  // Clean FontAwesome icon prefixes (`fab:fa-twitter for peace` -> `for peace`, `fa:fa-spinner` -> `spinner`)
  t = t.replace(/\bfa[bsrlt]?:fa-([a-z0-9-]+)\s+(?=\S)/gi, '')
  t = t.replace(/\bfa[bsrlt]?:fa-([a-z0-9-]+)\b/gi, '$1')
  return t
}

/**
 * Clean a single-line Mermaid label (edge labels, subgraph titles, sequence messages,
 * ER/class/chart labels): unquotes, decodes entities, strips `<br/>` and inline HTML.
 */
export function cleanMermaidLabel(s) {
  return unquoteMermaidRaw(s)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Split a Mermaid node/actor label on `<br/>` / `\n` into `{ title, note }`. */
export function splitTitleNote(raw) {
  const clean = unquoteMermaidRaw(raw)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\n/g, '\n')
    .trim()
  const parts = clean.split('\n').map((p) => p.trim()).filter(Boolean)
  if (!parts.length) return { title: '' }
  if (parts.length === 1) return { title: parts[0] }
  return { title: parts[0], note: parts.slice(1).join(' · ') }
}
