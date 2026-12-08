import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  ELEMENT_CSS,
  ELEMENT_CSS_SHA256,
  PraisonaiDiagramElement,
  compileDiagram,
  listLayouts,
  normalizeStatus,
  parseDiagramSpec,
  remarkPraisonaiDiagram,
  sceneToSvg,
  svgToDataUri,
} from '../src/index.js'
import { renderInteractiveHtml, runtimeInfo } from '../src/htmlExport.js'
import { createPraisonDiagramComponent } from '../src/integrations/reactCore.js'
import { validatePaths } from '../src/validate.js'
import { runCli } from '../bin/cli.mjs'

// ── Lightweight DOM + Constructable Stylesheet + MutationObserver mock ──
class MockNode {
  constructor(tag, ns = null) {
    this.tagName = tag
    this.namespaceURI = ns
    this.attrs = new Map()
    this.children = []
    this.parentNode = null
    this.listeners = new Map()
    this._text = ''
    this.hidden = false
    this._styleProps = new Map()
    this.style = {
      setProperty: (k, v) => this._styleProps.set(k, v),
      getPropertyValue: (k) => this._styleProps.get(k) || '',
    }
    this.dataset = {}
    this.classList = {
      _set: new Set(),
      add: (c) => this.classList._set.add(c),
      remove: (c) => this.classList._set.delete(c),
      contains: (c) => this.classList._set.has(c),
    }
  }
  get firstChild() { return this.children[0] || null }
  get isConnected() { return true }
  get textContent() {
    if (this.children.length === 0) return this._text
    return this.children.map((c) => c.textContent).join('')
  }
  set textContent(v) {
    this.children = []
    this._text = String(v ?? '')
  }
  appendChild(child) {
    child.parentNode = this
    this.children.push(child)
    return child
  }
  removeChild(child) {
    const idx = this.children.indexOf(child)
    if (idx >= 0) {
      this.children.splice(idx, 1)
      child.parentNode = null
    }
    return child
  }
  setAttribute(k, v) {
    this.attrs.set(k, String(v))
    if (k.startsWith('data-')) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
      this.dataset[camel] = String(v)
    }
  }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null }
  hasAttribute(k) { return this.attrs.has(k) }
  removeAttribute(k) { this.attrs.delete(k) }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, [])
    this.listeners.get(type).push(fn)
  }
  removeEventListener(type, fn) {
    const arr = this.listeners.get(type)
    if (!arr) return
    const idx = arr.indexOf(fn)
    if (idx >= 0) arr.splice(idx, 1)
  }
  dispatchEvent(ev) {
    for (const fn of this.listeners.get(ev.type) || []) fn(ev)
    return true
  }
  click() { this.dispatchEvent({ type: 'click', preventDefault() {} }) }
  getBoundingClientRect() {
    return { x: 12, y: 24, width: 120, height: 48, top: 24, left: 12, right: 132, bottom: 72 }
  }
  _matches(sel) {
    if (sel.startsWith('.')) {
      const cls = this.getAttribute('class') || ''
      return cls.split(/\s+/).includes(sel.slice(1))
    }
    if (sel.startsWith('[') && sel.endsWith(']')) {
      const inner = sel.slice(1, -1)
      const eq = inner.indexOf('=')
      if (eq < 0) return this.hasAttribute(inner)
      const k = inner.slice(0, eq)
      const v = inner.slice(eq + 1).replace(/^['"]|['"]$/g, '')
      return this.getAttribute(k) === v
    }
    return this.tagName === sel
  }
  querySelectorAll(sel) {
    const out = []
    const walk = (n) => {
      for (const ch of n.children) {
        if (ch._matches(sel)) out.push(ch)
        walk(ch)
      }
    }
    walk(this)
    return out
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null }
}

function withMockBrowserEnv(fn) {
  const prev = {
    document: globalThis.document,
    window: globalThis.window,
    CSSStyleSheet: globalThis.CSSStyleSheet,
    MutationObserver: globalThis.MutationObserver,
    CustomEvent: globalThis.CustomEvent,
    requestAnimationFrame: globalThis.requestAnimationFrame,
  }

  const docEl = new MockNode('html')
  const observers = []
  const mediaListeners = []
  let prefersDark = false

  globalThis.CSSStyleSheet = class MockCSSStyleSheet {
    constructor() { this.cssText = '' }
    replaceSync(text) { this.cssText = text }
  }
  globalThis.MutationObserver = class MockMutationObserver {
    constructor(cb) {
      this.cb = cb
      this.connected = false
      observers.push(this)
    }
    observe(target, opts) { this.target = target; this.opts = opts; this.connected = true }
    disconnect() { this.connected = false }
    trigger() { if (this.connected) this.cb([]) }
  }
  globalThis.CustomEvent = class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type
      this.detail = init.detail
      this.bubbles = Boolean(init.bubbles)
      this.composed = Boolean(init.composed)
    }
  }
  globalThis.document = {
    documentElement: docEl,
    createElement: (tag) => new MockNode(tag),
    createElementNS: (ns, tag) => new MockNode(tag, ns),
  }
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({
      get matches() { return prefersDark },
      addEventListener: (_ev, cb) => mediaListeners.push(cb),
      removeEventListener: (_ev, cb) => {
        const i = mediaListeners.indexOf(cb)
        if (i >= 0) mediaListeners.splice(i, 1)
      },
    }),
  }
  globalThis.requestAnimationFrame = (cb) => cb()

  const attachHostMethods = (instance) => {
    const hostAttrs = new Map()
    const hostListeners = new Map()
    instance.shadowRoot = Object.assign(new MockNode('#shadow-root'), { adoptedStyleSheets: [] })
    instance.attachShadow = () => instance.shadowRoot
    instance.isConnected = true
    instance.getAttribute = (k) => (hostAttrs.has(k) ? hostAttrs.get(k) : null)
    instance.hasAttribute = (k) => hostAttrs.has(k)
    instance.setAttribute = (k, v) => {
      const oldVal = hostAttrs.has(k) ? hostAttrs.get(k) : null
      hostAttrs.set(k, String(v))
      instance.attributeChangedCallback(k, oldVal, String(v))
    }
    instance.removeAttribute = (k) => {
      const oldVal = hostAttrs.has(k) ? hostAttrs.get(k) : null
      hostAttrs.delete(k)
      instance.attributeChangedCallback(k, oldVal, null)
    }
    instance.addEventListener = (t, l) => {
      if (!hostListeners.has(t)) hostListeners.set(t, [])
      hostListeners.get(t).push(l)
    }
    instance.removeEventListener = (t, l) => {
      const arr = hostListeners.get(t)
      if (!arr) return
      const i = arr.indexOf(l)
      if (i >= 0) arr.splice(i, 1)
    }
    instance.dispatchEvent = (ev) => {
      for (const l of hostListeners.get(ev.type) || []) l(ev)
      return true
    }
    return instance
  }

  const createDiagramElement = () => {
    const inst = Object.create(PraisonaiDiagramElement.prototype)
    attachHostMethods(inst)
    // Run constructor field initialization via attachShadow already hooked
    inst._rawSpec = ''
    inst._scene = null
    inst._error = null
    inst._fallbackInfo = null
    inst._selectedIdx = null
    inst._hoverNodeId = null
    inst._highlightedPath = null
    inst._playing = false
    inst._playTimer = null
    inst._zoom = 1
    inst._fullscreen = false
    inst._copiedKey = null
    inst._reflectingAttr = false
    inst._dom = null
    inst._fallbackStyleEl = null
    inst._renderedFrameMode = null
    inst._onWindowKey = () => {}
    return inst
  }

  try {
    return fn({
      docEl,
      observers,
      mediaListeners,
      setPrefersDark: (v) => {
        prefersDark = v
        mediaListeners.forEach((cb) => cb({ matches: v }))
      },
      createDiagramElement,
    })
  } finally {
    Object.assign(globalThis, prev)
  }
}

