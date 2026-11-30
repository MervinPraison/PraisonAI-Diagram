/**
 * PraisonAI Diagram Live Playground — Client-side controller.
 *
 * Security invariants:
 * - Zero unsafe HTML string sinks, dynamic code execution, or native blocking browser dialogs.
 * - Zero outbound network requests (compatible with CSP connect-src 'none').
 * - Strict 32 KiB source limit, streaming anti-zip-bomb URL hash decoder, allow-listed enum controls.
 */

import {
  compileDiagram,
  isMermaidSource,
  parseDiagramSpec,
  sceneToSvg,
} from './aidiagram.min.js'
import {
  ALLOWED_ACCENTS,
  ALLOWED_FRAMES,
  ALLOWED_THEMES,
  MAX_SOURCE_BYTES,
  byteLength,
  decodeShareHash,
  encodeShareHash,
} from './share.js'
import { MERMAID_TEMPLATES, YAML_TEMPLATES } from './templates.js'
import { specToYaml } from './yamlExport.js'

const DRAFT_STORAGE_KEY = 'praisonai-diagram-playground-draft-v2'
const THEME_STORAGE_KEY = 'color-scheme'

const $ = (id) => document.getElementById(id)

const els = {
  workspace: $('workspace'),
  codeInput: $('code-input'),
  lineNumbers: $('line-numbers'),
  modeYaml: $('mode-yaml'),
  modeMermaid: $('mode-mermaid'),
  btnConvertYaml: $('btn-convert-yaml'),
  formatBadge: $('format-badge'),
  statsText: $('stats-text'),
  byteCounter: $('byte-counter'),
  noticeBanner: $('notice-banner'),
  diagramMount: $('diagram-mount'),
  fallbackCard: $('fallback-card'),
  fallbackTitle: $('fallback-title'),
  fallbackDesc: $('fallback-desc'),
  fallbackSource: $('fallback-source'),
  selectAccent: $('select-accent'),
  selectFrame: $('select-frame'),
  selectTheme: $('select-theme'),
  btnTemplates: $('btn-templates'),
  btnViewMode: $('btn-view-mode'),
  btnEditCopy: $('btn-edit-copy'),
  btnShare: $('btn-share'),
  btnExport: $('btn-export'),
  btnCopyCode: $('btn-copy-code'),
  btnReset: $('btn-reset'),
  btnDlSvg: $('btn-dl-svg'),
  btnDlPng: $('btn-dl-png'),
  tabCode: $('tab-code'),
  tabPreview: $('tab-preview'),
  splitter: $('splitter'),
  templatesDialog: $('templates-dialog'),
  tplTabYaml: $('tpl-tab-yaml'),
  tplTabMermaid: $('tpl-tab-mermaid'),
  templatesList: $('templates-list'),
  templateSearch: $('template-search'),
  btnCloseTemplates: $('btn-close-templates'),
  exportDialog: $('export-dialog'),
  btnCloseExport: $('btn-close-export'),
  expSvg: $('exp-svg'),
  expPng: $('exp-png'),
  expHtml: $('exp-html'),
  expShareEdit: $('exp-share-edit'),
  expShareView: $('exp-share-view'),
  snippetCode: $('snippet-code'),
  expCopySnippet: $('exp-copy-snippet'),
  toast: $('toast'),
}

const state = {
  mode: 'yaml',
  yamlCode: YAML_TEMPLATES[0].code,
  mermaidCode: MERMAID_TEMPLATES[0].code,
  code: YAML_TEMPLATES[0].code,
  theme: 'auto',
  accent: 'amber',
  frame: 'card',
  viewOnly: false,
  tplMode: 'yaml',
  activeSnippet: 'markdown',
  lastSpec: null,
  lastScene: null,
}

let compileTimer = 0
let toastTimer = 0

function showToast(message) {
  els.toast.textContent = message
  els.toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    els.toast.hidden = true
  }, 2400)
}

