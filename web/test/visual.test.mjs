import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  AiDiagramElement,
  PraisonaiDiagramElement,
  PraisonaiVisualElement,
  compileDiagram,
  compileVisual,
  defineDiagramElements,
  defineVisualElement,
  listLayouts,
  looksLikeMermaid,
  mermaidToDiagram,
  mermaidToVisual,
  parseDiagramSpec,
  parseVisualSpec,
  registerLayout,
  safeHref,
  sceneToSvg,
} from '../src/index.js'

const FIXTURES = JSON.parse(readFileSync(new URL('./mermaid-fixtures.json', import.meta.url), 'utf8'))

const OPENSHIP_YAML = `
type: flow
label: "OpenShip turns a feature branch into a reviewed, CI-green draft PR."
eyebrow: OpenShip · Powered by PraisonAI
numbered: true
steps:
  - title: praisonai ship
    note: "Secret guard, AI PR text, draft PR"
    description: "Validates branch, guards secrets, creates draft PR."
    code: "praisonai ship"
    href: "/docs/openship"
  - title: Self-Review
    note: "Lockfile-filtered diff, typed findings"
  - title: PR Steward
    note: "Fix CI, conflicts & threads (3-try cap)"
    highlight: true
  - title: Approvals & You Merge
    note: ".praisonai/approvals.yml; human merges"
back: {from: 4, to: 3, label: "needs changes"}
`

test('modular registry ships all 8 built-in layouts and supports custom layout plugins', () => {
  const builtIns = listLayouts()
  assert.deepEqual(builtIns, ['fan', 'flow', 'graph', 'loop', 'map', 'sequence', 'stack', 'timeline'])

  registerLayout('custom-badge', (spec) => ({
    type: 'custom-badge',
    width: 480,
    height: 100,
    label: spec.label,
    shapes: [{ kind: 'rect', x: 10, y: 10, w: 460, h: 80, rx: 10, cls: 'card', nodeId: 'n1' }],
    nodes: [{ id: 'n1', index: 0, title: 'Custom', x: 10, y: 10, w: 460, h: 80, connectedNodeIds: [], connectedEdgeIndices: [] }],
    edges: [],
    stepMode: 'nodes',
  }))

  const parsed = parseDiagramSpec('type: custom-badge\nlabel: Custom plugin test')
  assert.equal(parsed.ok, true)
  const scene = compileDiagram(parsed.spec)
  assert.equal(scene.type, 'custom-badge')
  assert.ok(sceneToSvg(scene, 'dark').includes('Custom plugin test'))
})

test('parser & sanitizer block prototype pollution, bad hrefs, and CSS url() exfiltration', () => {
  assert.equal(safeHref('/docs/intro'), '/docs/intro')
  assert.equal(safeHref('#top'), '#top')
  assert.equal(safeHref('https://praison.ai'), 'https://praison.ai')
  assert.equal(safeHref('javascript:alert(1)'), undefined)
  assert.equal(safeHref('data:text/html,<script>1</script>'), undefined)
  assert.equal(safeHref('//evil.example/a'), undefined)

  const hostile = JSON.stringify({
    type: 'flow',
    label: 'Security test',
    theme: {
      light: { acc: 'url(https://evil.example/leak)', ink: '#112233' },
      dark: { acc: '#e0b25a', bg: 'expression(1)' },
    },
    steps: [
      { title: 'A', href: 'javascript:alert(1)' },
      { title: 'B', href: 'https://praison.ai' },
    ],
  })
  const parsed = parseVisualSpec(hostile)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.spec.theme.light.acc, undefined)
  assert.equal(parsed.spec.theme.light.ink, '#112233')
  assert.equal(parsed.spec.theme.dark.bg, undefined)
  const scene = compileVisual(parsed.spec)
  assert.equal(scene.nodes[0].href, undefined)
  assert.equal(scene.nodes[1].href, 'https://praison.ai')
  assert.ok(!sceneToSvg(scene, 'light').includes('evil.example'))
})