test('Gap 1: ELEMENT_CSS_SHA256 matches exact SHA-256 of ELEMENT_CSS and element uses cached adoptedStyleSheets without <style>', () => {
  const expected = 'sha256-' + crypto.createHash('sha256').update(ELEMENT_CSS, 'utf8').digest('base64')
  assert.equal(ELEMENT_CSS_SHA256, expected)

  withMockBrowserEnv(({ createDiagramElement }) => {
    const el1 = createDiagramElement()
    const el2 = createDiagramElement()
    el1.spec = 'type: flow\nsteps: [Plan, Ship]'
    el2.spec = 'type: flow\nsteps: [Build, Test]'
    el1.connectedCallback()
    el2.connectedCallback()

    assert.equal(el1.shadowRoot.adoptedStyleSheets.length, 1, 'attaches Constructable CSSStyleSheet')
    assert.equal(el1.shadowRoot.adoptedStyleSheets[0], el2.shadowRoot.adoptedStyleSheets[0], 'shares single cached CSSStyleSheet')
    assert.equal(el1.shadowRoot.querySelector('style'), null, 'injects zero <style> tags when adoptedStyleSheets is available')

    el1.disconnectedCallback()
    el2.disconnectedCallback()
  })
})

test('Gap 3 & Gap 7: live theme="auto" observer updates CSS tokens & interactions patch DOM incrementally without wiping SVG', () => {
  withMockBrowserEnv(({ docEl, observers, setPrefersDark, createDiagramElement }) => {
    const el = createDiagramElement()
    el.spec = 'type: flow\nsteps:\n  - { id: s1, title: Plan }\n  - { id: s2, title: Build }\n  - { id: s3, title: Ship }'
    el.connectedCallback()

    const svgBefore = el.shadowRoot.querySelector('.pv-svg')
    const rootBefore = el.shadowRoot.querySelector('.pv-root')
    assert.ok(svgBefore && rootBefore)
    assert.equal(rootBefore.style.getPropertyValue('--v-bg'), '#ffffff', 'starts in light theme')

    // Live toggle via data-theme="dark"
    docEl.dataset.theme = 'dark'
    observers.forEach((o) => o.trigger())
    assert.equal(rootBefore.style.getPropertyValue('--v-bg'), '#0d1117', 'updates to dark theme live')
    assert.equal(el.shadowRoot.querySelector('.pv-svg'), svgBefore, 'theme sync does NOT recreate SVG')

    // Live toggle via data-theme="light" even when OS prefers dark
    docEl.dataset.theme = 'light'
    setPrefersDark(true)
    observers.forEach((o) => o.trigger())
    assert.equal(rootBefore.style.getPropertyValue('--v-bg'), '#ffffff', 'explicit light overrides OS dark')

    // Clearing explicit data-theme falls back to OS prefers-color-scheme
    delete docEl.dataset.theme
    setPrefersDark(true)
    assert.equal(rootBefore.style.getPropertyValue('--v-bg'), '#0d1117', 'falls back to prefers-color-scheme dark')

    // Gap 7: step, select, highlightPath, play, pause, clearSelection keep exact same SVG node!
    el.step(1)
    assert.equal(el.shadowRoot.querySelector('.pv-svg'), svgBefore, 'step() preserves SVG instance')
    assert.equal(el.selectedNode, 's1')

    el.select('s2')
    assert.equal(el.shadowRoot.querySelector('.pv-svg'), svgBefore, 'select() preserves SVG instance')
    assert.equal(el.getAttribute('selected-node'), 's2')

    el.play()
    assert.equal(el.playing, true)
    assert.equal(el.hasAttribute('playing'), true)
    assert.equal(el.shadowRoot.querySelector('.pv-svg'), svgBefore, 'play() preserves SVG instance')

    el.pause()
    assert.equal(el.playing, false)
    assert.equal(el.hasAttribute('playing'), false)
    assert.equal(el.shadowRoot.querySelector('.pv-svg'), svgBefore, 'pause() preserves SVG instance')

    el.clearSelection()
    assert.equal(el.selectedNode, null)
    assert.equal(el.hasAttribute('selected-node'), false)
    assert.equal(el.shadowRoot.querySelector('.pv-svg'), svgBefore, 'clearSelection() preserves SVG instance')

    // Disconnect cleans up shared MutationObserver
    el.disconnectedCallback()
    assert.ok(observers.every((o) => !o.connected), 'disconnects shared MutationObserver when last element unmounts')
  })
})

