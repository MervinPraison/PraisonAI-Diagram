/**
 * Zero-dependency Remark plugin for Markdown, MDX, Astro, Next.js, and Docusaurus.
 *
 * Transforms ```diagram (and supported ```mermaid) code fences into interactive
 * `<praisonai-diagram>` elements (or static inline SVGs when `mode: 'svg'`).
 * Unsupported or opted-out Mermaid fences (`%% diagram: off`) are preserved
 * verbatim by default so classic Mermaid.js can handle them cleanly.
 */
import '../layouts/index.js'
import { parseVisualSpec } from '../parser.js'
import { compileVisual } from '../registry.js'
import { sceneToSvg } from '../svgExport.js'

function escapeHtmlText(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function escapeHtmlAttr(str) {
  return escapeHtmlText(str).replaceAll('"', '&quot;')
}

function parseFenceMeta(meta) {
  const out = {}
  if (!meta || typeof meta !== 'string') return out
  const re = /\b([a-zA-Z][a-zA-Z0-9_-]*)(?:=(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g
  let m
  while ((m = re.exec(meta)) !== null) {
    const key = m[1].toLowerCase()
    const val = m[2] ?? m[3] ?? m[4] ?? 'true'
    out[key] = val
  }
  return out
}

function walkTree(node, visitor) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i]
      const replacement = visitor(child, i, node)
      if (replacement !== undefined) {
        node.children[i] = replacement
      } else {
        walkTree(child, visitor)
      }
    }
  }
}

export function remarkPraisonaiDiagram(options = {}) {
  const {
    langs = ['diagram', 'praisonai-diagram', 'mermaid'],
    mode = 'element',
    mdx = false,
    tagName = 'praisonai-diagram',
    theme = 'auto',
    accent = 'amber',
    frame = undefined,
    attribution = undefined,
    fallback = 'preserve',
    strict = false,
  } = options

  const langSet = new Set(langs.map((l) => String(l).toLowerCase()))

  return function transformer(tree) {
    walkTree(tree, (node) => {
      if (node.type !== 'code' || typeof node.value !== 'string') return undefined
      const lang = typeof node.lang === 'string' ? node.lang.trim().toLowerCase() : ''
      if (!lang || !langSet.has(lang)) return undefined

      const source = node.value
      const meta = parseFenceMeta(node.meta)
      const parsed = parseVisualSpec(source)

      if (!parsed.ok) {
        // Preserve opt-out or unsupported Mermaid fences for fallback renderers
        if (lang === 'mermaid' && parsed.fallback === 'mermaid' && fallback === 'preserve') {
          return undefined
        }
        if (strict) {
          const line = node.position?.start?.line
          throw new Error(`remarkPraisonaiDiagram${line ? ` (line ${line})` : ''}: ${parsed.error}`)
        }
      }

      const effTheme = meta.theme || theme
      const effAccent = meta.accent || accent
      const effFrame = meta.frame ?? frame
      const effAttribution = meta.attribution ?? (attribution !== undefined ? String(attribution) : undefined)

      if (mode === 'svg' && parsed.ok) {
        const scene = compileVisual(parsed.spec)
        const svgMode = effTheme === 'light' ? 'light' : 'dark'
        const svg = sceneToSvg(scene, svgMode)
        return {
          type: 'html',
          value: `<div class="praisonai-diagram-svg" data-diagram-type="${escapeHtmlAttr(scene.type)}">\n${svg}</div>`,
        }
      }

      const attrs = [
        ['theme', effTheme],
        ['accent', effAccent],
        ...(effFrame !== undefined ? [['frame', String(effFrame)]] : []),
        ...(effAttribution !== undefined ? [['attribution', String(effAttribution)]] : []),
      ]

      if (mdx) {
        return {
          type: 'mdxJsxFlowElement',
          name: tagName,
          attributes: attrs.map(([name, value]) => ({
            type: 'mdxJsxAttribute',
            name,
            value,
          })),
          children: [{ type: 'text', value: source }],
        }
      }

      const attrStr = attrs.map(([k, v]) => `${k}="${escapeHtmlAttr(v)}"`).join(' ')
      return {
        type: 'html',
        value: `<${tagName} ${attrStr}>\n${escapeHtmlText(source)}\n</${tagName}>`,
      }
    })
  }
}

export default remarkPraisonaiDiagram