function setNotice(message, isError = false) {
  if (!message) {
    els.noticeBanner.hidden = true
    els.noticeBanner.textContent = ''
    els.noticeBanner.classList.remove('is-error')
    return
  }
  els.noticeBanner.textContent = message
  els.noticeBanner.classList.toggle('is-error', isError)
  els.noticeBanner.hidden = false
}

function resolvedColorMode() {
  if (state.theme === 'light' || state.theme === 'dark') return state.theme
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyTheme(theme, { persist = true } = {}) {
  state.theme = ALLOWED_THEMES.has(theme) ? theme : 'auto'
  els.selectTheme.value = state.theme
  const meta = document.querySelector('meta[name="color-scheme"]')
  if (meta) {
    meta.setAttribute('content', state.theme === 'auto' ? 'light dark' : state.theme)
  }
  if (persist) {
    try {
      if (state.theme === 'auto') localStorage.removeItem(THEME_STORAGE_KEY)
      else localStorage.setItem(THEME_STORAGE_KEY, state.theme)
    } catch {
      // Storage blocked — theme still applies for the active session
    }
  }
  const host = els.diagramMount.firstElementChild
  if (host) host.setAttribute('theme', state.theme)
}

function applyViewMode(viewOnly) {
  state.viewOnly = Boolean(viewOnly)
  els.workspace.classList.toggle('is-view-only', state.viewOnly)
  els.btnViewMode.setAttribute('aria-pressed', String(state.viewOnly))
  els.btnViewMode.textContent = state.viewOnly ? 'Split View' : 'View Only'
  els.btnEditCopy.hidden = !state.viewOnly
}

function updateLineNumbers() {
  const count = Math.max(1, els.codeInput.value.split('\n').length)
  const lines = []
  for (let i = 1; i <= count; i++) lines.push(String(i))
  els.lineNumbers.textContent = lines.join('\n')
}

function updateByteCounter() {
  const bytes = byteLength(els.codeInput.value)
  const kb = (bytes / 1024).toFixed(1)
  els.byteCounter.textContent = `${kb} / ${MAX_SOURCE_BYTES / 1024} KB`
  els.byteCounter.classList.toggle('is-warn', bytes > MAX_SOURCE_BYTES * 0.8 && bytes <= MAX_SOURCE_BYTES)
  els.byteCounter.classList.toggle('is-over', bytes > MAX_SOURCE_BYTES)
  return bytes
}

function syncModeTabs(mode) {
  state.mode = mode === 'mermaid' ? 'mermaid' : 'yaml'
  els.modeYaml.setAttribute('aria-selected', String(state.mode === 'yaml'))
  els.modeMermaid.setAttribute('aria-selected', String(state.mode === 'mermaid'))
}

function switchEditorMode(nextMode) {
  const target = nextMode === 'mermaid' ? 'mermaid' : 'yaml'
  if (target === state.mode) return
  if (state.mode === 'yaml') state.yamlCode = els.codeInput.value
  else state.mermaidCode = els.codeInput.value
  syncModeTabs(target)
  els.codeInput.value = target === 'yaml' ? state.yamlCode : state.mermaidCode
  renderDiagramNow()
}

function renderDiagramNow() {
  clearTimeout(compileTimer)
  state.code = els.codeInput.value
  const bytes = updateByteCounter()
  updateLineNumbers()

  if (bytes > MAX_SOURCE_BYTES) {
    state.lastSpec = null
    state.lastScene = null
    els.btnConvertYaml.hidden = true
    els.formatBadge.textContent = 'Limit Exceeded'
    els.statsText.textContent = '0 nodes · 0 flows'
    setNotice(`Input exceeds the ${MAX_SOURCE_BYTES / 1024} KB safety limit. Trim the diagram to render.`, true)
    els.diagramMount.replaceChildren()
    els.fallbackCard.hidden = true
    return
  }

  const trimmed = state.code.trim()
  const isMermaid = Boolean(trimmed) && isMermaidSource(trimmed)
  if (trimmed) {
    syncModeTabs(isMermaid ? 'mermaid' : 'yaml')
  }
  if (state.mode === 'yaml') state.yamlCode = state.code
  else state.mermaidCode = state.code

  try {
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        mode: state.mode,
        yamlCode: state.yamlCode,
        mermaidCode: state.mermaidCode,
        accent: state.accent,
        frame: state.frame,
      }),
    )
  } catch {
    // Ignore storage quota or private-mode restrictions
  }

  if (!trimmed) {
    state.lastSpec = null
    state.lastScene = null
    els.btnConvertYaml.hidden = true
    els.formatBadge.textContent = state.mode === 'mermaid' ? 'Mermaid' : 'YAML'
    els.statsText.textContent = '0 nodes · 0 flows'
    setNotice('')
    els.diagramMount.replaceChildren()
    els.fallbackCard.hidden = true
    return
  }

  const parsed = parseDiagramSpec(trimmed)
  if (!parsed.ok) {
    state.lastSpec = null
    state.lastScene = null
    els.btnConvertYaml.hidden = true
    els.diagramMount.replaceChildren()
    if (isMermaid) {
      els.formatBadge.textContent = 'Mermaid · Fail-Closed'
      els.statsText.textContent = 'Preserved verbatim'
      setNotice('This Mermaid block uses opted-out or unsupported syntax (fail-closed mode). Original source is preserved unchanged.', false)
      els.fallbackTitle.textContent = 'Fail-Closed Mermaid Fallback'
      els.fallbackDesc.textContent = 'To prevent silently dropping arrows, frames, or unsupported endpoints, PraisonAI Diagram leaves this source untouched.'
      els.fallbackSource.textContent = trimmed
      els.fallbackCard.hidden = false
    } else {
      els.formatBadge.textContent = 'Parse Error'
      els.statsText.textContent = 'Check syntax'
      setNotice(parsed.error || 'Unable to parse diagram source.', true)
      els.fallbackCard.hidden = true
    }
    return
  }

  try {
    const scene = compileDiagram(parsed.spec)
    state.lastSpec = parsed.spec
    state.lastScene = scene
    setNotice('')
    els.fallbackCard.hidden = true
    els.btnConvertYaml.hidden = !isMermaid
    els.formatBadge.textContent = `${isMermaid ? 'Mermaid' : 'YAML'} · ${parsed.spec.type}`
    els.statsText.textContent = `${scene.nodes.length} nodes · ${scene.edges?.length || 0} flows`

    const host = document.createElement('praisonai-diagram')
    host.setAttribute('theme', state.theme)
    host.setAttribute('accent', state.accent)
    host.setAttribute('frame', state.frame)
    host.textContent = state.code
    els.diagramMount.replaceChildren(host)
  } catch (err) {
    state.lastSpec = null
    state.lastScene = null
    els.btnConvertYaml.hidden = true
    els.diagramMount.replaceChildren()
    els.fallbackCard.hidden = true
    els.formatBadge.textContent = 'Compile Error'
    els.statsText.textContent = '0 nodes'
    setNotice(err instanceof Error ? err.message : 'Unable to compile diagram.', true)
  }
}