test('all 8 layouts compile and export valid standalone animated SVGs in light & dark', () => {
  const specs = {
    flow: OPENSHIP_YAML,
    fan: 'type: fan\nlabel: Fan\nsource: Agent\ntargets: [docker, ssh, e2b, modal, daytona, novita, local]',
    loop: 'type: loop\nlabel: Loop\ncenter: [Plan, Act]\nnodes: [Plan, {title: Act, highlight: true}, Check, Learn]',
    stack: 'type: stack\nlabel: Stack\nouter_dashed: true\nlayers: [{title: Harness, detail: "tools="}, {title: Context}, {title: Prompt}]',
    timeline: 'type: timeline\nlabel: Timeline\nevents: [before_agent, {title: before_tool, highlight: true}, after_agent]',
    map: 'type: map\nlabel: Map\nleft: [{items: [Slack]}]\ncenter: {title: Core, badge: MIT, chips: [Bot, CLI]}\nright: [{accent: true, items: [Ollama]}]',
    graph: 'type: graph\nlabel: Graph\ndirection: LR\nnodes: [{id: a, title: A}, {id: b, title: B, highlight: true}, {id: c, title: C}]\nedges: [{from: a, to: b, label: "go"}, {from: b, to: c, bidirectional: true}, {from: c, to: a, fallback: true}]',
    sequence: 'type: sequence\nlabel: Seq\nnumbered: true\nactors: [UI, API, LLM]\nmessages: [{from: UI, to: API, label: POST}, {kind: note, position: over, actors: [API], label: "Validate token"}, {from: API, to: API, label: auth}, {from: API, to: LLM, label: run}, {from: LLM, to: UI, label: stream, fallback: true}]',
  }

  for (const [kind, yaml] of Object.entries(specs)) {
    const parsed = parseVisualSpec(yaml)
    assert.equal(parsed.ok, true, `${kind} parse`)
    const scene = compileVisual(parsed.spec)
    assert.equal(scene.type, kind)
    assert.ok(scene.nodes.length >= 2)
    for (const mode of ['light', 'dark']) {
      const svg = sceneToSvg(scene, mode)
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
      assert.ok(svg.includes('prefers-reduced-motion'))
      assert.ok(svg.includes('</svg>'))
    }
  }
})

