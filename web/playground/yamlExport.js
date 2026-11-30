/**
 * Minimal, dependency-free serializer from a PraisonAI Diagram spec object
 * to clean, idiomatic YAML (powers 1-click "Convert Mermaid -> YAML").
 */

const SAFE_PLAIN_RE = /^[A-Za-z0-9_./:+ -]+$/
const YAML_KEYWORDS = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', '~'])

function formatScalar(val) {
  if (val === null || val === undefined) return 'null'
  if (typeof val === 'boolean' || typeof val === 'number') return String(val)
  const s = String(val)
  if (!s) return '""'
  const lower = s.toLowerCase()
  const needsQuote =
    YAML_KEYWORDS.has(lower) ||
    /^-?\d+(?:\.\d+)?$/.test(s) ||
    /^[-?:,\[\]{}#&*!|>'"%@`\s]/.test(s) ||
    /[\n\r:#]/.test(s) ||
    /\s$/.test(s) ||
    !SAFE_PLAIN_RE.test(s)
  if (!needsQuote) return s
  return JSON.stringify(s)
}

function serializeValue(val, indent) {
  const pad = ' '.repeat(indent)
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]'
    // Compact primitive array: [1, 2, 3]
    if (val.every((x) => x === null || typeof x !== 'object')) {
      return `[${val.map(formatScalar).join(', ')}]`
    }
    const lines = []
    for (const item of val) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const entries = Object.entries(item).filter(([, v]) => v !== undefined && v !== '')
        if (!entries.length) {
          lines.push(`${pad}- {}`)
          continue
        }
        entries.forEach(([k, v], idx) => {
          const prefix = idx === 0 ? `${pad}- ` : `${pad}  `
          if (v && typeof v === 'object') {
            const sub = serializeValue(v, indent + 4)
            if (sub.startsWith('[') || sub === '{}') {
              lines.push(`${prefix}${k}: ${sub}`)
            } else {
              lines.push(`${prefix}${k}:\n${sub}`)
            }
          } else {
            lines.push(`${prefix}${k}: ${formatScalar(v)}`)
          }
        })
      } else {
        lines.push(`${pad}- ${formatScalar(item)}`)
      }
    }
    return lines.join('\n')
  }
  if (val && typeof val === 'object') {
    const entries = Object.entries(val).filter(([, v]) => v !== undefined && v !== '')
    if (!entries.length) return '{}'
    const lines = []
    for (const [k, v] of entries) {
      if (v && typeof v === 'object') {
        const sub = serializeValue(v, indent + 2)
        if (sub.startsWith('[') || sub === '{}') {
          lines.push(`${pad}${k}: ${sub}`)
        } else {
          lines.push(`${pad}${k}:\n${sub}`)
        }
      } else {
        lines.push(`${pad}${k}: ${formatScalar(v)}`)
      }
    }
    return lines.join('\n')
  }
  return formatScalar(val)
}

/** Convert a parsed PraisonAI Diagram spec object into clean YAML. */
export function specToYaml(spec) {
  if (!spec || typeof spec !== 'object') return ''
  // Put top-level metadata fields first for readability
  const priority = ['type', 'eyebrow', 'title', 'label', 'direction', 'numbered', 'arrow']
  const ordered = {}
  for (const k of priority) {
    if (spec[k] !== undefined && spec[k] !== '') ordered[k] = spec[k]
  }
  for (const [k, v] of Object.entries(spec)) {
    if (k.startsWith('_') || k in ordered) continue
    if (v === undefined || v === '') continue
    ordered[k] = v
  }
  return serializeValue(ordered, 0)
}