function scheduleRender() {
  updateLineNumbers()
  updateByteCounter()
  clearTimeout(compileTimer)
  compileTimer = setTimeout(renderDiagramNow, 180)
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function downloadSvg() {
  if (!state.lastScene) {
    showToast('Render a valid diagram first.')
    return
  }
  const svg = sceneToSvg(state.lastScene, resolvedColorMode())
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  triggerDownload(blob, `praisonai-diagram-${state.lastScene.type}.svg`)
  showToast('Downloaded animated SVG.')
}

function downloadPng() {
  if (!state.lastScene) {
    showToast('Render a valid diagram first.')
    return
  }
  const mode = resolvedColorMode()
  const svg = sceneToSvg(state.lastScene, mode)
  const scale = 2
  const w = Math.max(1, Math.round(state.lastScene.width))
  const h = Math.max(1, Math.round(state.lastScene.height))
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)
  const img = new Image()
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = w * scale
      canvas.height = h * scale
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = mode === 'dark' ? '#0d1117' : '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0, w, h)
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          triggerDownload(pngBlob, `praisonai-diagram-${state.lastScene.type}-2x.png`)
          showToast('Downloaded 2x PNG.')
        }
      }, 'image/png')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  img.onerror = () => {
    URL.revokeObjectURL(url)
    showToast('PNG export failed in this browser.')
  }
  img.src = url
}