test('Gap 4: svgToDataUri produces strict-CSP data:image/svg+xml URI without blob:', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text>Hello → 世界 #1</text></svg>'
  const uri = svgToDataUri(svg)
  assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'))
  assert.ok(!uri.includes('blob:'))
  assert.equal(decodeURIComponent(uri.slice('data:image/svg+xml;charset=utf-8,'.length)), svg)

  const elementSrc = readFileSync(new URL('../src/element.js', import.meta.url), 'utf8')
  const pngFnMatch = /function downloadPngFromSvg[\s\S]*?\n\}/.exec(elementSrc)
  assert.ok(pngFnMatch && pngFnMatch[0].includes('svgToDataUri'), 'downloadPngFromSvg uses svgToDataUri')
  assert.ok(!pngFnMatch[0].includes('svgBlob'), 'downloadPngFromSvg does not use blob: for svg Image src')
})

test('Gap 6: programmatic control API (highlightPath, getNodeRect, reflected attrs, ::part hooks)', () => {
  withMockBrowserEnv(({ createDiagramElement }) => {
    const el = createDiagramElement()
    const events = []
    el.addEventListener('diagram:select', (e) => events.push(e.detail))
    el.spec = `
type: graph
nodes:
  - { id: a, title: Client }
  - { id: b, title: Gateway }
  - { id: c, title: Service }
  - { id: d, title: Isolated }
edges:
  - { from: a, to: b }
  - { from: b, to: c }
`
    el.connectedCallback()

    // CSS ::part hooks
    assert.ok(el.shadowRoot.querySelector('[part="root"]'))
    assert.ok(el.shadowRoot.querySelector('[part="toolbar"]'))
    assert.ok(el.shadowRoot.querySelector('[part="stage"]'))
    assert.ok(el.shadowRoot.querySelector('[part="svg"]'))
    assert.ok(el.shadowRoot.querySelector('[part="hint"]'))

    // getNodeRect works across Shadow DOM boundary
    const rect = el.getNodeRect('b')
    assert.ok(rect && rect.width === 120 && rect.height === 48)
    assert.equal(el.getNodeRect('missing'), null)

    // highlightPath finds shortest multi-hop path and dims unrelated nodes
    const pathRes = el.highlightPath('a', 'c')
    assert.equal(pathRes.found, true)
    assert.deepEqual(pathRes.nodeIds, ['a', 'b', 'c'])
    assert.deepEqual(pathRes.edgeIndices, [0, 1])

    const svg = el.shadowRoot.querySelector('.pv-svg')
    const nodeStates = Object.fromEntries(
      svg.querySelectorAll('[data-node-id]').map((g) => [g.getAttribute('data-node-id'), g.getAttribute('data-state')]),
    )
    assert.equal(nodeStates.a, 'active')
    assert.equal(nodeStates.b, 'active')
    assert.equal(nodeStates.c, 'active')
    assert.equal(nodeStates.d, 'dim')

    // Setting selected-node attribute selects the node and opens inspector with part="inspector"
    el.setAttribute('selected-node', 'b')
    assert.equal(el.selectedNode, 'b')
    assert.ok(el.shadowRoot.querySelector('[part="inspector"]'))
    assert.ok(events.length >= 1 && events[events.length - 1].node?.id === 'b')

    el.disconnectedCallback()
  })
})