test('shared Mermaid supported fixtures preserve labels, direction, bidirectional arrows, and sequence notes', () => {
  for (const fx of FIXTURES.supported) {
    assert.equal(looksLikeMermaid(fx.source), true, `${fx.name}: looksLikeMermaid`)
    const spec = mermaidToDiagram(fx.source)
    assert.ok(spec, `${fx.name}: expected conversion`)
    assert.equal(spec.type, fx.expectedType, `${fx.name}: type`)
    const scene = compileDiagram(spec)
    const svg = sceneToSvg(scene, 'dark')
    const visibleText = svg.replace(/<style>[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

    if (fx.expectedDirection) {
      assert.equal(spec.direction, fx.expectedDirection, `${fx.name}: direction`)
    }
    if (fx.expectedNodeTitles) {
      assert.deepEqual(scene.nodes.map((n) => n.title), fx.expectedNodeTitles, `${fx.name}: node titles`)
      for (const t of fx.expectedNodeTitles) {
        assert.ok(visibleText.includes(t), `${fx.name}: SVG should visibly render node title ${t}`)
      }
    }
    if (fx.expectedEdgeCount !== undefined) {
      assert.equal(scene.edges.length, fx.expectedEdgeCount, `${fx.name}: edge count`)
    }
    if (fx.expectBidirectional) {
      assert.equal(scene.edges[0].bidirectional, true, `${fx.name}: edge.bidirectional`)
      const startArrows = scene.shapes.filter((s) => s.kind === 'polygon' && s.arrow === 'start')
      const endArrows = scene.shapes.filter((s) => s.kind === 'polygon' && s.arrow === 'end')
      assert.equal(startArrows.length, 1, `${fx.name}: must render start arrowhead`)
      assert.equal(endArrows.length, 1, `${fx.name}: must render end arrowhead`)
      assert.equal((svg.match(/<polygon class="arr"/g) || []).length, 2, `${fx.name}: SVG must contain both arrowheads`)
    }
    if (fx.expectUndirected) {
      assert.equal(scene.edges[0].undirected, true, `${fx.name}: edge.undirected`)
      const arrows = scene.shapes.filter((s) => s.kind === 'polygon')
      assert.equal(arrows.length, 0, `${fx.name}: undirected edge must have 0 arrowheads`)
    }
    if (fx.expectedActorTitles) {
      assert.deepEqual(scene.nodes.map((n) => n.title), fx.expectedActorTitles, `${fx.name}: actor titles`)
    }
    if (fx.expectedMessageCount !== undefined) {
      assert.equal(scene.edges.length, fx.expectedMessageCount, `${fx.name}: message/note count`)
    }
    if (fx.expectNoteText) {
      const noteEdge = scene.edges.find((e) => e.kind === 'note')
      assert.ok(noteEdge, `${fx.name}: expected a note edge`)
      assert.equal(noteEdge.label, fx.expectNoteText, `${fx.name}: note text`)
      assert.deepEqual(noteEdge.actors, fx.expectNoteActors, `${fx.name}: note actors`)
      assert.ok(svg.includes(fx.expectNoteText), `${fx.name}: SVG must visibly render note text`)
      assert.ok(svg.includes('class="noteBox"'), `${fx.name}: SVG must render noteBox`)
    }
  }
})

test('shared Mermaid fallback fixtures fail closed and preserve exact original source', () => {
  for (const fx of FIXTURES.fallback) {
    assert.equal(mermaidToDiagram(fx.source), null, `${fx.name}: mermaidToDiagram must return null`)
    assert.equal(mermaidToVisual(fx.source), null, `${fx.name}: mermaidToVisual alias must return null`)
    const parsed = parseDiagramSpec(fx.source)
    assert.equal(parsed.ok, false, `${fx.name}: parseDiagramSpec must not silently upgrade`)
    assert.equal(parsed.fallback, 'mermaid', `${fx.name}: must mark mermaid fallback`)
    assert.equal(parsed.source, fx.source, `${fx.name}: must preserve verbatim source including comments`)
  }
})

test('mermaidToDiagram handles subgraphs, style highlights, and custom-element alias constructors are distinct', () => {
  const mmdFlow = `flowchart LR
  subgraph Client["Browser Client"]
    UI["React Shell<br/>Docs + Chat"]
  end
  subgraph Server["Host"]
    G["Auth Guard"] --> A["Agent"]
    G -.->|"/docs"| D["Docs"]
  end
  UI -->|"HTTPS"| G
  style G fill:#e0b25a`

  const parsed = parseDiagramSpec(mmdFlow)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.spec.groups.length, 2)
  assert.equal(parsed.spec.nodes.find((n) => n.id === 'UI').note, 'Docs + Chat')
  assert.equal(parsed.spec.nodes.find((n) => n.id === 'G').highlight, true)
  const scene = compileDiagram(parsed.spec)
  assert.ok(sceneToSvg(scene, 'dark').includes('BROWSER CLIENT'))

  // Distinct constructors so browsers allow registering both primary & legacy tags in the same document
  assert.notEqual(PraisonaiDiagramElement, PraisonaiVisualElement)
  assert.notEqual(PraisonaiDiagramElement, AiDiagramElement)
  assert.notEqual(AiDiagramElement, PraisonaiVisualElement)

  // Verify idempotent custom-element registration against a mock registry
  const defined = new Map()
  const prevCE = globalThis.customElements
  globalThis.customElements = {
    get: (name) => defined.get(name),
    define: (name, ctor) => {
      if (defined.has(name)) throw new Error(`Already defined: ${name}`)
      for (const existing of defined.values()) {
        if (existing === ctor) throw new Error(`Constructor reused for ${name}`)
      }
      defined.set(name, ctor)
    },
  }
  try {
    defineDiagramElements()
    defineDiagramElements() // repeated import/call must be a no-op
    defineVisualElement('praisonai-visual')
    defineVisualElement('custom-diagram-alias')
    assert.equal(defined.get('praisonai-diagram'), PraisonaiDiagramElement)
    assert.equal(defined.get('ai-diagram'), AiDiagramElement)
    assert.equal(defined.get('praisonai-visual'), PraisonaiVisualElement)
    assert.ok(defined.has('custom-diagram-alias'))
  } finally {
    globalThis.customElements = prevCE
  }
})

test('frame modes (card/minimal/none) and attribution options parse from YAML and Mermaid directives', () => {
  const yMin = parseDiagramSpec('type: flow\nframe: minimal\nattribution: false\nsteps: [Plan, Build]')
  assert.equal(yMin.ok, true)
  const sMin = compileDiagram(yMin.spec)
  assert.equal(sMin.frame, 'minimal')
  assert.equal(sMin.attribution, false)

  const yNone = parseDiagramSpec('type: flow\nframe: false\nsteps: [Plan, Build]')
  assert.equal(yNone.ok, true)
  assert.equal(compileDiagram(yNone.spec).frame, 'none')

  const mmdDir = parseDiagramSpec('%% diagram: frame=minimal, attribution=false\nflowchart LR\n  A[One] --> B[Two]')
  assert.equal(mmdDir.ok, true)
  const sMmd = compileDiagram(mmdDir.spec)
  assert.equal(sMmd.frame, 'minimal')
  assert.equal(sMmd.attribution, false)

  const mmdFrameless = parseDiagramSpec('%% visual: chrome=none\nflowchart LR\n  A[One] --> B[Two]')
  assert.equal(mmdFrameless.ok, true)
  assert.equal(compileDiagram(mmdFrameless.spec).frame, 'none')
})

test('sceneToSvg emits reduced-motion-safe SMIL animateMotion dots and README CLI syncs picture blocks', async () => {
  const { mkdtempSync, readFileSync, rmSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { syncReadmeFile } = await import('../bin/cli.mjs')

  const parsed = parseDiagramSpec('flowchart LR\n  A[Client] <--> B[Server]')
  assert.equal(parsed.ok, true)
  const svg = sceneToSvg(compileDiagram(parsed.spec), 'dark')
  assert.equal((svg.match(/<animateMotion\b/g) || []).length, 2, 'bidirectional edge exports dual SMIL animateMotion packets')
  assert.ok(svg.includes('.pkt,.pktB{display:none}'), 'SMIL packets hide under prefers-reduced-motion')

  const tmp = mkdtempSync(join(tmpdir(), 'aidiagram-readme-'))
  try {
    const md = join(tmp, 'README.md')
    writeFileSync(
      md,
      '<!-- aidiagram:start id="demo" -->\n<details>\n<summary>Source</summary>\n\n```mermaid\nflowchart LR\n  A[Build] --> B[Ship]\n```\n</details>\n<!-- aidiagram:end -->\n',
      'utf8',
    )
    const res = syncReadmeFile(md, { outDir: 'images' })
    assert.equal(res.updatedCount, 1)
    assert.equal(res.changed, true)
    const outMd = readFileSync(md, 'utf8')
    assert.ok(outMd.includes('<picture>') && outMd.includes('./images/demo-dark.svg') && outMd.includes('https://diagram.praison.ai/play/#spec='))
    assert.ok(readFileSync(join(tmp, 'images/demo-dark.svg'), 'utf8').includes('<animateMotion'))
    // Idempotent second run
    const res2 = syncReadmeFile(md, { outDir: 'images' })
    assert.equal(res2.changed, false)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('mermaidToDiagram preserves ampersands inside node labels while still splitting top-level fan-in/fan-out', () => {
  const src = `graph LR
    subgraph "Windows Setup Flow"
      A[Python Install] & B[Node.js] --> C[Network & Firewall]
      C --> D["Auth & Secrets"]
    end`
  const parsed = parseDiagramSpec(src)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.spec.nodes.length, 4)
  assert.equal(parsed.spec.nodes.find((n) => n.id === 'C')?.title, 'Network & Firewall')
  assert.equal(parsed.spec.nodes.find((n) => n.id === 'D')?.title, 'Auth & Secrets')
  assert.equal(parsed.spec.edges.length, 3)
})