function downloadOfflineHtml() {
  if (!state.lastScene) {
    showToast('Render a valid diagram first.')
    return
  }
  const mode = resolvedColorMode()
  const svg = sceneToSvg(state.lastScene, mode)
  const bg = mode === 'dark' ? '#0b0f14' : '#f7f5ef'
  const card = mode === 'dark' ? '#121720' : '#ffffff'
  const border = mode === 'dark' ? '#263040' : '#e3dfd4'
  const ink = mode === 'dark' ? '#e6edf3' : '#1a1917'
  // Pure static self-contained HTML with zero scripts — safe to open anywhere via file://
  const html = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    '<title>PraisonAI Diagram Export</title>',
    `<style>body{margin:0;padding:24px;background:${bg};color:${ink};font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}.card{background:${card};border:1px solid ${border};border-radius:12px;padding:18px;max-width:100%;overflow:auto}svg{display:block;max-width:100%;height:auto}</style>`,
    '</head>',
    `<body><main class="card">${svg}</main></body>`,
    '</html>',
  ].join('\n')
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  triggerDownload(blob, `praisonai-diagram-${state.lastScene.type}.html`)
  showToast('Downloaded zero-script offline HTML.')
}

async function copyText(text, okMessage) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      showToast(okMessage)
      return true
    }
  } catch {
    // Fallback below
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  const ok = document.execCommand('copy')
  ta.remove()
  showToast(ok ? okMessage : 'Unable to copy to clipboard.')
  return ok
}

async function shareCurrent({ viewOnly = false } = {}) {
  const res = await encodeShareHash(
    { code: state.code, theme: state.theme, accent: state.accent, frame: state.frame },
    { viewOnly },
  )
  if (!res.ok) {
    showToast(res.error || 'Could not encode share link.')
    return
  }
  const shareUrl = `${window.location.origin}${window.location.pathname}${res.hash}`
  try {
    history.replaceState(null, '', res.hash)
  } catch {
    // Ignore history API restrictions
  }
  await copyText(shareUrl, viewOnly ? 'Copied view-only link (#v=).' : 'Copied share link (#z=).')
}

function buildSnippet(kind) {
  const code = state.code.trim()
  if (kind === 'markdown') {
    const lang = isMermaidSource(code) ? 'mermaid' : 'diagram'
    return `\`\`\`${lang}\n${code}\n\`\`\``
  }
  if (kind === 'html') {
    return `<script type="module" src="https://unpkg.com/aidiagram-js@0.2.5/src/index.js"></script>\n<praisonai-diagram theme="${state.theme}" accent="${state.accent}" frame="${state.frame}">\n${code}\n</praisonai-diagram>`
  }
  if (kind === 'wordpress') {
    return `[praisonai_diagram theme="${state.theme}" accent="${state.accent}" frame="${state.frame}"]\n${code}\n[/praisonai_diagram]`
  }
  if (kind === 'json') {
    return state.lastSpec ? JSON.stringify(state.lastSpec, null, 2) : '// Render a valid diagram to inspect its parsed spec.'
  }
  return code
}

function refreshSnippet() {
  els.snippetCode.textContent = buildSnippet(state.activeSnippet)
  document.querySelectorAll('.snippet-tab').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.snippet === state.activeSnippet))
  })
}