test('Gap 5: React component factory, Remark plugin (Markdown/MDX/SVG/Mermaid fallback), and JSX types', () => {
  // 1. React wrapper factory test with minimal React hooks mock
  const effects = []
  const refs = []
  const mockReact = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    forwardRef: (render) => render,
    useRef: (init) => { const r = { current: init }; refs.push(r); return r },
    useEffect: (fn) => { effects.push(fn) },
  }
  const PraisonDiagram = createPraisonDiagramComponent(mockReact)
  const forwardedRef = { current: null }
  const selectedEvents = []
  const vnode = PraisonDiagram(
    {
      spec: 'type: flow\nsteps: [A, B]',
      theme: 'dark',
      accent: 'teal',
      frame: 'minimal',
      selectedNode: 'step-2',
      playing: true,
      className: 'my-diagram',
      onSelect: (d) => selectedEvents.push(d),
    },
    forwardedRef,
  )
  assert.equal(vnode.type, 'praisonai-diagram')
  assert.equal(vnode.props.theme, 'dark')
  assert.equal(vnode.props.accent, 'teal')
  assert.equal(vnode.props.frame, 'minimal')
  assert.equal(vnode.props.class, 'my-diagram')

  const fakeDomEl = {
    spec: null,
    selected: null,
    played: false,
    listeners: new Map(),
    select(id) { this.selected = id },
    clearSelection() { this.selected = null },
    play() { this.played = true },
    pause() { this.played = false },
    addEventListener(t, fn) { this.listeners.set(t, fn) },
    removeEventListener(t) { this.listeners.delete(t) },
  }
  vnode.props.ref(fakeDomEl)
  assert.equal(forwardedRef.current, fakeDomEl)
  effects.forEach((fn) => fn())
  assert.equal(fakeDomEl.spec, 'type: flow\nsteps: [A, B]')
  assert.equal(fakeDomEl.selected, 'step-2')
  assert.equal(fakeDomEl.played, true)
  fakeDomEl.listeners.get('diagram:select')({ detail: { stepIndex: 1 } })
  assert.deepEqual(selectedEvents, [{ stepIndex: 1 }])

  // 2. Remark plugin (HTML element, XSS escape, Mermaid opt-out preservation, SVG mode, MDX mode)
  const tree = {
    type: 'root',
    children: [
      { type: 'code', lang: 'diagram', meta: 'frame=minimal theme=dark', value: 'type: flow\nsteps:\n  - title: "</praisonai-diagram><script>alert(1)</script>"\n  - title: Safe' },
      { type: 'code', lang: 'mermaid', value: 'flowchart LR\n  A --> B' },
      { type: 'code', lang: 'mermaid', value: '%% diagram: off\nflowchart LR\n  A --> B' },
      { type: 'code', lang: 'js', value: 'console.log(1)' },
    ],
  }
  remarkPraisonaiDiagram({ theme: 'auto', accent: 'indigo' })(tree)
  assert.equal(tree.children[0].type, 'html')
  assert.ok(tree.children[0].value.includes('<praisonai-diagram theme="dark" accent="indigo" frame="minimal">'))
  assert.ok(!tree.children[0].value.includes('<script>'), 'escapes raw HTML/script tags in diagram source')
  assert.equal(tree.children[1].type, 'html')
  assert.ok(tree.children[1].value.includes('<praisonai-diagram'))
  assert.equal(tree.children[2].type, 'code', 'preserves opted-out mermaid fence verbatim')
  assert.equal(tree.children[3].type, 'code', 'ignores non-diagram code fences')

  const svgTree = { type: 'root', children: [{ type: 'code', lang: 'diagram', value: 'type: flow\nsteps: [In, Out]' }] }
  remarkPraisonaiDiagram({ mode: 'svg', theme: 'dark' })(svgTree)
  assert.ok(svgTree.children[0].value.includes('<svg xmlns="http://www.w3.org/2000/svg"'))

  const mdxTree = { type: 'root', children: [{ type: 'code', lang: 'diagram', value: 'type: flow\nsteps: [In, Out]' }] }
  remarkPraisonaiDiagram({ mdx: true })(mdxTree)
  assert.equal(mdxTree.children[0].type, 'mdxJsxFlowElement')
  assert.equal(mdxTree.children[0].name, 'praisonai-diagram')

  // 3. Ambient JSX declarations exist
  const jsxDts = readFileSync(new URL('../types/jsx.d.ts', import.meta.url), 'utf8')
  assert.ok(jsxDts.includes("'praisonai-diagram'") && jsxDts.includes("'ai-diagram'") && jsxDts.includes("'praisonai-visual'"))
})

