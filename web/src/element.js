/**
 * Standalone Shadow-DOM Web Component: <praisonai-diagram>
 * (with compatibility aliases <ai-diagram> and <praisonai-visual>).
 *
 * Works in any HTML page, static docs site, or framework (React/Vue/Astro) with
 * zero dependencies. Renders interactive animated diagrams using pure DOM APIs
 * (zero innerHTML for untrusted content) and Constructable Stylesheets
 * (`adoptedStyleSheets`) for strict-CSP compatibility.
 *
 * Attributes:
 *   theme="light | dark | auto"
 *   accent="amber | indigo | teal | rose"
 *   frame="card | minimal | none"
 *   attribution="true | false"
 *   selected-node="<nodeId>"
 *   playing (boolean attribute)
 *
 * Properties:
 *   el.spec = yamlOrMermaidStringOrObject
 *   el.playing (boolean, reflected)
 *   el.selectedNode (string | null, reflected)
 *   el.scene (readonly SceneModel | null)
 *
 * Methods:
 *   el.play()
 *   el.pause()
 *   el.step(delta = 1)
 *   el.select(nodeIdOrIndex)
 *   el.clearSelection()
 *   el.highlightPath(fromId, toId)
 *   el.getNodeRect(nodeId)
 *
 * Events:
 *   diagram:select   (detail: { node, edge, stepIndex })
 *   visual:select    (legacy alias, same detail)
 *   diagram:fallback (detail: { reason, source, message })
 */
import './layouts/index.js'
import { normalizeAttribution, normalizeFrame, parseVisualSpec } from './parser.js'
import { compileVisual } from './registry.js'
import { ELEMENT_CSS } from './styles.js'
import { sceneToSvg } from './svgExport.js'
import { ACCENT_PRESETS, resolveTheme } from './themes.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const PLAY_INTERVAL_MS = 2200
const ATTRIBUTION_URL = 'https://diagram.praison.ai'
const ATTRIBUTION_TEXT = 'PraisonAI Diagram'

const ICONS = {
  play: 'M6 4l14 8-14 8V4z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  prev: 'M15 18l-6-6 6-6',
  next: 'M9 18l6-6-6-6',
  reset: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  copy: 'M9 9h10v10H9zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  check: 'M20 6L9 17l-5-5',
  download: 'M12 3v12m0 0l-4-4m4 4l4-4M4 19h16',
  expand: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  close: 'M18 6L6 18M6 6l12 12',
}

// ── Shared Constructable Stylesheet cache (strict-CSP compatible, zero inline <style>) ──
let _sharedStyleSheet = null
let _constructableSupported = null

function getSharedStyleSheet() {
  if (_sharedStyleSheet) return _sharedStyleSheet
  if (_constructableSupported === false) return null
  try {
    if (typeof CSSStyleSheet !== 'undefined' && typeof CSSStyleSheet.prototype.replaceSync === 'function') {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(ELEMENT_CSS)
      _sharedStyleSheet = sheet
      _constructableSupported = true
      return _sharedStyleSheet
    }
  } catch {
    // Legacy browser / non-constructable environment fallback
  }
  _constructableSupported = false
  return null
}

// ── Shared live theme observer for all mounted <praisonai-diagram theme="auto"> elements ──
const _mountedElements = new Set()
let _themeMutationObserver = null
let _themeMediaQuery = null
let _themeMediaHandler = null

function _notifyAutoThemeElements() {
  for (const instance of _mountedElements) {
    const attr = (instance.getAttribute?.('theme') || 'auto').toLowerCase()
    if (attr === 'auto') {
      instance._syncThemeTokens()
    }
  }
}

function _registerThemeObserver(instance) {
  _mountedElements.add(instance)
  if (_mountedElements.size > 1) return

  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.documentElement) {
    _themeMutationObserver = new MutationObserver(() => _notifyAutoThemeElements())
    _themeMutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    _themeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    _themeMediaHandler = () => _notifyAutoThemeElements()
    if (typeof _themeMediaQuery.addEventListener === 'function') {
      _themeMediaQuery.addEventListener('change', _themeMediaHandler)
    } else if (typeof _themeMediaQuery.addListener === 'function') {
      _themeMediaQuery.addListener(_themeMediaHandler)
    }
  }
}

function _unregisterThemeObserver(instance) {
  _mountedElements.delete(instance)
  if (_mountedElements.size > 0) return

  if (_themeMutationObserver) {
    _themeMutationObserver.disconnect()
    _themeMutationObserver = null
  }
  if (_themeMediaQuery && _themeMediaHandler) {
    if (typeof _themeMediaQuery.removeEventListener === 'function') {
      _themeMediaQuery.removeEventListener('change', _themeMediaHandler)
    } else if (typeof _themeMediaQuery.removeListener === 'function') {
      _themeMediaQuery.removeListener(_themeMediaHandler)
    }
    _themeMediaQuery = null
    _themeMediaHandler = null
  }
}

function el(tag, attrs = {}, text = undefined) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v))
  }
  if (text !== undefined) node.textContent = text
  return node
}

function svgEl(tag, attrs = {}, text = undefined) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v))
  }
  if (text !== undefined) node.textContent = text
  return node
}

function iconSvg(pathD) {
  const s = svgEl('svg', {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  })
  s.appendChild(svgEl('path', { d: pathD }))
  return s
}

function setIconPath(svgNode, iconKey) {
  if (!svgNode) return
  const pathNode = svgNode.querySelector('path')
  if (pathNode && ICONS[iconKey]) pathNode.setAttribute('d', ICONS[iconKey])
}