function renderTemplatePicker(filterText = '') {
  const q = filterText.trim().toLowerCase()
  const pool = state.tplMode === 'mermaid' ? MERMAID_TEMPLATES : YAML_TEMPLATES
  els.tplTabYaml.setAttribute('aria-selected', String(state.tplMode === 'yaml'))
  els.tplTabMermaid.setAttribute('aria-selected', String(state.tplMode === 'mermaid'))
  const grouped = new Map()
  for (const tpl of pool) {
    const hay = `${tpl.title} ${tpl.category} ${tpl.format} ${tpl.id}`.toLowerCase()
    if (q && !hay.includes(q)) continue
    if (!grouped.has(tpl.category)) grouped.set(tpl.category, [])
    grouped.get(tpl.category).push(tpl)
  }

  const frag = document.createDocumentFragment()
  if (grouped.size === 0) {
    const empty = document.createElement('p')
    empty.className = 'modal-sub'
    empty.textContent = 'No templates match that filter.'
    frag.appendChild(empty)
  } else {
    for (const [cat, list] of grouped.entries()) {
      const section = document.createElement('section')
      section.className = 'tpl-group'
      const h3 = document.createElement('h3')
      h3.className = 'tpl-group-title'
      h3.textContent = cat
      section.appendChild(h3)

      const grid = document.createElement('div')
      grid.className = 'tpl-grid'
      for (const tpl of list) {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'tpl-card'
        btn.addEventListener('click', () => {
          syncModeTabs(tpl.mode)
          if (tpl.mode === 'mermaid') state.mermaidCode = tpl.code
          else state.yamlCode = tpl.code
          els.codeInput.value = tpl.code
          applyViewMode(false)
          renderDiagramNow()
          els.templatesDialog.close()
          showToast(`Loaded "${tpl.title}".`)
        })
        const name = document.createElement('span')
        name.className = 'tpl-card-name'
        name.textContent = tpl.title
        const fmt = document.createElement('span')
        fmt.className = 'tpl-card-fmt'
        fmt.textContent = tpl.format
        btn.append(name, fmt)
        grid.appendChild(btn)
      }
      section.appendChild(grid)
      frag.appendChild(section)
    }
  }
  els.templatesList.replaceChildren(frag)
}

function setupSplitter() {
  let dragging = false
  let pct = 42

  const setPct = (next) => {
    pct = Math.max(24, Math.min(70, Math.round(next)))
    document.documentElement.style.setProperty('--editor-cols', `${pct}%`)
    els.splitter.setAttribute('aria-valuenow', String(pct))
  }

  els.splitter.addEventListener('pointerdown', (ev) => {
    dragging = true
    els.splitter.classList.add('is-dragging')
    els.splitter.setPointerCapture(ev.pointerId)
  })

  els.splitter.addEventListener('pointermove', (ev) => {
    if (!dragging) return
    const rect = els.workspace.getBoundingClientRect()
    if (rect.width <= 0) return
    setPct(((ev.clientX - rect.left) / rect.width) * 100)
  })

  const endDrag = () => {
    if (!dragging) return
    dragging = false
    els.splitter.classList.remove('is-dragging')
  }
  els.splitter.addEventListener('pointerup', endDrag)
  els.splitter.addEventListener('pointercancel', endDrag)

  els.splitter.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); setPct(pct - 3) }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); setPct(pct + 3) }
  })
}

function setupMobileTabs() {
  els.workspace.dataset.mobileTab = 'code'
  const selectTab = (tab) => {
    els.workspace.dataset.mobileTab = tab
    els.tabCode.setAttribute('aria-selected', String(tab === 'code'))
    els.tabPreview.setAttribute('aria-selected', String(tab === 'preview'))
  }
  els.tabCode.addEventListener('click', () => selectTab('code'))
  els.tabPreview.addEventListener('click', () => selectTab('preview'))
}

