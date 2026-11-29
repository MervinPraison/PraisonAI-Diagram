/**
 * Standalone Shadow-DOM Web Component: <praisonai-diagram>
 * (with compatibility aliases <ai-diagram> and <praisonai-visual>).
 *
 * Works in any HTML page, static docs site, or framework (React/Vue/Astro) with
 * zero dependencies. Renders interactive animated diagrams using pure DOM APIs
 * (zero innerHTML for untrusted content).
 *
 * Attributes:
 *   theme="light | dark | auto"
 *   accent="amber | indigo | teal | rose"
 *
 * Properties:
 *   el.spec = yamlOrMermaidStringOrObject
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

function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = el('a', { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}

function downloadPngFromSvg(filename, svgString, width, height) {
  const img = new Image()
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)
  img.onload = () => {
    const scale = 2
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob((blob) => {
        if (!blob) return
        const pngUrl = URL.createObjectURL(blob)
        const a = el('a', { href: pngUrl, download: filename })
        a.click()
        setTimeout(() => URL.revokeObjectURL(pngUrl), 500)
      }, 'image/png')
    }
    URL.revokeObjectURL(url)
  }
  img.onerror = () => URL.revokeObjectURL(url)
  img.src = url
}

function buildPacket(d, cls, keyPoints, begin = undefined) {
  const isBack = cls === 'back' || cls === 'backR' || cls === 'backBi'
  const dot = svgEl('circle', { r: 3.4, class: isBack ? 'pv-packet back' : 'pv-packet' })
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
    const isBi = sh.cls === 'flowBi' || sh.cls === 'backBi' || Boolean(sh.bidirectional)
    if (sh.cls === 'flow' || sh.cls === 'flowR' || sh.cls === 'flowBi' || sh.cls === 'back' || sh.cls === 'backR' || sh.cls === 'backBi') {
      const wrap = svgEl('g')
      wrap.appendChild(p)
      const isRev = sh.cls === 'flowR' || sh.cls === 'backR'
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

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : class {}

export class PraisonaiDiagramElement extends BaseElement {
  static observedAttributes = ['theme', 'accent', 'frame', 'attribution']

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this._rawSpec = ''
    this._scene = null
    this._error = null
    this._fallbackInfo = null
    this._selectedIdx = null
    this._hoverNodeId = null
    this._playing = false
    this._playTimer = null
    this._zoom = 1
    this._fullscreen = false
    this._copiedKey = null
    this._onWindowKey = (e) => {
      if (e.key === 'Escape' && this._fullscreen) {
        this._fullscreen = false
        this._render()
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
    this._compile(val)
    this._render()
  }

  connectedCallback() {
    if (!this._scene && !this._error) {
      const rawInline = this.textContent
      if (rawInline && rawInline.trim()) {
        this._rawSpec = rawInline.replace(/^\n+|\n+$/g, '')
        this._compile(this._rawSpec)
      }
    }
    window.addEventListener('keydown', this._onWindowKey)
    this._render()
  }

  disconnectedCallback() {
    this._stopPlay()
    window.removeEventListener('keydown', this._onWindowKey)
  }

  attributeChangedCallback() {
    if (this.isConnected) this._render()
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
    if (document.documentElement.classList.contains('dark') || document.documentElement.dataset.theme === 'dark') {
      return 'dark'
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  _themeVars(mode) {
    const accentName = (this.getAttribute('accent') || 'amber').toLowerCase()
    const preset = ACCENT_PRESETS[accentName]?.[mode] ?? {}
    const specOver = this._scene?.theme?.[mode] ?? {}
    return resolveTheme(mode, { ...preset, ...specOver })
  }

  _compile(input) {
    const parsed = parseVisualSpec(input)
    if (!parsed.ok) {
      this._scene = null
      this._error = parsed.error
      this._fallbackInfo = parsed.fallback
        ? { reason: parsed.reason || 'unsupported', source: parsed.source ?? this._rawSpec, message: parsed.error }
        : null
      if (this._fallbackInfo && typeof CustomEvent !== 'undefined') {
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
    const total = this._totalSteps()
    if (total === 0) return
    if (this._playing) {
      this._stopPlay()
      this._render()
      return
    }
    this._playing = true
    if (this._selectedIdx === null) this._selectedIdx = 0
    this._playTimer = setInterval(() => {
      this._selectedIdx = this._selectedIdx === null ? 0 : (this._selectedIdx + 1) % total
      this._emitSelect()
      this._render()
    }, PLAY_INTERVAL_MS)
    this._emitSelect()
    this._render()
  }

  _stepBy(delta) {
    const total = this._totalSteps()
    if (total === 0) return
    this._stopPlay()
    this._selectedIdx = this._selectedIdx === null ? (delta > 0 ? 0 : total - 1) : (this._selectedIdx + delta + total) % total
    this._emitSelect()
    this._render()
  }

  _emitSelect() {
    if (!this._scene) return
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
    const svg = this.shadowRoot.querySelector('.pv-svg')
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

  _copy(key, text) {
    navigator.clipboard?.writeText(text).then(() => {
      this._copiedKey = key
      this._render()
      setTimeout(() => {
        if (this._copiedKey === key) {
          this._copiedKey = null
          this._render()
        }
      }, 1300)
    }, () => undefined)
  }

  _render() {
    const sr = this.shadowRoot
    sr.textContent = ''
    const mode = this._effectiveMode()
    const tokens = this._themeVars(mode)
    const styleEl = el('style', {}, ELEMENT_CSS)
    sr.appendChild(styleEl)

    const tokenStyle = Object.entries(tokens)
      .map(([k, v]) => `--v-${k}:${v}`)
      .join(';')

    if (this._error || !this._scene) {
      const box = el('div', {
        class: 'pv-error',
        style: tokenStyle,
        role: this._fallbackInfo ? 'region' : 'alert',
        'data-diagram-state': this._fallbackInfo ? 'fallback' : 'error',
        'aria-label': this._fallbackInfo ? 'Original Mermaid source' : 'Diagram spec error',
      })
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
        cBtn.addEventListener('click', () => this._copy('spec', this._rawSpec))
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
      return
    }

    const scene = this._scene
    const total = this._totalSteps()
    const frameMode = this._fullscreen ? 'card' : this._effectiveFrame()
    const showAttribution = this._showAttribution(frameMode)

    if (this._fullscreen) {
      const scrim = el('div', { class: 'pv-scrim' })
      scrim.addEventListener('click', () => { this._fullscreen = false; this._render() })
      sr.appendChild(scrim)
    }

    const root = el('div', {
      class: 'pv-root',
      style: tokenStyle,
      'data-frame': frameMode,
      'data-fullscreen': this._fullscreen ? 'true' : undefined,
      'data-playing': this._playing ? 'true' : undefined,
      'data-visual-type': scene.type,
      'data-diagram-type': scene.type,
    })

    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); this._stepBy(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this._stepBy(-1) }
      else if (e.key === 'Home' && total > 0) { e.preventDefault(); this._stopPlay(); this._selectedIdx = 0; this._emitSelect(); this._render() }
      else if (e.key === 'End' && total > 0) { e.preventDefault(); this._stopPlay(); this._selectedIdx = total - 1; this._emitSelect(); this._render() }
      else if (e.key === 'Escape' && !this._fullscreen && this._selectedIdx !== null) { this._stopPlay(); this._selectedIdx = null; this._render() }
    })

    // Toolbar (full bar in `card`, compact floating hover bar in `minimal`, omitted in `none`)
    if (frameMode !== 'none') {
      const bar = el('div', { class: frameMode === 'minimal' ? 'pv-bar pv-bar-floating' : 'pv-bar' })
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
        if (iconKey) b.appendChild(iconSvg(ICONS[iconKey]))
        if (textLabel) b.appendChild(el('span', {}, textLabel))
        b.addEventListener('click', onClick)
        actions.appendChild(b)
        return b
      }

      if (total > 1) {
        addBtn(this._playing ? 'Pause walkthrough' : 'Play walkthrough', this._playing ? 'pause' : 'play', () => this._togglePlay(), { 'aria-pressed': String(this._playing) }, frameMode === 'card' ? (this._playing ? 'Pause' : 'Play') : undefined)
        addBtn('Previous step', 'prev', () => this._stepBy(-1))
        actions.appendChild(el('span', { class: 'pv-counter' }, `${this._selectedIdx !== null ? this._selectedIdx + 1 : 0}/${total}`))
        addBtn('Next step', 'next', () => this._stepBy(1))
        if (this._selectedIdx !== null) {
          addBtn('Reset selection', 'reset', () => { this._stopPlay(); this._selectedIdx = null; this._render() })
        }
        actions.appendChild(el('span', { class: 'pv-sep', 'aria-hidden': 'true' }))
      }

      if (frameMode === 'card') {
        addBtn('Zoom out', null, () => { this._zoom = Math.max(0.6, Math.round((this._zoom - 0.15) * 100) / 100); this._render() }, {}, '−')
        addBtn('Reset zoom', null, () => { this._zoom = 1; this._render() }, {}, `${Math.round(this._zoom * 100)}%`)
        addBtn('Zoom in', null, () => { this._zoom = Math.min(2, Math.round((this._zoom + 0.15) * 100) / 100); this._render() }, {}, '+')
        actions.appendChild(el('span', { class: 'pv-sep', 'aria-hidden': 'true' }))
      }

      addBtn('Copy source', this._copiedKey === 'spec' ? 'check' : 'copy', () => this._copy('spec', this._rawSpec))
      addBtn('Download animated SVG', 'download', () => {
        const slug = (scene.eyebrow || scene.type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'
        downloadFile(`${slug}-${mode}.svg`, sceneToSvg(scene, mode, tokens), 'image/svg+xml')
      }, {}, frameMode === 'card' ? 'SVG' : undefined)
      if (frameMode === 'card') {
        addBtn('Download 2x PNG', null, () => {
          const slug = (scene.eyebrow || scene.type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'
          downloadPngFromSvg(`${slug}-${mode}.png`, sceneToSvg(scene, mode, tokens), scene.width, scene.height)
        }, {}, 'PNG')
      }
      addBtn(this._fullscreen ? 'Exit fullscreen' : 'Fullscreen', this._fullscreen ? 'close' : 'expand', () => {
        this._fullscreen = !this._fullscreen
        this._render()
      })

      bar.appendChild(actions)
      root.appendChild(bar)
    }

    // Stage + SVG (with smooth click-drag panning)
    const stage = el('div', { class: 'pv-stage' })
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
          this._stopPlay()
          this._selectedIdx = this._selectedIdx === edge.index ? null : edge.index
          this._emitSelect()
          this._render()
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
        'data-state': focus.active ? (focus.nodeIds.has(node.id) ? 'active' : 'dim') : undefined,
        'data-interactive': 'true',
        tabindex: 0,
        role: 'button',
        'aria-label': `${node.title}${node.note ? `: ${node.note}` : ''}`,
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
        this._stopPlay()
        if (scene.stepMode === 'nodes') {
          this._selectedIdx = this._selectedIdx === node.index ? null : node.index
        } else {
          const first = scene.edges.findIndex((ed) => ed.from === node.id || ed.to === node.id || ed.actors?.includes(node.id))
          if (first >= 0) this._selectedIdx = first
        }
        this._emitSelect()
        this._render()
      }
      g.addEventListener('click', select)
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select() } })
      svg.appendChild(g)
    }

    canvas.appendChild(svg)
    stage.appendChild(canvas)
    root.appendChild(stage)

    // Inspector or hint
    const activeNode = scene.stepMode === 'nodes' && this._selectedIdx !== null ? scene.nodes[this._selectedIdx] : null
    const activeEdge = scene.stepMode === 'edges' && this._selectedIdx !== null ? scene.edges[this._selectedIdx] : null

    if (activeNode || activeEdge) {
      const insp = el('div', { class: 'pv-inspector', 'data-inspector': 'open' })
      const head = el('div', { class: 'pv-inspector-head' })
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
      head.appendChild(el('span', { class: 'pv-inspector-title' }, titleText))
      const closeBtn = el('button', { type: 'button', class: 'pv-btn', 'aria-label': 'Close inspector' })
      closeBtn.appendChild(iconSvg(ICONS.close))
      closeBtn.addEventListener('click', () => { this._stopPlay(); this._selectedIdx = null; this._render() })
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
        cBtn.addEventListener('click', () => this._copy('code', codeText))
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
      root.appendChild(insp)
    } else if (total > 0 && frameMode === 'card') {
      const hint = el('div', { class: 'pv-hint' })
      hint.appendChild(el('span', {}, 'Click any element to inspect · Use Play or ← / → to step through'))
      const meta = el('span', { class: 'pv-meta' })
      meta.appendChild(el('span', {}, `${scene.nodes.length} nodes${scene.edges.length ? ` · ${scene.edges.length} flows` : ''}`))
      if (showAttribution) {
        meta.appendChild(el('span', { 'aria-hidden': 'true' }, '·'))
        meta.appendChild(el('a', { class: 'pv-attr', href: ATTRIBUTION_URL, target: '_blank', rel: 'noopener noreferrer' }, ATTRIBUTION_TEXT))
      }
      hint.appendChild(meta)
      root.appendChild(hint)
    }

    if (showAttribution && frameMode !== 'card') {
      root.appendChild(el('a', { class: 'pv-attr pv-attr-corner', href: ATTRIBUTION_URL, target: '_blank', rel: 'noopener noreferrer' }, ATTRIBUTION_TEXT))
    }

    sr.appendChild(root)
    // Start SMIL <animateMotion> packets on next animation frame once attached (Blink freezes dynamic Shadow DOM SMIL otherwise)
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
