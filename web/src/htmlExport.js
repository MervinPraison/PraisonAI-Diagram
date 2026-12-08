/**
 * Build a self-contained, offline-ready interactive HTML page from any Mermaid, YAML,
 * or JSON diagram spec (1:1 Node.js parity with Python `aidiagram.html_export`).
 *
 * Zero CDN requests, Apache-2.0 LICENSE and NOTICE embedded cleanly.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '..')

const MODULE_ORDER = [
  'themes.js',
  'importers/mermaidText.js',
  'importers/mermaidCharts.js',
  'importers/mermaidStructured.js',
  'importers/mermaid.js',
  'parser.js',
  'geometry.js',
  'registry.js',
  'svgExport.js',
  'layouts/flow.js',
  'layouts/fan.js',
  'layouts/loop.js',
  'layouts/stack.js',
  'layouts/timeline.js',
  'layouts/map.js',
  'layouts/graph.js',
  'layouts/sequence.js',
  'layouts/pie.js',
  'layouts/xychart.js',
  'layouts/quadrant.js',
  'layouts/radar.js',
  'layouts/treemap.js',
  'layouts/sankey.js',
  'layouts/venn.js',
  'layouts/gantt.js',
  'layouts/class.js',
  'layouts/er.js',
  'layouts/mindmap.js',
  'layouts/gitgraph.js',
  'layouts/journey.js',
  'layouts/kanban.js',
  'layouts/packet.js',
  'layouts/block.js',
  'layouts/index.js',
  'styles.js',
  'element.js',
]

const IMPORT_RE = /^\s*import\s+[\s\S]*?(?:from\s+['"][^'"]+['"]|['"][^'"]+['"])\s*;?\s*$/gm
const EXPORT_RE = /^\s*export\s+(?=(?:function|class|const|let|var)\b)/gm
const REEXPORT_RE = /^\s*export\s*\{[\s\S]*?\}\s*;?\s*$/gm

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function buildInlineRuntime() {
  let pkgVersion = '0.3.0'
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(WEB_ROOT, 'package.json'), 'utf8'))
    if (typeof pkg.version === 'string') pkgVersion = pkg.version
  } catch {
    // fallback version
  }
  const licenseText = fs.readFileSync(path.join(WEB_ROOT, 'LICENSE'), 'utf8')
  const noticeText = fs.readFileSync(path.join(WEB_ROOT, 'NOTICE'), 'utf8')

  const parts = [
    `/*! PraisonAI Diagram (aidiagram-js ${pkgVersion}) | SPDX-License-Identifier: Apache-2.0 | Copyright 2026 PraisonAI */`,
    "(function(){'use strict';",
  ]
  const hasher = crypto.createHash('sha256')
  for (const rel of MODULE_ORDER) {
    const raw = fs.readFileSync(path.join(WEB_ROOT, 'src', ...rel.split('/')), 'utf8')
    hasher.update(rel, 'utf8')
    hasher.update('\0')
    hasher.update(raw, 'utf8')
    const src = raw
      .replace(IMPORT_RE, '')
      .replace(REEXPORT_RE, '')
      .replace(EXPORT_RE, '')
    parts.push(`// ── ${rel}\n${src}`)
  }
  parts.push('})();')
  const bundle = parts.join('\n').replaceAll('</script>', '<\\/script>')
  return {
    bundle,
    version: pkgVersion,
    sha256: hasher.digest('hex'),
    licenseText,
    noticeText,
  }
}

export function runtimeInfo() {
  const { version, sha256 } = buildInlineRuntime()
  return { version, sha256, license: 'Apache-2.0' }
}

/**
 * Render a self-contained, offline-ready interactive HTML document containing
 * `<praisonai-diagram>` and the embedded Apache-2.0 runtime.
 */
export function renderInteractiveHtml(specText, options = {}) {
  const {
    title = 'PraisonAI Diagram',
    theme = 'dark',
    accent = 'amber',
    frame = 'card',
    attribution = undefined,
  } = options

  const { bundle, version, sha256, licenseText, noticeText } = buildInlineRuntime()
  const rawSpec = typeof specText === 'string' ? specText : JSON.stringify(specText, null, 2)
  const safeSpec = JSON.stringify(rawSpec).replaceAll('<', '\\u003c')
  const safeTitle = escapeHtml(title)
  const safeNotice = escapeHtml(noticeText.trim())
  const safeLicense = escapeHtml(licenseText.trim())
  const frameVal = frame === 'minimal' || frame === 'none' ? frame : 'card'

  const attrParts = [
    'id="d"',
    `theme="${escapeHtml(theme)}"`,
    `accent="${escapeHtml(accent)}"`,
  ]
  if (frameVal !== 'card') attrParts.push(`frame="${frameVal}"`)
  if (attribution !== undefined) attrParts.push(`attribution="${attribution ? 'true' : 'false'}"`)
  const tagAttrs = attrParts.join(' ')

  const isDark = theme !== 'light'
  const bg = isDark ? '#0b0f14' : '#f8fafc'
  const fg = isDark ? '#e6edf3' : '#18181b'
  const muted = isDark ? '#9198a1' : '#52525b'
  const border = isDark ? '#262c36' : '#e4e4e7'
  const card = isDark ? '#11161d' : '#ffffff'

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="generator" content="aidiagram-js ${version} (runtime sha256:${sha256.slice(0, 12)}, Apache-2.0)" />
<title>${safeTitle}</title>
<style>
  body { margin: 0; padding: 24px; background: ${bg}; color: ${fg}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; }
  main, footer.aidiagram-legal { max-width: 960px; margin: 0 auto; }
  footer.aidiagram-legal { margin-top: 16px; font-size: 12px; color: ${muted}; }
  footer.aidiagram-legal details { border: 1px solid ${border}; border-radius: 8px; padding: 8px 12px; background: ${card}; }
  footer.aidiagram-legal summary { cursor: pointer; font-weight: 500; }
  footer.aidiagram-legal pre { margin: 10px 0 0; padding: 10px; border-top: 1px solid ${border}; overflow-x: auto; white-space: pre-wrap; font: 11px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: ${fg}; }
</style>
</head>
<body>
<!-- aidiagram runtime version=${version} sha256=${sha256} license=Apache-2.0 -->
<main>
  <praisonai-diagram ${tagAttrs}></praisonai-diagram>
</main>
<footer class="aidiagram-legal" aria-label="Embedded engine license and notices">
  <details>
    <summary>Embedded PraisonAI Diagram engine (aidiagram-js ${version}) — Apache License 2.0 &amp; Notices</summary>
    <pre aria-label="Attribution notices">${safeNotice}</pre>
    <pre aria-label="Apache License 2.0 full text">${safeLicense}</pre>
  </details>
</footer>
<script>${bundle}</script>
<script>document.getElementById('d').spec = ${safeSpec};</script>
</body>
</html>
`
}

export function writeInteractiveHtml(specPath, outPath = undefined, options = {}) {
  const absIn = path.resolve(specPath)
  const text = fs.readFileSync(absIn, 'utf8')
  const stem = path.basename(absIn, path.extname(absIn))
  const target = outPath ? path.resolve(outPath) : path.join(path.dirname(absIn), `${stem}.html`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const html = renderInteractiveHtml(text, { title: stem, ...options })
  fs.writeFileSync(target, html, 'utf8')
  return target
}