function setupEditorShortcuts() {
  els.codeInput.addEventListener('input', scheduleRender)
  els.codeInput.addEventListener('scroll', () => {
    els.lineNumbers.scrollTop = els.codeInput.scrollTop
  })
  els.codeInput.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
      ev.preventDefault()
      renderDiagramNow()
      return
    }
    if (ev.key === 'Tab') {
      ev.preventDefault()
      const ta = els.codeInput
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const val = ta.value
      if (!ev.shiftKey) {
        ta.value = `${val.slice(0, start)}  ${val.slice(end)}`
        ta.selectionStart = ta.selectionEnd = start + 2
      } else if (start >= 2 && val.slice(start - 2, start) === '  ') {
        ta.value = `${val.slice(0, start - 2)}${val.slice(end)}`
        ta.selectionStart = ta.selectionEnd = start - 2
      }
      scheduleRender()
    }
  })
}

async function loadInitialState() {
  // 1. Restore saved color scheme (without overwriting on system change)
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)
    if (savedTheme && ALLOWED_THEMES.has(savedTheme)) applyTheme(savedTheme, { persist: false })
    else applyTheme('auto', { persist: false })
  } catch {
    applyTheme('auto', { persist: false })
  }

  // 2. Check stateless URL hash (#z= / #v= / #b= / #vb=)
  let hashError = ''
  if (window.location.hash && window.location.hash.length > 1) {
    const decoded = await decodeShareHash(window.location.hash)
    if (decoded.ok) {
      state.code = decoded.state.code
      state.accent = decoded.state.accent
      state.frame = decoded.state.frame
      applyTheme(decoded.state.theme, { persist: false })
      applyViewMode(decoded.viewOnly)
      els.selectAccent.value = state.accent
      els.selectFrame.value = state.frame
      els.codeInput.value = state.code
      renderDiagramNow()
      return
    }
    if (!decoded.empty && decoded.error) {
      hashError = `Shared link rejected: ${decoded.error}`
    }
  }

  // 3. Restore non-sensitive local draft if present
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      if (saved && typeof saved.yamlCode === 'string' && saved.yamlCode.trim() && byteLength(saved.yamlCode) <= MAX_SOURCE_BYTES) {
        state.yamlCode = saved.yamlCode
      }
      if (saved && typeof saved.mermaidCode === 'string' && saved.mermaidCode.trim() && byteLength(saved.mermaidCode) <= MAX_SOURCE_BYTES) {
        state.mermaidCode = saved.mermaidCode
      }
      if (saved && (saved.mode === 'yaml' || saved.mode === 'mermaid')) {
        syncModeTabs(saved.mode)
      }
      if (saved && ALLOWED_ACCENTS.has(saved.accent)) state.accent = saved.accent
      if (saved && ALLOWED_FRAMES.has(saved.frame)) state.frame = saved.frame
    }
  } catch {
    // Ignore malformed draft
  }

  state.code = state.mode === 'mermaid' ? state.mermaidCode : state.yamlCode
  els.selectAccent.value = state.accent
  els.selectFrame.value = state.frame
  els.codeInput.value = state.code
  renderDiagramNow()
  if (hashError) setNotice(hashError, true)
}