test('Gap 8: renderInteractiveHtml() and Node.js CLI html + validate subcommands', () => {
  const html = renderInteractiveHtml('type: flow\nsteps:\n  - title: Plan\n  - title: "</script><img src=x>"', {
    title: 'Test <Walkthrough>',
    theme: 'dark',
    accent: 'teal',
    frame: 'minimal',
    attribution: false,
  })
  assert.ok(html.startsWith('<!doctype html>'))
  assert.ok(html.includes('<title>Test &lt;Walkthrough&gt;</title>'))
  assert.ok(html.includes('frame="minimal"'))
  assert.ok(html.includes('attribution="false"'))
  assert.ok(html.includes('Apache License 2.0'))
  assert.ok(!html.includes('</script><img'), 'escapes </script> safely inside embedded spec')

  // Verify embedded JS bundle parses with zero syntax errors
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  assert.equal(scripts.length, 2)
  assert.doesNotThrow(() => new Function(scripts[0][1]), 'inline browser runtime bundle must be valid JS')

  const info = runtimeInfo()
  assert.equal(info.license, 'Apache-2.0')
  assert.match(info.sha256, /^[0-9a-f]{64}$/)

  // CLI html + validate on temp directory
  const tmp = mkdtempSync(join(tmpdir(), 'aidiagram-cli-'))
  try {
    const validYaml = join(tmp, 'valid.yaml')
    const outHtml = join(tmp, 'valid.html')
    const validMd = join(tmp, 'guide.md')
    writeFileSync(validYaml, 'type: flow\nsteps: [Build, Ship]\n', 'utf8')
    writeFileSync(validMd, '# Docs\n\n```diagram\ntype: stack\nlayers: [App, Runtime]\n```\n', 'utf8')

    assert.equal(runCli(['html', validYaml, '--out', outHtml, '--theme', 'light']), 0)
    const written = readFileSync(outHtml, 'utf8')
    assert.ok(written.includes('<praisonai-diagram id="d" theme="light"'))

    const okRes = validatePaths([validYaml, validMd])
    assert.equal(okRes.ok, true)
    assert.equal(okRes.diagramsChecked, 2)
    assert.equal(runCli(['validate', tmp]), 0)

    // Add an invalid diagram block in Markdown and verify non-zero exit
    const badMd = join(tmp, 'broken.md')
    writeFileSync(badMd, '# Broken\n\n```diagram\ntype: loop\nsteps: [A, B, C]\n```\n', 'utf8')
    const badRes = validatePaths(tmp)
    assert.equal(badRes.ok, false)
    assert.equal(badRes.errors.length, 1)
    assert.equal(badRes.errors[0].line, 3)
    assert.equal(runCli(['validate', tmp]), 1)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('Gap 9: semantic node/edge status tokens (pass/warn/danger/active/idle) and badge chips', () => {
  assert.equal(normalizeStatus('OK'), 'pass')
  assert.equal(normalizeStatus('warning'), 'warn')
  assert.equal(normalizeStatus('blocked'), 'danger')
  assert.equal(normalizeStatus('running'), 'active')
  assert.equal(normalizeStatus('muted'), 'idle')

  const spec = `
type: graph
direction: LR
nodes:
  - { id: auth, title: Auth, status: pass, badge: OK }
  - { id: rate, title: Rate Limit, status: warn, badge: LOOPING }
  - { id: waf, title: WAF, status: danger, badge: BLOCKED }
  - { id: log, title: Archive, status: idle, badge: IDLE }
edges:
  - { from: auth, to: rate, status: pass }
  - { from: rate, to: waf, status: danger }
  - { from: waf, to: log, status: idle }
`
  const parsed = parseDiagramSpec(spec)
  assert.equal(parsed.ok, true)
  const scene = compileDiagram(parsed.spec)

  assert.equal(scene.nodes[0].status, 'pass')
  assert.equal(scene.nodes[0].badge, 'OK')
  assert.ok(scene.shapes.some((s) => s.kind === 'rect' && s.cls === 'boxOk'))
  assert.ok(scene.shapes.some((s) => s.kind === 'rect' && s.cls === 'boxWarn'))
  assert.ok(scene.shapes.some((s) => s.kind === 'rect' && s.cls === 'boxDanger'))
  assert.ok(scene.shapes.some((s) => s.kind === 'rect' && s.cls === 'boxIdle'))
  assert.ok(scene.shapes.some((s) => s.kind === 'rect' && s.cls === 'badgeOk'))
  assert.ok(scene.shapes.some((s) => s.kind === 'text' && s.cls === 'badgeDangerT' && s.text === 'BLOCKED'))
  assert.ok(scene.shapes.some((s) => s.kind === 'path' && s.cls === 'flowOk'))
  assert.ok(scene.shapes.some((s) => s.kind === 'path' && s.cls === 'wireIdle'))

  for (const mode of ['light', 'dark']) {
    const svg = sceneToSvg(scene, mode)
    assert.ok(svg.includes('.boxOk{') && svg.includes('.badgeDanger{') && svg.includes('.pktOk{'))
    assert.ok(svg.includes('BLOCKED') && svg.includes('LOOPING'))
  }
})

test('Gap 10 & Gap 2: exported JSON Schema covers all 24 layouts and npm alias package stays in sync', () => {
  const schemaPath = new URL('../schema/diagram.schema.json', import.meta.url)
  const aliasSchemaPath = new URL('../../packages/npm/praisonai-diagram/schema/diagram.schema.json', import.meta.url)
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'))
  const aliasSchema = JSON.parse(readFileSync(aliasSchemaPath, 'utf8'))

  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema')
  assert.deepEqual(schema.properties.type.enum, listLayouts(), 'schema enum covers all 24 built-in layouts')
  assert.equal(schema.allOf.length, 24, 'all 24 layouts have dedicated schema branches')
  assert.deepEqual(aliasSchema, schema, 'praisonai-diagram alias schema matches aidiagram-js schema')

  const webPkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const aliasPkg = JSON.parse(readFileSync(new URL('../../packages/npm/praisonai-diagram/package.json', import.meta.url), 'utf8'))
  assert.equal(aliasPkg.name, 'praisonai-diagram')
  assert.equal(aliasPkg.version, webPkg.version)
  for (const key of Object.keys(webPkg.exports)) {
    if (key === './cli') continue
    assert.ok(key in aliasPkg.exports, `praisonai-diagram exports '${key}'`)
  }
})