function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = el('a', { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}

/**
 * Encode an SVG string as a UTF-8 `data:image/svg+xml` URI so offscreen
 * canvas rasterization works under strict `img-src 'self' data:` CSP without `blob:`.
 */
export function svgToDataUri(svgString) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svgString))}`
}

function downloadPngFromSvg(filename, svgString, width, height) {
  const img = new Image()
  const dataUri = svgToDataUri(svgString)
  img.onload = () => {
    const scale = 2
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0, width, height)
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          if (!blob) return
          const pngUrl = URL.createObjectURL(blob)
          const a = el('a', { href: pngUrl, download: filename })
          a.click()
          setTimeout(() => URL.revokeObjectURL(pngUrl), 500)
        }, 'image/png')
      } else {
        const a = el('a', { href: canvas.toDataURL('image/png'), download: filename })
        a.click()
      }
    }
  }
  img.src = dataUri
}

function buildPacket(d, cls, keyPoints, begin = undefined) {
  const isBack = cls === 'back' || cls === 'backR' || cls === 'backBi'
  const isOk = cls === 'flowOk' || cls === 'flowOkR' || cls === 'flowOkBi'
  const pktClass = isBack ? 'pv-packet back' : isOk ? 'pv-packet ok' : 'pv-packet'
  const dot = svgEl('circle', { r: 3.4, class: pktClass })
  const motion = svgEl('animateMotion', {
    dur: isBack ? '2.2s' : '1.7s',
    ...(begin ? { begin } : {}),
    repeatCount: 'indefinite',
    path: d,
    keyPoints,
    keyTimes: '0;1',
    calcMode: 'linear',
  })
  dot.appendChild(motion)
  return dot
}

function buildShapeDom(sh, glowCount, spinCenter) {
  const delay =
    sh.delayIndex !== undefined && glowCount
      ? `animation-delay:${((glowCount - 1 - sh.delayIndex) * 9.0 * 0.144).toFixed(1)}s`
      : undefined
  if (sh.kind === 'rect') {
    return svgEl('rect', { class: sh.cls, x: sh.x, y: sh.y, width: sh.w, height: sh.h, rx: sh.rx, style: delay })
  }
  if (sh.kind === 'circle') {
    const c = svgEl('circle', { class: sh.cls, cx: sh.cx, cy: sh.cy, r: sh.r, style: delay })
    if (sh.spin && spinCenter) {
      const g = svgEl('g', { class: sh.spinReverse ? 'pv-spinR' : 'pv-spin', style: `transform-origin:${spinCenter.cx}px ${spinCenter.cy}px` })
      g.appendChild(c)
      return g
    }
    return c
  }
  if (sh.kind === 'path') {
    const p = svgEl('path', { class: sh.cls, d: sh.d })
    const isBi = sh.cls === 'flowBi' || sh.cls === 'flowOkBi' || sh.cls === 'backBi' || Boolean(sh.bidirectional)
    if (
      sh.cls === 'flow' || sh.cls === 'flowR' || sh.cls === 'flowBi' ||
      sh.cls === 'flowOk' || sh.cls === 'flowOkR' || sh.cls === 'flowOkBi' ||
      sh.cls === 'back' || sh.cls === 'backR' || sh.cls === 'backBi'
    ) {
      const wrap = svgEl('g')
      wrap.appendChild(p)
      const isRev = sh.cls === 'flowR' || sh.cls === 'flowOkR' || sh.cls === 'backR'
      wrap.appendChild(buildPacket(sh.d, sh.cls, isRev ? '1;0' : '0;1'))
      if (isBi) {
        wrap.appendChild(buildPacket(sh.d, sh.cls, isRev ? '0;1' : '1;0', '-0.85s'))
      }
      return wrap
    }
    return p
  }
  if (sh.kind === 'line') return svgEl('line', { class: sh.cls, x1: sh.x1, y1: sh.y1, x2: sh.x2, y2: sh.y2 })
  if (sh.kind === 'polygon') {
    return svgEl('polygon', {
      class: sh.cls,
      points: sh.points,
      'data-arrow': sh.arrow || undefined,
    })
  }
  return svgEl(
    'text',
    {
      class: sh.cls,
      x: sh.x,
      y: sh.y,
      'text-anchor': sh.anchor,
      style: sh.fontSize ? `font-size:${sh.fontSize}px` : undefined,
    },
    sh.text,
  )
}

function findShortestPath(scene, fromId, toId) {
  if (!scene || !fromId || !toId) return null
  const nodeExists = new Set(scene.nodes.map((n) => n.id))
  if (!nodeExists.has(fromId) || !nodeExists.has(toId)) return null
  if (fromId === toId) {
    return { nodeIds: [fromId], edgeIndices: [] }
  }

  const bfs = (directed) => {
    const adj = new Map()
    for (const n of scene.nodes) adj.set(n.id, [])
    for (const e of scene.edges) {
      if (adj.has(e.from) && adj.has(e.to)) {
        adj.get(e.from).push({ next: e.to, edgeIndex: e.index })
        if (!directed || e.bidirectional || e.undirected) {
          adj.get(e.to).push({ next: e.from, edgeIndex: e.index })
        }
      }
    }
    const visited = new Set([fromId])
    const prev = new Map()
    const queue = [fromId]
    while (queue.length > 0) {
      const cur = queue.shift()
      if (cur === toId) break
      for (const step of adj.get(cur) || []) {
        if (visited.has(step.next)) continue
        visited.add(step.next)
        prev.set(step.next, { from: cur, edgeIndex: step.edgeIndex })
        queue.push(step.next)
      }
    }
    if (!visited.has(toId)) return null
    const nodeIds = []
    const edgeIndices = []
    let cur = toId
    while (cur !== undefined) {
      nodeIds.push(cur)
      const p = prev.get(cur)
      if (!p) break
      edgeIndices.push(p.edgeIndex)
      cur = p.from
    }
    nodeIds.reverse()
    edgeIndices.reverse()
    return { nodeIds, edgeIndices }
  }

  return bfs(true) || bfs(false)
}

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : class {}

export class PraisonaiDiagramElement extends BaseElement {
  static observedAttributes = ['theme', 'accent', 'frame', 'attribution', 'selected-node', 'playing']

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._rawSpec = ''
    this._scene = null
    this._error = null
    this._fallbackInfo = null
    this._selectedIdx = null
    this._hoverNodeId = null
    this._highlightedPath = null
    this._playing = false
    this._playTimer = null
    this._zoom = 1
    this._fullscreen = false
    this._copiedKey = null
    this._reflectingAttr = false
    this._dom = null
    this._fallbackStyleEl = null
    this._renderedFrameMode = null
    this._onWindowKey = (e) => {
      if (e.key === 'Escape' && this._fullscreen) {
        this._setFullscreen(false)
      }
    }
  }

  get spec() {
    return this._rawSpec
  }

  set spec(val) {
    this._rawSpec = typeof val === 'string' ? val : JSON.stringify(val, null, 2)
    this._stopPlay()
    this._selectedIdx = null
    this._hoverNodeId = null
    this._highlightedPath = null
    this._compile(val)
    this._syncReflectedAttributes()
    this._renderFull()
  }

  get scene() {
    return this._scene
  }

  get playing() {
    return this._playing
  }

  set playing(val) {
    if (val) this.play()
    else this.pause()
  }

  get selectedNode() {
    if (!this._scene || this._selectedIdx === null) return null
    if (this._scene.stepMode === 'nodes') {
      return this._scene.nodes[this._selectedIdx]?.id ?? null
    }
    const edge = this._scene.edges[this._selectedIdx]
    return edge ? edge.from : null
  }

  set selectedNode(id) {
    if (id === null || id === undefined || id === '') this.clearSelection()
    else this.select(String(id))
  }

  // ── Public Programmatic Control & External Anchor API ──

  play() {
    const total = this._totalSteps()
    if (total === 0 || this._playing) return
    this._highlightedPath = null
    this._playing = true
    if (this._selectedIdx === null) this._selectedIdx = 0
    this._playTimer = setInterval(() => {
      const t = this._totalSteps()
      if (t === 0) {
        this.pause()
        return
      }
      this._selectedIdx = this._selectedIdx === null ? 0 : (this._selectedIdx + 1) % t
      this._syncReflectedAttributes()
      this._emitSelect()
      this._patchState()
    }, PLAY_INTERVAL_MS)
    this._syncReflectedAttributes()
    this._emitSelect()
    this._patchState()
  }

  pause() {
    if (!this._playing && !this._playTimer) return
    this._stopPlay()
    this._syncReflectedAttributes()
    this._patchState()
  }

  step(delta = 1) {
    const total = this._totalSteps()
    if (total === 0) return
    const d = Number.isFinite(Number(delta)) && Number(delta) !== 0 ? Math.trunc(Number(delta)) : 1
    this._stopPlay()
    this._highlightedPath = null
    this._selectedIdx =
      this._selectedIdx === null
        ? (d > 0 ? 0 : total - 1)
        : ((this._selectedIdx + d) % total + total) % total
    this._syncReflectedAttributes()
    this._emitSelect()
    this._patchState()
  }

  select(nodeIdOrIndex) {
    if (nodeIdOrIndex === null || nodeIdOrIndex === undefined || nodeIdOrIndex === '') {
      this.clearSelection()
      return true
    }
    if (!this._scene) return false
    const total = this._totalSteps()
    if (total === 0) return false

    let nextIdx = -1
    if (typeof nodeIdOrIndex === 'number' && Number.isInteger(nodeIdOrIndex)) {
      if (nodeIdOrIndex >= 0 && nodeIdOrIndex < total) nextIdx = nodeIdOrIndex
    } else {
      const target = String(nodeIdOrIndex)
      if (this._scene.stepMode === 'nodes') {
        nextIdx = this._scene.nodes.findIndex((n) => n.id === target)
      } else {
        nextIdx = this._scene.edges.findIndex(
          (ed) => ed.from === target || ed.to === target || ed.actors?.includes(target),
        )
      }
    }
    if (nextIdx < 0) return false
    this._stopPlay()
    this._highlightedPath = null
    this._selectedIdx = nextIdx
    this._syncReflectedAttributes()
    this._emitSelect()
    this._patchState()
    return true
  }

  clearSelection() {
    const changed = this._selectedIdx !== null || this._highlightedPath !== null || this._playing
    this._stopPlay()
    this._selectedIdx = null
    this._highlightedPath = null
    this._syncReflectedAttributes()
    if (changed) {
      this._emitSelect()
      this._patchState()
    }
  }

  highlightPath(fromId, toId) {
    if (!fromId || !toId) {
      this._highlightedPath = null
      this._patchState()
      return { found: false, nodeIds: [], edgeIndices: [] }
    }
    const found = findShortestPath(this._scene, String(fromId), String(toId))
    if (!found) {
      this._highlightedPath = null
      this._patchState()
      return { found: false, nodeIds: [], edgeIndices: [] }
    }
    this._stopPlay()
    this._selectedIdx = null
    this._highlightedPath = {
      nodeIds: new Set(found.nodeIds),
      edgeIndices: new Set(found.edgeIndices),
    }
    this._syncReflectedAttributes()
    this._patchState()
    return { found: true, nodeIds: found.nodeIds, edgeIndices: found.edgeIndices }
  }

  getNodeRect(nodeId) {
    if (!this.shadowRoot || nodeId == null) return null
    const target = String(nodeId)
    const nodes = this.shadowRoot.querySelectorAll('[data-node-id]')
    for (const g of nodes) {
      if (g.getAttribute('data-node-id') === target) {
        return typeof g.getBoundingClientRect === 'function' ? g.getBoundingClientRect() : null
      }
    }
    return null
  }

  // ── Lifecycle ──

  connectedCallback() {
    if (!this._scene && !this._error) {
      const rawInline = this.textContent
      if (rawInline && rawInline.trim()) {
        this._rawSpec = rawInline.replace(/^\n+|\n+$/g, '')
        this._compile(this._rawSpec)
      }
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this._onWindowKey)
    }
    _registerThemeObserver(this)
    this._renderFull()

    const initialSel = this.getAttribute('selected-node')
    if (initialSel) this.select(initialSel)
    if (this.hasAttribute('playing') && this.getAttribute('playing') !== 'false') {
      this.play()
    }
  }

  disconnectedCallback() {
    this._stopPlay()
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', this._onWindowKey)
    }
    _unregisterThemeObserver(this)
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (this._reflectingAttr || oldVal === newVal || !this.isConnected) return
    if (name === 'theme' || name === 'accent') {
      this._syncThemeTokens()
      return
    }
    if (name === 'selected-node') {
      if (newVal === null || newVal === '') this.clearSelection()
      else this.select(newVal)
      return
    }
    if (name === 'playing') {
      if (newVal !== null && newVal !== 'false') this.play()
      else this.pause()
      return
    }
    this._renderFull()
  }

  // ── Internal helpers ──

  _syncReflectedAttributes() {
    if (typeof this.setAttribute !== 'function' || typeof this.removeAttribute !== 'function') return
    this._reflectingAttr = true
    try {
      if (this._playing) {
        if (!this.hasAttribute('playing')) this.setAttribute('playing', '')
      } else if (this.hasAttribute('playing')) {
        this.removeAttribute('playing')
      }
      const selNode = this.selectedNode
      if (selNode) {
        if (this.getAttribute('selected-node') !== selNode) this.setAttribute('selected-node', selNode)
      } else if (this.hasAttribute('selected-node')) {
        this.removeAttribute('selected-node')
      }
    } finally {
      this._reflectingAttr = false
    }
  }

  _effectiveFrame() {
    const attr = this.getAttribute('frame')
    if (attr !== null) return normalizeFrame(attr) ?? 'card'
    return normalizeFrame(this._scene?.frame) ?? 'card'
  }

  _showAttribution(frameMode) {
    const attr = this.getAttribute('attribution')
    if (attr !== null) {
      const parsed = normalizeAttribution(attr)
      if (parsed !== undefined) return parsed
    }
    if (typeof this._scene?.attribution === 'boolean') return this._scene.attribution
    return frameMode !== 'none'
  }

  _effectiveMode() {
    const attr = (this.getAttribute('theme') || 'auto').toLowerCase()
    if (attr === 'dark' || attr === 'light') return attr
    const rootEl = typeof document !== 'undefined' ? document.documentElement : null
    if (rootEl) {
      const dt = rootEl.dataset?.theme?.toLowerCase()
      if (dt === 'dark' || rootEl.classList?.contains('dark')) return 'dark'
      if (dt === 'light' || rootEl.classList?.contains('light')) return 'light'
    }
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light'
  }

  _themeVars(mode) {
    const accentName = (this.getAttribute('accent') || 'amber').toLowerCase()
    const preset = ACCENT_PRESETS[accentName]?.[mode] ?? {}
    const specOver = this._scene?.theme?.[mode] ?? {}
    return resolveTheme(mode, { ...preset, ...specOver })
  }

  _applyTokensToElement(target, tokens) {
    if (!target) return
    if (target.style && typeof target.style.setProperty === 'function') {
      for (const [k, v] of Object.entries(tokens)) {
        target.style.setProperty(`--v-${k}`, String(v))
      }
    } else {
      const tokenStyle = Object.entries(tokens).map(([k, v]) => `--v-${k}:${v}`).join(';')
      target.setAttribute('style', tokenStyle)
    }
  }

  _syncThemeTokens() {
    const mode = this._effectiveMode()
    const tokens = this._themeVars(mode)
    const target = this._dom?.root || this._dom?.errorBox
    if (target) this._applyTokensToElement(target, tokens)
  }

  _compile(input) {
    const parsed = parseVisualSpec(input)
    if (!parsed.ok) {
      this._scene = null
      this._error = parsed.error
      this._fallbackInfo = parsed.fallback
        ? { reason: parsed.reason || 'unsupported', source: parsed.source ?? this._rawSpec, message: parsed.error }
        : null
      if (this._fallbackInfo && typeof CustomEvent !== 'undefined' && typeof this.dispatchEvent === 'function') {
        this.dispatchEvent(new CustomEvent('diagram:fallback', { bubbles: true, composed: true, detail: this._fallbackInfo }))
      }
      return
    }
    try {
      this._scene = compileVisual(parsed.spec)
      this._error = null
      this._fallbackInfo = null
    } catch (err) {
      this._scene = null
      this._error = err instanceof Error ? err.message : String(err)
      this._fallbackInfo = null
    }
  }

  _totalSteps() {
    if (!this._scene) return 0
    return this._scene.stepMode === 'edges' ? this._scene.edges.length : this._scene.nodes.length
  }

  _stopPlay() {
    this._playing = false
    if (this._playTimer) {
      clearInterval(this._playTimer)
      this._playTimer = null
    }
  }

  _togglePlay() {
    if (this._playing) this.pause()
    else this.play()
  }

  _stepBy(delta) {
    this.step(delta)
  }

  _setFullscreen(nextVal) {
    const next = Boolean(nextVal)
    if (this._fullscreen === next) return
    const prevFrame = this._fullscreen ? 'card' : this._effectiveFrame()
    this._fullscreen = next
    const nextFrame = this._fullscreen ? 'card' : this._effectiveFrame()
    if (prevFrame !== nextFrame || !this._dom) {
      this._renderFull()
    } else {
      this._patchState()
    }
  }

  _emitSelect() {
    if (!this._scene || typeof CustomEvent === 'undefined' || typeof this.dispatchEvent !== 'function') return
    const node = this._scene.stepMode === 'nodes' && this._selectedIdx !== null ? this._scene.nodes[this._selectedIdx] : null
    const edge = this._scene.stepMode === 'edges' && this._selectedIdx !== null ? this._scene.edges[this._selectedIdx] : null
    const detail = { node, edge, stepIndex: this._selectedIdx }
    this.dispatchEvent(new CustomEvent('diagram:select', { bubbles: true, composed: true, detail }))
    this.dispatchEvent(new CustomEvent('visual:select', { bubbles: true, composed: true, detail }))
  }

  _computeFocus() {
    const nodeIds = new Set()
    const edgeIndices = new Set()
    if (!this._scene) return { active: false, nodeIds, edgeIndices }
    if (this._highlightedPath) {
      return {
        active: true,
        nodeIds: new Set(this._highlightedPath.nodeIds),
        edgeIndices: new Set(this._highlightedPath.edgeIndices),
      }
    }
    const activeEdge = this._scene.stepMode === 'edges' && this._selectedIdx !== null ? this._scene.edges[this._selectedIdx] : null
    if (activeEdge) {
      if (Array.isArray(activeEdge.actors)) activeEdge.actors.forEach((id) => nodeIds.add(id))
      nodeIds.add(activeEdge.from)
      nodeIds.add(activeEdge.to)
      edgeIndices.add(activeEdge.index)
      return { active: true, nodeIds, edgeIndices }
    }
    const activeNode =
      (this._scene.stepMode === 'nodes' && this._selectedIdx !== null ? this._scene.nodes[this._selectedIdx] : null) ??
      (this._hoverNodeId ? this._scene.nodes.find((n) => n.id === this._hoverNodeId) : null)
    if (activeNode) {
      nodeIds.add(activeNode.id)
      activeNode.connectedNodeIds.forEach((id) => nodeIds.add(id))
      activeNode.connectedEdgeIndices.forEach((ei) => edgeIndices.add(ei))
      return { active: true, nodeIds, edgeIndices }
    }
    return { active: false, nodeIds, edgeIndices }
  }

  _applyFocusStates() {
    const svg = this._dom?.svg || this.shadowRoot?.querySelector('.pv-svg')
    if (!svg) return
    const focus = this._computeFocus()
    if (focus.active) svg.setAttribute('data-has-focus', 'true')
    else svg.removeAttribute('data-has-focus')
    svg.querySelectorAll('[data-node-id]').forEach((g) => {
      const id = g.getAttribute('data-node-id')
      if (!focus.active) g.removeAttribute('data-state')
      else g.setAttribute('data-state', focus.nodeIds.has(id) ? 'active' : 'dim')
    })
    svg.querySelectorAll('[data-edge-index]').forEach((g) => {
      const idx = Number(g.getAttribute('data-edge-index'))
      if (!focus.active) g.removeAttribute('data-state')
      else g.setAttribute('data-state', focus.edgeIndices.has(idx) ? 'active' : 'dim')
    })
  }

  _copy(key, text, btnEl = null) {
    navigator.clipboard?.writeText(text).then(() => {
      this._copiedKey = key
      this._patchCopyFeedback(key, btnEl, true)
      setTimeout(() => {
        if (this._copiedKey === key) {
          this._copiedKey = null
          this._patchCopyFeedback(key, btnEl, false)
        }
      }, 1300)
    }, () => undefined)
  }

  _patchCopyFeedback(key, btnEl, copied) {
    const iconKey = copied ? 'check' : 'copy'
    if (btnEl) {
      setIconPath(btnEl.querySelector('svg'), iconKey)
      const labelSpan = btnEl.querySelector('span')
      if (labelSpan && key === 'spec' && this._dom?.errorBox) {
        labelSpan.textContent = copied ? 'Copied' : 'Copy'
      }
      return
    }
    if (key === 'spec' && this._dom?.copyIcon) {
      setIconPath(this._dom.copyIcon, iconKey)
    }
  }

  _attachStyles() {
    const sr = this.shadowRoot
    if (!sr) return false
    const sheet = getSharedStyleSheet()
    if (sheet && 'adoptedStyleSheets' in sr) {
      if (!sr.adoptedStyleSheets.includes(sheet)) {
        sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet]
      }
      return true
    }
    return false
  }

  _clearContentChildren(sr) {
    while (sr.firstChild) {
      sr.removeChild(sr.firstChild)
    }
  }

  _buildFooterContent() {
    const scene = this._scene
    if (!scene) return null
    const total = this._totalSteps()
    const frameMode = this._fullscreen ? 'card' : this._effectiveFrame()
    const showAttribution = this._showAttribution(frameMode)

    const activeNode = scene.stepMode === 'nodes' && this._selectedIdx !== null ? scene.nodes[this._selectedIdx] : null
    const activeEdge = scene.stepMode === 'edges' && this._selectedIdx !== null ? scene.edges[this._selectedIdx] : null

    if (activeNode || activeEdge) {
      const insp = el('div', { class: 'pv-inspector', part: 'inspector', 'data-inspector': 'open' })
      const head = el('div', { class: 'pv-inspector-head' })
      const titleGroup = el('div', { class: 'pv-meta' })
      let titleText
      if (activeNode) {
        titleText = `${String(activeNode.index + 1).padStart(2, '0')} · ${activeNode.title}`
      } else if (activeEdge.kind === 'note') {
        const who = (activeEdge.actors || [activeEdge.from]).join(', ')
        titleText = `Step ${String(activeEdge.index + 1).padStart(2, '0')} · Note ${activeEdge.position === 'over' ? 'over' : `${activeEdge.position} of`} ${who}`
      } else {
        const arrowGlyph = activeEdge.bidirectional ? '↔' : '→'
        titleText = `Step ${String(activeEdge.index + 1).padStart(2, '0')} · ${activeEdge.from} ${arrowGlyph} ${activeEdge.to}${activeEdge.label ? `: ${activeEdge.label}` : ''}`
      }
      titleGroup.appendChild(el('span', { class: 'pv-inspector-title' }, titleText))
      const badgeLabel = activeNode?.badge || activeNode?.status || activeEdge?.status
      if (badgeLabel) {
        const statusAttr = activeNode?.status || activeEdge?.status || undefined
        titleGroup.appendChild(
          el('span', { class: 'pv-inspector-badge', 'data-status': statusAttr }, String(badgeLabel)),
        )
      }
      head.appendChild(titleGroup)

      const closeBtn = el('button', { type: 'button', class: 'pv-btn', 'aria-label': 'Close inspector' })
      closeBtn.appendChild(iconSvg(ICONS.close))
      closeBtn.addEventListener('click', () => this.clearSelection())
      head.appendChild(closeBtn)
      insp.appendChild(head)

      const desc = activeNode?.description || activeEdge?.description || activeNode?.note
      if (desc) insp.appendChild(el('p', { class: 'pv-inspector-desc' }, desc))
      if (activeNode?.detail) {
        const p = el('p', { class: 'pv-inspector-desc' })
        p.appendChild(el('code', {}, activeNode.detail))
        insp.appendChild(p)
      }
      const codeText = activeNode?.code || activeEdge?.code
      if (codeText) {
        const codeWrap = el('div', { class: 'pv-code' })
        const pre = el('pre')
        pre.appendChild(el('code', {}, codeText))
        codeWrap.appendChild(pre)
        const cBtn = el('button', { type: 'button', class: 'pv-btn', 'aria-label': 'Copy snippet' })
        cBtn.appendChild(iconSvg(this._copiedKey === 'code' ? ICONS.check : ICONS.copy))
        cBtn.addEventListener('click', () => this._copy('code', codeText, cBtn))
        codeWrap.appendChild(cBtn)
        insp.appendChild(codeWrap)
      }
      if (activeNode?.href) {
        const external = /^https?:\/\//i.test(activeNode.href)
        const link = el('a', {
          class: 'pv-link',
          href: activeNode.href,
          target: external ? '_blank' : undefined,
          rel: external ? 'noopener noreferrer nofollow' : undefined,
        }, 'Open reference →')
        insp.appendChild(link)
      }
      return insp
    }

    if (total > 0 && frameMode === 'card') {
      const hint = el('div', { class: 'pv-hint', part: 'hint' })
      hint.appendChild(el('span', {}, 'Click any element to inspect · Use Play or ← / → to step through'))
      const meta = el('span', { class: 'pv-meta' })
      meta.appendChild(el('span', {}, `${scene.nodes.length} nodes${scene.edges.length ? ` · ${scene.edges.length} flows` : ''}`))
      if (showAttribution) {
        meta.appendChild(el('span', { 'aria-hidden': 'true' }, '·'))
        meta.appendChild(el('a', { class: 'pv-attr', href: ATTRIBUTION_URL, target: '_blank', rel: 'noopener noreferrer' }, ATTRIBUTION_TEXT))
      }
      hint.appendChild(meta)
      return hint
    }

    return null
  }

  /**
   * Incremental DOM patch: updates focus states, toolbar labels/counters/icons,
   * zoom width, fullscreen state, and inspector footer WITHOUT wiping or recreating
   * the Shadow DOM or `<svg>` (preserving SMIL animations and keyboard focus).
   */
  _patchState() {
    if (!this._dom || !this._scene) {
      this._renderFull()
      return
    }
    const {
      scrim, root, playBtn, playIcon, playLabel, counterEl, resetBtn,
      zoomResetBtn, fullscreenBtn, fullscreenIcon, canvas, footerSlot,
    } = this._dom
    const total = this._totalSteps()

    if (scrim) scrim.hidden = !this._fullscreen

    if (this._fullscreen) root.setAttribute('data-fullscreen', 'true')
    else root.removeAttribute('data-fullscreen')

    if (this._playing) root.setAttribute('data-playing', 'true')
    else root.removeAttribute('data-playing')

    if (playBtn) {
      playBtn.setAttribute('aria-pressed', String(this._playing))
      const label = this._playing ? 'Pause walkthrough' : 'Play walkthrough'
      playBtn.setAttribute('aria-label', label)
      playBtn.setAttribute('title', label)
      setIconPath(playIcon, this._playing ? 'pause' : 'play')
      if (playLabel) playLabel.textContent = this._playing ? 'Pause' : 'Play'
    }

    if (counterEl) {
      counterEl.textContent = `${this._selectedIdx !== null ? this._selectedIdx + 1 : 0}/${total}`
    }

    if (resetBtn) {
      resetBtn.hidden = this._selectedIdx === null && !this._highlightedPath
    }

    if (zoomResetBtn) {
      const span = zoomResetBtn.querySelector('span')
      if (span) span.textContent = `${Math.round(this._zoom * 100)}%`
    }

    if (canvas) {
      canvas.setAttribute(
        'style',
        `width:${Math.round(this._zoom * 100)}%;${this._zoom === 1 ? `max-width:${this._scene.width}px;` : ''}`,
      )
    }

    if (fullscreenBtn) {
      const fLabel = this._fullscreen ? 'Exit fullscreen' : 'Fullscreen'
      fullscreenBtn.setAttribute('aria-label', fLabel)
      fullscreenBtn.setAttribute('title', fLabel)
      setIconPath(fullscreenIcon, this._fullscreen ? 'close' : 'expand')
    }

    this._applyFocusStates()

    if (footerSlot) {
      while (footerSlot.firstChild) footerSlot.removeChild(footerSlot.firstChild)
      const nextFooter = this._buildFooterContent()
      if (nextFooter) footerSlot.appendChild(nextFooter)
    }
  }

  /** Compatibility alias for internal callers/tests. */
  _render() {
    this._renderFull()
  }

  /** Full structural render (initial mount, spec change, or frame/attribution change). */
  _renderFull() {
    const sr = this.shadowRoot
    if (!sr) return
    this._clearContentChildren(sr)

    const usedAdopted = this._attachStyles()
    if (!usedAdopted) {
      if (!this._fallbackStyleEl) {
        this._fallbackStyleEl = el('style', {}, ELEMENT_CSS)
      }
      sr.appendChild(this._fallbackStyleEl)
    }

    const mode = this._effectiveMode()
    const tokens = this._themeVars(mode)

    if (this._error || !this._scene) {
      const box = el('div', {
        class: 'pv-error',
        part: 'error',
        role: this._fallbackInfo ? 'region' : 'alert',
        'data-diagram-state': this._fallbackInfo ? 'fallback' : 'error',
        'aria-label': this._fallbackInfo ? 'Original Mermaid source' : 'Diagram spec error',
      })
      this._applyTokensToElement(box, tokens)
      const head = el('div', { class: 'pv-inspector-head' })
      head.appendChild(
        el(
          'p',
          { class: 'pv-error-title' },
          this._fallbackInfo ? 'Mermaid diagram (standalone source fallback)' : 'Diagram spec error',
        ),
      )
      if (this._rawSpec) {
        const cBtn = el('button', { type: 'button', class: 'pv-btn', 'aria-label': 'Copy original source' })
        cBtn.appendChild(iconSvg(this._copiedKey === 'spec' ? ICONS.check : ICONS.copy))
        cBtn.appendChild(el('span', {}, this._copiedKey === 'spec' ? 'Copied' : 'Copy'))
        cBtn.addEventListener('click', () => this._copy('spec', this._rawSpec, cBtn))
        head.appendChild(cBtn)
      }
      box.appendChild(head)
      box.appendChild(el('div', {}, this._error || 'No diagram spec provided.'))
      if (this._fallbackInfo && this._fallbackInfo.source) {
        const pre = el('pre', { class: 'pv-fallback-source' })
        pre.appendChild(el('code', {}, this._fallbackInfo.source))
        box.appendChild(pre)
      }
      sr.appendChild(box)
      this._dom = { errorBox: box }
      this._renderedFrameMode = null
      return
    }

    const scene = this._scene
    const total = this._totalSteps()
    const frameMode = this._fullscreen ? 'card' : this._effectiveFrame()
    const showAttribution = this._showAttribution(frameMode)
    this._renderedFrameMode = frameMode

    const scrim = el('div', { class: 'pv-scrim' })
    scrim.hidden = !this._fullscreen
    scrim.addEventListener('click', () => this._setFullscreen(false))
    sr.appendChild(scrim)

    const root = el('div', {
      class: 'pv-root',
      part: 'root',
      'data-frame': frameMode,
      'data-fullscreen': this._fullscreen ? 'true' : undefined,
      'data-playing': this._playing ? 'true' : undefined,
      'data-visual-type': scene.type,
      'data-diagram-type': scene.type,
    })
    this._applyTokensToElement(root, tokens)

    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); this.step(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.step(-1) }
      else if (e.key === 'Home' && total > 0) { e.preventDefault(); this.select(0) }
      else if (e.key === 'End' && total > 0) { e.preventDefault(); this.select(total - 1) }
      else if (e.key === 'Escape' && !this._fullscreen && (this._selectedIdx !== null || this._highlightedPath)) {
        this.clearSelection()
      }
    })

    let playBtn = null
    let playIcon = null
    let playLabel = null
    let counterEl = null
    let resetBtn = null
    let zoomResetBtn = null
    let copyIcon = null
    let fullscreenBtn = null
    let fullscreenIcon = null

    // Toolbar (full bar in `card`, compact floating hover bar in `minimal`, omitted in `none`)
    if (frameMode !== 'none') {
      const bar = el('div', { class: frameMode === 'minimal' ? 'pv-bar pv-bar-floating' : 'pv-bar', part: 'toolbar' })
      if (frameMode === 'card') {
        const titleWrap = el('div', { class: 'pv-title' })
        titleWrap.appendChild(el('span', { class: 'pv-kind' }, scene.type))
        if (scene.eyebrow) {
          titleWrap.appendChild(el('span', { class: 'pv-label', title: scene.label }, scene.eyebrow))
        }
        bar.appendChild(titleWrap)
      }

      const actions = el('div', { class: 'pv-actions' })
      const addBtn = (label, iconKey, onClick, extra = {}, textLabel = undefined) => {
        const b = el('button', { type: 'button', class: 'pv-btn', 'aria-label': label, title: label, ...extra })
        let ic = null
        if (iconKey) {
          ic = iconSvg(ICONS[iconKey])
          b.appendChild(ic)
        }
        let sp = null
        if (textLabel !== undefined) {
          sp = el('span', {}, textLabel)
          b.appendChild(sp)
        }
        b.addEventListener('click', onClick)
        actions.appendChild(b)
        return { btn: b, icon: ic, span: sp }
      }

      if (total > 1) {
        const p = addBtn(
          this._playing ? 'Pause walkthrough' : 'Play walkthrough',
          this._playing ? 'pause' : 'play',
          () => this._togglePlay(),
          { 'aria-pressed': String(this._playing) },
          frameMode === 'card' ? (this._playing ? 'Pause' : 'Play') : undefined,
        )
        playBtn = p.btn
        playIcon = p.icon
        playLabel = p.span

        addBtn('Previous step', 'prev', () => this.step(-1))
        counterEl = el('span', { class: 'pv-counter' }, `${this._selectedIdx !== null ? this._selectedIdx + 1 : 0}/${total}`)
        actions.appendChild(counterEl)
        addBtn('Next step', 'next', () => this.step(1))

        const r = addBtn('Reset selection', 'reset', () => this.clearSelection())
        resetBtn = r.btn
        resetBtn.hidden = this._selectedIdx === null && !this._highlightedPath

        actions.appendChild(el('span', { class: 'pv-sep', 'aria-hidden': 'true' }))
      }

      if (frameMode === 'card') {
        addBtn('Zoom out', null, () => {
          this._zoom = Math.max(0.6, Math.round((this._zoom - 0.15) * 100) / 100)
          this._patchState()
        }, {}, '−')
        const zr = addBtn('Reset zoom', null, () => {
          this._zoom = 1
          this._patchState()
        }, {}, `${Math.round(this._zoom * 100)}%`)
        zoomResetBtn = zr.btn
        addBtn('Zoom in', null, () => {
          this._zoom = Math.min(2, Math.round((this._zoom + 0.15) * 100) / 100)
          this._patchState()
        }, {}, '+')
        actions.appendChild(el('span', { class: 'pv-sep', 'aria-hidden': 'true' }))
      }

      const cp = addBtn('Copy source', this._copiedKey === 'spec' ? 'check' : 'copy', () => this._copy('spec', this._rawSpec))
      copyIcon = cp.icon

      addBtn('Download animated SVG', 'download', () => {
        const curMode = this._effectiveMode()
        const curTokens = this._themeVars(curMode)
        const slug = (scene.eyebrow || scene.type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'
        downloadFile(`${slug}-${curMode}.svg`, sceneToSvg(scene, curMode, curTokens), 'image/svg+xml')
      }, {}, frameMode === 'card' ? 'SVG' : undefined)

      if (frameMode === 'card') {
        addBtn('Download 2x PNG', null, () => {
          const curMode = this._effectiveMode()
          const curTokens = this._themeVars(curMode)
          const slug = (scene.eyebrow || scene.type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'
          downloadPngFromSvg(`${slug}-${curMode}.png`, sceneToSvg(scene, curMode, curTokens), scene.width, scene.height)
        }, {}, 'PNG')
      }

      const fs = addBtn(
        this._fullscreen ? 'Exit fullscreen' : 'Fullscreen',
        this._fullscreen ? 'close' : 'expand',
        () => this._setFullscreen(!this._fullscreen),
      )
      fullscreenBtn = fs.btn
      fullscreenIcon = fs.icon

      bar.appendChild(actions)
      root.appendChild(bar)
    }

    // Stage + SVG (with smooth click-drag panning)
    const stage = el('div', { class: 'pv-stage', part: 'stage' })
    let panStart = null
    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target?.closest?.('[data-interactive="true"]')) return
      panStart = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop }
      stage.setAttribute('data-panning', 'true')
      stage.setPointerCapture?.(e.pointerId)
    })
    stage.addEventListener('pointermove', (e) => {
      if (!panStart) return
      stage.scrollLeft = panStart.left - (e.clientX - panStart.x)
      stage.scrollTop = panStart.top - (e.clientY - panStart.y)
    })
    const endPan = () => { panStart = null; stage.removeAttribute('data-panning') }
    stage.addEventListener('pointerup', endPan)
    stage.addEventListener('pointercancel', endPan)

    const canvas = el('div', {
      class: 'pv-canvas',
      style: `width:${Math.round(this._zoom * 100)}%;${this._zoom === 1 ? `max-width:${scene.width}px;` : ''}`,
    })
    const focus = this._computeFocus()
    const svg = svgEl('svg', {
      class: 'pv-svg',
      part: 'svg',
      viewBox: `0 0 ${scene.width} ${scene.height}`,
      role: 'img',
      'aria-label': scene.label,
      'data-has-focus': focus.active ? 'true' : undefined,
    })

    const bgShapes = []
    const byEdge = new Map()
    const byNode = new Map()
    for (const sh of scene.shapes) {
      if (sh.edgeIndex !== undefined) {
        if (!byEdge.has(sh.edgeIndex)) byEdge.set(sh.edgeIndex, [])
        byEdge.get(sh.edgeIndex).push(sh)
      } else if (sh.nodeId !== undefined) {
        if (!byNode.has(sh.nodeId)) byNode.set(sh.nodeId, [])
        byNode.get(sh.nodeId).push(sh)
      } else {
        bgShapes.push(sh)
      }
    }

    for (const sh of bgShapes) svg.appendChild(buildShapeDom(sh, scene.glowCount, scene.spinCenter))

    for (const edge of scene.edges) {
      const shapes = byEdge.get(edge.index)
      if (!shapes?.length) continue
      const isStep = scene.stepMode === 'edges'
      const edgeAria = edge.kind === 'note'
        ? `Step ${edge.index + 1}: Note ${edge.position === 'over' ? 'over' : `${edge.position} of`} ${(edge.actors || [edge.from]).join(', ')}: ${edge.label ?? ''}`.trim()
        : `Step ${edge.index + 1}: ${edge.from} ${edge.bidirectional ? 'and' : 'to'} ${edge.to} ${edge.label ?? ''}`.trim()
      const g = svgEl('g', {
        'data-edge-index': edge.index,
        'data-edge-kind': edge.kind || 'edge',
        'data-edge-status': edge.status || undefined,
        'data-bidirectional': edge.bidirectional ? 'true' : undefined,
        'data-state': focus.active ? (focus.edgeIndices.has(edge.index) ? 'active' : 'dim') : undefined,
        'data-interactive': isStep ? 'true' : undefined,
        tabindex: isStep ? 0 : undefined,
        role: isStep ? 'button' : undefined,
        'aria-label': isStep ? edgeAria : undefined,
      })
      shapes.forEach((sh) => g.appendChild(buildShapeDom(sh, scene.glowCount, scene.spinCenter)))
      if (isStep) {
        const select = () => {
          if (this._selectedIdx === edge.index) this.clearSelection()
          else this.select(edge.index)
        }
        g.addEventListener('click', select)
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select() } })
      }
      svg.appendChild(g)
    }

    for (const node of scene.nodes) {
      const shapes = byNode.get(node.id)
      if (!shapes?.length) continue
      const g = svgEl('g', {
        'data-node-id': node.id,
        'data-node-status': node.status || undefined,
        'data-state': focus.active ? (focus.nodeIds.has(node.id) ? 'active' : 'dim') : undefined,
        'data-interactive': 'true',
        tabindex: 0,
        role: 'button',
        'aria-label': `${node.title}${node.badge ? ` [${node.badge}]` : ''}${node.note ? `: ${node.note}` : ''}`,
      })
      shapes.forEach((sh) => g.appendChild(buildShapeDom(sh, scene.glowCount, scene.spinCenter)))
      g.addEventListener('mouseenter', () => {
        this._hoverNodeId = node.id
        this._applyFocusStates()
      })
      g.addEventListener('mouseleave', () => {
        if (this._hoverNodeId === node.id) {
          this._hoverNodeId = null
          this._applyFocusStates()
        }
      })
      const select = () => {
        if (scene.stepMode === 'nodes') {
          if (this._selectedIdx === node.index) this.clearSelection()
          else this.select(node.index)
        } else {
          const first = scene.edges.findIndex((ed) => ed.from === node.id || ed.to === node.id || ed.actors?.includes(node.id))
          if (first >= 0) this.select(first)
        }
      }
      g.addEventListener('click', select)
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select() } })
      svg.appendChild(g)
    }

    canvas.appendChild(svg)
    stage.appendChild(canvas)
    root.appendChild(stage)

    // Persistent footer slot so inspector/hint updates never touch toolbar or SVG
    const footerSlot = el('div', { class: 'pv-footer-slot' })
    const initialFooter = this._buildFooterContent()
    if (initialFooter) footerSlot.appendChild(initialFooter)
    root.appendChild(footerSlot)

    if (showAttribution && frameMode !== 'card') {
      root.appendChild(el('a', { class: 'pv-attr pv-attr-corner', href: ATTRIBUTION_URL, target: '_blank', rel: 'noopener noreferrer' }, ATTRIBUTION_TEXT))
    }

    sr.appendChild(root)
    this._dom = {
      scrim,
      root,
      playBtn,
      playIcon,
      playLabel,
      counterEl,
      resetBtn,
      zoomResetBtn,
      copyIcon,
      fullscreenBtn,
      fullscreenIcon,
      canvas,
      svg,
      footerSlot,
    }

    // Start SMIL <animateMotion> packets once when SVG is mounted (Blink freezes dynamic Shadow DOM SMIL otherwise)
    const startPackets = () => {
      if (!svg.isConnected) return
      svg.querySelectorAll('animateMotion').forEach((am) => {
        try {
          if (typeof am.beginElement === 'function') am.beginElement()
        } catch {
          // jsdom / non-SMIL environments
        }
      })
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(startPackets)
    else startPackets()
  }
}

/** Distinct subclasses so browsers allow registering primary + alias tags in the same document. */
export class AiDiagramElement extends PraisonaiDiagramElement {}
export class PraisonaiVisualElement extends PraisonaiDiagramElement {}

export function defineDiagramElements() {
  if (typeof customElements === 'undefined') return
  if (!customElements.get('praisonai-diagram')) {
    customElements.define('praisonai-diagram', PraisonaiDiagramElement)
  }
  if (!customElements.get('ai-diagram')) {
    customElements.define('ai-diagram', AiDiagramElement)
  }
  if (!customElements.get('praisonai-visual')) {
    customElements.define('praisonai-visual', PraisonaiVisualElement)
  }
}

/** Compatibility helper to register a custom tag using a fresh subclass. */
export function defineVisualElement(tagName = 'praisonai-visual') {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return
  if (tagName === 'praisonai-diagram') {
    customElements.define(tagName, PraisonaiDiagramElement)
  } else if (tagName === 'ai-diagram') {
    customElements.define(tagName, AiDiagramElement)
  } else if (tagName === 'praisonai-visual') {
    customElements.define(tagName, PraisonaiVisualElement)
  } else {
    class CustomDiagramAlias extends PraisonaiDiagramElement {}
    customElements.define(tagName, CustomDiagramAlias)
  }
}

defineDiagramElements()