function wireEvents() {
  els.modeYaml.addEventListener('click', () => switchEditorMode('yaml'))
  els.modeMermaid.addEventListener('click', () => switchEditorMode('mermaid'))

  els.btnConvertYaml.addEventListener('click', () => {
    if (!state.lastSpec) return
    const yaml = specToYaml(state.lastSpec)
    if (!yaml) return
    state.yamlCode = yaml
    syncModeTabs('yaml')
    els.codeInput.value = yaml
    renderDiagramNow()
    showToast('Converted to PraisonAI Diagram YAML.')
  })

  els.selectAccent.addEventListener('change', () => {
    if (ALLOWED_ACCENTS.has(els.selectAccent.value)) {
      state.accent = els.selectAccent.value
      renderDiagramNow()
    }
  })

  els.selectFrame.addEventListener('change', () => {
    if (ALLOWED_FRAMES.has(els.selectFrame.value)) {
      state.frame = els.selectFrame.value
      renderDiagramNow()
    }
  })

  els.selectTheme.addEventListener('change', () => {
    applyTheme(els.selectTheme.value, { persist: true })
  })

  window.addEventListener('storage', (ev) => {
    if (ev.key === THEME_STORAGE_KEY) {
      applyTheme(ev.newValue && ALLOWED_THEMES.has(ev.newValue) ? ev.newValue : 'auto', { persist: false })
    }
  })

  els.btnViewMode.addEventListener('click', () => applyViewMode(!state.viewOnly))
  els.btnEditCopy.addEventListener('click', () => applyViewMode(false))
  els.btnShare.addEventListener('click', () => shareCurrent({ viewOnly: state.viewOnly }))

  els.btnCopyCode.addEventListener('click', () => copyText(els.codeInput.value, 'Copied diagram source.'))
  els.btnReset.addEventListener('click', () => {
    const def = state.mode === 'mermaid' ? MERMAID_TEMPLATES[0].code : YAML_TEMPLATES[0].code
    if (state.mode === 'mermaid') state.mermaidCode = def
    else state.yamlCode = def
    els.codeInput.value = def
    state.accent = 'amber'
    state.frame = 'card'
    els.selectAccent.value = 'amber'
    els.selectFrame.value = 'card'
    try { history.replaceState(null, '', window.location.pathname) } catch { /* noop */ }
    renderDiagramNow()
    showToast(`Reset to default ${state.mode === 'mermaid' ? 'Mermaid' : 'YAML'} template.`)
  })

  els.btnDlSvg.addEventListener('click', downloadSvg)
  els.btnDlPng.addEventListener('click', downloadPng)

  // Templates dialog
  els.btnTemplates.addEventListener('click', () => {
    state.tplMode = state.mode
    els.templateSearch.value = ''
    renderTemplatePicker('')
    els.templatesDialog.showModal()
    els.templateSearch.focus()
  })
  els.tplTabYaml.addEventListener('click', () => {
    state.tplMode = 'yaml'
    renderTemplatePicker(els.templateSearch.value)
  })
  els.tplTabMermaid.addEventListener('click', () => {
    state.tplMode = 'mermaid'
    renderTemplatePicker(els.templateSearch.value)
  })
  els.btnCloseTemplates.addEventListener('click', () => els.templatesDialog.close())
  els.templateSearch.addEventListener('input', () => renderTemplatePicker(els.templateSearch.value))
  els.templatesDialog.addEventListener('click', (ev) => {
    if (ev.target === els.templatesDialog) els.templatesDialog.close()
  })

  // Export dialog
  els.btnExport.addEventListener('click', () => {
    refreshSnippet()
    els.exportDialog.showModal()
  })
  els.btnCloseExport.addEventListener('click', () => els.exportDialog.close())
  els.exportDialog.addEventListener('click', (ev) => {
    if (ev.target === els.exportDialog) els.exportDialog.close()
  })
  els.expSvg.addEventListener('click', downloadSvg)
  els.expPng.addEventListener('click', downloadPng)
  els.expHtml.addEventListener('click', downloadOfflineHtml)
  els.expShareEdit.addEventListener('click', () => shareCurrent({ viewOnly: false }))
  els.expShareView.addEventListener('click', () => shareCurrent({ viewOnly: true }))
  document.querySelectorAll('.snippet-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeSnippet = btn.dataset.snippet || 'markdown'
      refreshSnippet()
    })
  })
  els.expCopySnippet.addEventListener('click', () => copyText(els.snippetCode.textContent || '', 'Copied snippet.'))

  window.addEventListener('hashchange', () => {
    loadInitialState()
  })
}

setupSplitter()
setupMobileTabs()
setupEditorShortcuts()
wireEvents()
loadInitialState()
