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

test('modular registry ships all 24 built-in layouts and supports custom layout plugins', () => {
  const builtIns = listLayouts()
  assert.deepEqual(builtIns, [
    'block', 'class', 'er', 'fan', 'flow', 'gantt', 'gitgraph', 'graph',
    'journey', 'kanban', 'loop', 'map', 'mindmap', 'packet', 'pie', 'quadrant',
    'radar', 'sankey', 'sequence', 'stack', 'timeline', 'treemap', 'venn', 'xychart',
  ])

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

test('all 24 Mermaid diagram types parse, compile, and export valid light & dark SVGs', () => {
  const cases = {
    flowchart: 'flowchart LR\n  A[Start] --> B[End]',
    sequence: 'sequenceDiagram\n  participant A\n  participant B\n  rect rgb(200,220,255)\n    A->>+B: Call\n    B-->>-A: Reply\n  end',
    timeline: 'timeline\n  title Roadmap\n  2024 : Alpha\n  2025 : Beta\n  2026 : GA',
    state: 'stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running : start\n  Running --> [*]',
    class: 'classDiagram\n  class Animal {\n    +String name\n    +eat()\n  }\n  class Dog {\n    +bark()\n  }\n  Animal <|-- Dog',
    er: 'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  CUSTOMER {\n    string id PK\n    string email\n  }',
    pie: 'pie showData title Pets\n  "Dogs" : 386\n  "Cats" : 85\n  "Rabbits" : 15',
    xychart: 'xychart-beta\n  title "Revenue"\n  x-axis [Jan, Feb, Mar]\n  y-axis "USD" 0 --> 100\n  bar [40, 65, 90]\n  line [35, 60, 88]',
    gantt: 'gantt\n  title Launch\n  dateFormat YYYY-MM-DD\n  section Core\n  Design :done, a1, 2026-06-01, 5d\n  Build :active, a2, after a1, 10d\n  Release :milestone, m1, after a2, 0d',
    mindmap: 'mindmap\n  root((PraisonAI))\n    Agents\n      Memory\n      Tools\n    Diagrams\n      Mermaid\n      YAML',
    gitgraph: 'gitGraph\n  commit id:"init"\n  branch feat\n  checkout feat\n  commit id:"work"\n  checkout main\n  merge feat tag:"v1.0"',
    journey: 'journey\n  title Onboarding\n  section Sign Up\n    Visit page: 5: User\n    Install CLI: 4: User, Dev',
    quadrant: 'quadrantChart\n  title Priority\n  x-axis Low Effort --> High Effort\n  y-axis Low Impact --> High Impact\n  quadrant-1 Quick Wins\n  quadrant-2 Big Bets\n  quadrant-3 Fill Ins\n  quadrant-4 Defer\n  Feature A: [0.3, 0.8]\n  Feature B: [0.75, 0.65]',
    kanban: 'kanban\n  Todo\n    t1[Write docs]@{ assigned: "Mervin", priority: "High" }\n  Done\n    t2[Ship engine]',
    packet: 'packet-beta\n  0-15: "Source Port"\n  16-31: "Destination Port"\n  32-63: "Sequence Number"',
    radar: 'radar-beta\n  title Skills\n  axis a["Speed"], b["Clarity"], c["Offline"], d["Size"]\n  curve p["PraisonAI"]{95, 92, 100, 96}\n  curve m["Legacy"]{60, 70, 50, 40}',
    treemap: 'treemap-beta\n  "Budget"\n    "Engineering"\n      "Core": 500\n      "Infra": 200\n    "Docs"\n      "Guides": 150',
    sankey: 'sankey-beta\n  Input,Parser,100\n  Parser,SVG,70\n  Parser,PNG,30',
    block: 'block-beta\n  columns 3\n  a["Frontend"]:1 b["API"]:1 c["DB"]:1\n  a --> b\n  b --> c',
    architecture: 'architecture-beta\n  group api(cloud)[API Layer]\n  service web(internet)[Client]\n  service db(database)[Database] in api\n  web:R --> L:db',
    c4: 'C4Context\n  title System Context\n  Person(u, "User", "Developer")\n  System(s, "PraisonAI", "Agent runtime")\n  Rel(u, s, "Runs")',
    requirement: 'requirementDiagram\n  requirement r1 {\n    id: 1\n    text: Fast rendering\n    risk: high\n  }\n  element e1 {\n    type: module\n  }\n  e1 - satisfies -> r1',
    zenuml: 'zenuml\n  @Actor Client\n  Client.request() {\n    API.query() {\n      return data\n    }\n  }',
    venn: 'venn-beta\n  title Ecosystem\n  set A["Mermaid"]:50\n  set B["YAML"]:50\n  union A,B["Interactive"]:20',
  }

  for (const [name, src] of Object.entries(cases)) {
    const parsed = parseDiagramSpec(src)
    assert.equal(parsed.ok, true, `${name}: expected ok=true, got ${parsed.error}`)
    const scene = compileDiagram(parsed.spec)
    assert.ok(scene.nodes.length >= 1, `${name}: expected >=1 interactive node`)
    for (const mode of ['light', 'dark']) {
      const svg = sceneToSvg(scene, mode)
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${name} (${mode}): valid SVG header`)
      assert.ok(svg.includes('</svg>'), `${name} (${mode}): closed SVG`)
    }
  }
})

/**
 * Parse a simple M/H/V/L/C SVG path and return start tangent (at t=0) and end tangent (at t=1)
 * as unit vectors pointing in the path's 0->1 traversal direction.
 */
function pathTangents(d) {
  const nums = (s) => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
  const m = /^M\s*([-0-9.]+)\s+([-0-9.]+)\s*(.*)$/.exec(d.trim())
  if (!m) return null
  const sx = Number(m[1]); const sy = Number(m[2])
  const rest = m[3].trim()
  let sdx; let sdy; let edx; let edy
  if (rest.startsWith('H')) {
    const ex = nums(rest)[0]
    sdx = edx = ex - sx; sdy = edy = 0
  } else if (rest.startsWith('V')) {
    const ey = nums(rest)[0]
    sdx = edx = 0; sdy = edy = ey - sy
  } else if (rest.startsWith('L')) {
    const [ex, ey] = nums(rest)
    sdx = edx = ex - sx; sdy = edy = ey - sy
  } else if (rest.startsWith('C')) {
    const [c1x, c1y, c2x, c2y, ex, ey] = nums(rest)
    sdx = c1x - sx; sdy = c1y - sy
    if (Math.hypot(sdx, sdy) < 0.01) { sdx = ex - sx; sdy = ey - sy }
    edx = ex - c2x; edy = ey - c2y
    if (Math.hypot(edx, edy) < 0.01) { edx = ex - sx; edy = ey - sy }
  } else {
    return null
  }
  const sl = Math.hypot(sdx, sdy) || 1
  const el = Math.hypot(edx, edy) || 1
  return { start: [sdx / sl, sdy / sl], end: [edx / el, edy / el] }
}

/** Compute unit pointing vector of an arrowhead polygon (`tip base1 base2`). */
function arrowVector(points) {
  const pts = points.trim().split(/\s+/).map((p) => p.split(',').map(Number))
  const [tip, b1, b2] = pts
  const mx = (b1[0] + b2[0]) / 2
  const my = (b1[1] + b2[1]) / 2
  const vx = tip[0] - mx
  const vy = tip[1] - my
  const len = Math.hypot(vx, vy) || 1
  return [vx / len, vy / len]
}

function assertArrowAnimationAlignment(specText, label) {
  const parsed = parseDiagramSpec(specText)
  assert.equal(parsed.ok, true, `${label}: failed to parse: ${parsed.error}`)
  const scene = compileDiagram(parsed.spec)
  const svg = sceneToSvg(scene, 'dark')

  // Group shapes by edgeIndex (or standalone animated paths without edgeIndex, e.g. fan/map)
  const byEdge = new Map()
  for (const sh of scene.shapes) {
    const key = sh.edgeIndex !== undefined ? `e:${sh.edgeIndex}` : 'standalone'
    if (!byEdge.has(key)) byEdge.set(key, [])
    byEdge.get(key).push(sh)
  }

  for (const [key, group] of byEdge.entries()) {
    const animPaths = group.filter((s) => s.kind === 'path' && ['flow', 'flowR', 'flowBi', 'back', 'backR', 'backBi'].includes(s.cls))
    const endArrows = group.filter((s) => s.kind === 'polygon' && s.arrow === 'end')
    const startArrows = group.filter((s) => s.kind === 'polygon' && s.arrow === 'start')

    for (const p of animPaths) {
      const tang = pathTangents(p.d)
      if (!tang) continue
      const isFwd = p.cls === 'flow' || p.cls === 'back'
      const isRev = p.cls === 'flowR' || p.cls === 'backR'
      const isBi = p.cls === 'flowBi' || p.cls === 'backBi'

      if (key !== 'standalone') {
        if (endArrows.length === 1 && startArrows.length === 0) {
          assert.ok(isFwd, `${label} [${key}]: forward arrow must animate forward (flow/back), got ${p.cls}`)
          const av = arrowVector(endArrows[0].points)
          const dot = tang.end[0] * av[0] + tang.end[1] * av[1]
          assert.ok(dot > 0.85, `${label} [${key}]: forward arrowhead must align with path end tangent (dot=${dot.toFixed(2)})`)
          assert.ok(svg.includes(`path="${p.d}" keyPoints="0;1"`), `${label} [${key}]: SMIL packet must flow 0;1`)
        } else if (startArrows.length === 1 && endArrows.length === 0) {
          assert.ok(isRev, `${label} [${key}]: reverse arrow must animate reverse (flowR/backR), got ${p.cls}`)
          const av = arrowVector(startArrows[0].points)
          const dot = (-tang.start[0]) * av[0] + (-tang.start[1]) * av[1]
          assert.ok(dot > 0.85, `${label} [${key}]: reverse arrowhead must align with -start tangent (dot=${dot.toFixed(2)})`)
          assert.ok(svg.includes(`path="${p.d}" keyPoints="1;0"`), `${label} [${key}]: SMIL packet must flow 1;0`)
        } else if (startArrows.length === 1 && endArrows.length === 1) {
          assert.ok(isBi, `${label} [${key}]: bidirectional arrows must use flowBi/backBi, got ${p.cls}`)
          assert.ok(svg.includes(`path="${p.d}" keyPoints="0;1"`), `${label} [${key}]: bidirectional SMIL needs 0;1 packet`)
          assert.ok(svg.includes(`path="${p.d}" keyPoints="1;0"`), `${label} [${key}]: bidirectional SMIL needs 1;0 packet`)
        }
      }
    }
  }
  return { scene, svg }
}

test('animation flow matches arrow direction across all YAML directions, arrow modes, and Mermaid parity', () => {
  // 1. YAML flow in all 5 directions + forward/reverse/both/none + return arc
  for (const dir of ['LR', 'RL', 'TB', 'TD', 'BT']) {
    assertArrowAnimationAlignment(
      `type: flow\ndirection: ${dir}\nsteps:\n  - title: Plan\n  - title: Build\n  - title: Ship\nback:\n  from: 3\n  to: 1\n  label: Rollback`,
      `yaml-flow-${dir}`,
    )
  }
  // YAML flow per-step arrow modes: reverse, both, none (undirected)
  const { svg: flowModesSvg } = assertArrowAnimationAlignment(
    `type: flow\ndirection: LR\nsteps:\n  - title: A\n  - title: B\n    arrow: reverse\n  - title: C\n    arrow: both\n  - title: D\n    arrow: none`,
    'yaml-flow-arrow-modes',
  )
  // 1 reverse (1;0) + 2 bidirectional (0;1 + 1;0) + 0 undirected = 3 SMIL packets
  assert.equal((flowModesSvg.match(/<animateMotion\b/g) || []).length, 3)

  // 2. YAML graph in all 5 directions + forward, reverse, bidirectional, undirected, dashed fallback
  for (const dir of ['LR', 'RL', 'TB', 'TD', 'BT']) {
    assertArrowAnimationAlignment(
      `type: graph\ndirection: ${dir}\nnodes:\n  - id: A\n    title: Source\n  - id: B\n    title: Process\n  - id: C\n    title: Sink\nedges:\n  - from: A\n    to: B\n  - from: B\n    to: C\n    fallback: true\n  - from: C\n    to: A\n    label: Retry`,
      `yaml-graph-${dir}`,
    )
  }
  const { svg: graphModesSvg } = assertArrowAnimationAlignment(
    `type: graph\ndirection: LR\nnodes:\n  - { id: A, title: A }\n  - { id: B, title: B }\n  - { id: C, title: C }\n  - { id: D, title: D }\nedges:\n  - { from: A, to: B, arrow: reverse }\n  - { from: B, to: C, arrow: both }\n  - { from: C, to: D, arrow: none }`,
    'yaml-graph-arrow-modes',
  )
  assert.equal((graphModesSvg.match(/<animateMotion\b/g) || []).length, 3)

  // 3. Sequence diagrams: L->R, R->L (previously double-reversed bug!), dashed R->L, bidirectional, reverse, undirected
  const { svg: seqSvg } = assertArrowAnimationAlignment(
    `sequenceDiagram\n  participant A\n  participant B\n  A->>B: Request\n  B->>A: Solid Reply\n  B-->>A: Dashed Reply\n  A<<->>B: Sync\n  A<<-B: Reverse Push`,
    'mermaid-sequence-all-directions',
  )
  assert.equal((seqSvg.match(/<animateMotion\b/g) || []).length, 6)

  // 4. Mermaid flowchart reverse, bidirectional, undirected, dashed parity
  const { svg: mmdFlowSvg } = assertArrowAnimationAlignment(
    `flowchart LR\n  A --> B\n  B <-- C\n  C <--> D\n  D --- E\n  E -.-> F`,
    'mermaid-flowchart-all-arrows',
  )
  // A-->B (1) + B<--C (1) + C<-->D (2) + D---E (0) + E-.->F (1) = 5 packets
  assert.equal((mmdFlowSvg.match(/<animateMotion\b/g) || []).length, 5)

  // 5. Mermaid classDiagram reverse inheritance (<|--) flows child -> parent (left)
  assertArrowAnimationAlignment(
    `classDiagram\n  class Animal\n  class Dog\n  Animal <|-- Dog`,
    'mermaid-class-inheritance-reverse',
  )

  // 6. YAML fan (out / in / both), map (left->center->right), timeline (LR / RL), loop (cw / ccw), block
  for (const dir of ['out', 'in', 'both']) {
    const p = parseDiagramSpec(`type: fan\ndirection: ${dir}\nsource: Hub\ntargets: [A, B, C]`)
    assert.equal(p.ok, true)
    const s = compileDiagram(p.spec)
    const svg = sceneToSvg(s, 'dark')
    if (dir === 'out') assert.ok(svg.includes('keyPoints="0;1"') && !svg.includes('keyPoints="1;0"'))
    if (dir === 'in') assert.ok(svg.includes('keyPoints="1;0"') && !svg.includes('keyPoints="0;1"'))
    if (dir === 'both') assert.ok(svg.includes('keyPoints="0;1"') && svg.includes('keyPoints="1;0"'))
  }

  const mapParsed = parseDiagramSpec(`type: map\nleft:\n  - eyebrow: In\n    items: [Web]\ncenter:\n  title: Core\nright:\n  - eyebrow: Out\n    items: [API]`)
  const mapSvg = sceneToSvg(compileDiagram(mapParsed.spec), 'dark')
  // Both left->center AND center->right must flow forward (0;1), NEVER backwards (1;0)!
  assert.ok(mapSvg.includes('keyPoints="0;1"') && !mapSvg.includes('keyPoints="1;0"'), 'map right column must flow center -> outputs')

  const loopCCW = compileDiagram(parseDiagramSpec(`type: loop\ndirection: ccw\nnodes: [Plan, Act, Verify]`).spec)
  assert.ok(sceneToSvg(loopCCW, 'dark').includes('class="orbitFR"') && sceneToSvg(loopCCW, 'dark').includes('class="spinR"'))

  assertArrowAnimationAlignment(`type: timeline\ndirection: RL\nevents: [Start, Middle, End]`, 'yaml-timeline-RL')
  assertArrowAnimationAlignment(`type: block\ncolumns: 2\nblocks:\n  - { id: a, title: A }\n  - { id: b, title: B }\nedges:\n  - { from: a, to: b, arrow: reverse }`, 'yaml-block-reverse')
})

test('compound subgraphs: disjoint boxes never overlap, subgraph-ID edges create no phantom nodes, nested/transparent/direction TB work', () => {
  // 1. Disjoint sibling subgraphs (Single Agent vs Multi-Agent Team)
  const singleVsMulti = `graph TB
    subgraph Single["🤖 Single Agent"]
      direction TB
      A1["Agent()"] --> T1[Task]
    end
    subgraph Multi["👥 Multi-Agent Team"]
      direction TB
      AT["AgentTeam()"]
      AT --> AG1[Agent 1]
      AT --> AG2[Agent 2]
      AT --> AG3[Agent 3]
    end`
  const svmScene = compileDiagram(mermaidToDiagram(singleVsMulti))
  const svmGroups = svmScene.shapes.filter((s) => s.kind === 'rect' && s.cls === 'soft')
  assert.equal(svmGroups.length, 2, 'two visible sibling group boxes')
  const [g0, g1] = svmGroups
  const overlapX = Math.min(g0.x + g0.w, g1.x + g1.w) - Math.max(g0.x, g1.x)
  const overlapY = Math.min(g0.y + g0.h, g1.y + g1.h) - Math.max(g0.y, g1.y)
  assert.ok(overlapX <= 0 || overlapY <= 0, `sibling subgraphs must not overlap: ${JSON.stringify(svmGroups)}`)

  // 2. Subgraph-ID edges + per-subgraph direction TB inside LR (AgentTeam)
  const agentTeam = `flowchart LR
    subgraph AgentTeam["AgentTeam"]
      direction TB
      A1["Agent 1"]
      A2["Agent 2"]
      A3["Agent 3"]
    end
    Input["Input"] --> AgentTeam
    AgentTeam --> Output["Output"]
    A1 --> A2
    A2 --> A3`
  const atSpec = mermaidToDiagram(agentTeam)
  assert.ok(!atSpec.nodes.some((n) => n.id === 'AgentTeam'), 'AgentTeam must not become a phantom node')
  assert.equal(atSpec.groups[0].direction, 'TB')
  const atScene = compileDiagram(atSpec)
  const byId = Object.fromEntries(atScene.nodes.map((n) => [n.id, n]))
  assert.ok(byId.Input.x < byId.A1.x && byId.A1.x < byId.Output.x, 'Input left of AgentTeam left of Output')
  assert.ok(byId.A1.y < byId.A2.y && byId.A2.y < byId.A3.y, 'A1 -> A2 -> A3 stacked vertically inside TB subgraph')

  // 3. Forward-referenced transparent subgraphs + pills + parallel opposite return edge (Agent Architecture)
  const agentArch = `graph LR
    Start([▶ Start]) --> Agent1
    Agent1 --> Process[⚙ Process]
    Process --> Agent2
    Agent2 --> Output([✓ Output])
    Process -.-> Agent1
    subgraph Agent1[ ]
      Task1[Task] --- AgentIcon1[AI Agent]
      AgentIcon1 --- Tools1[Tools]
    end
    subgraph Agent2[ ]
      Task2[Task] --- AgentIcon2[AI Agent]
      AgentIcon2 --- Tools2[Tools]
    end
    classDef transparent fill:none,stroke:none
    class Agent1,Agent2 transparent`
  const archSpec = mermaidToDiagram(agentArch)
  assert.ok(!archSpec.nodes.some((n) => n.id === 'Agent1' || n.id === 'Agent2'), 'no phantom Agent1/Agent2 nodes')
  assert.equal(archSpec.groups.every((g) => g.transparent === true), true, 'both groups marked transparent')
  assert.equal(archSpec.nodes.find((n) => n.id === 'Start').shape, 'pill')
  const archScene = compileDiagram(archSpec)
  assert.equal(archScene.shapes.filter((s) => s.kind === 'rect' && s.cls === 'soft').length, 0, 'transparent subgraphs draw no visible frame')
  const aById = Object.fromEntries(archScene.nodes.map((n) => [n.id, n]))
  assert.ok(aById.Task1.y < aById.AgentIcon1.y && aById.AgentIcon1.y < aById.Tools1.y, 'isolated subgraph stacks vertically like Mermaid')
  assert.ok(aById.Start.x < aById.AgentIcon1.x && aById.AgentIcon1.x < aById.Process.x && aById.Process.x < aById.AgentIcon2.x && aById.AgentIcon2.x < aById.Output.x)

  // 4. Nested subgraphs preserved with proper containment (Core Components)
  const nested = `graph TB
    subgraph Dev["Development"]
      subgraph S["Single"]
        A[Agent]
      end
      subgraph T["Team"]
        B[AgentTeam]
      end
    end
    A --> B`
  const nestedSpec = mermaidToDiagram(nested)
  assert.equal(nestedSpec.groups.length, 3, 'outer + two inner nested groups preserved')
  assert.equal(nestedSpec.groups.find((g) => g.id === 'S').parent, 'Dev')
  const nestedScene = compileDiagram(nestedSpec)
  const nestedFrames = nestedScene.shapes.filter((s) => s.kind === 'rect' && s.cls === 'soft')
  assert.equal(nestedFrames.length, 3)

  // 5. Subgraph-ID repeated with label + internal cycle (Workflow Discussion)
  const discussion = `graph LR
    Request[User Request] --> Discussion[Discussion]
    subgraph Discussion["Discussion"]
      A1[Agent 1] --> A2[Agent 2]
      A2 --> A3[Agent 3]
      A3 -.next round.-> A1
    end
    Discussion --> Output[Final Output]`
  const discSpec = mermaidToDiagram(discussion)
  assert.ok(!discSpec.nodes.some((n) => n.id === 'Discussion'), 'duplicate Discussion node removed')
  const discScene = compileDiagram(discSpec)
  assert.ok(discScene.nodes.length === 5)

  // 6. Paired labeled vertical edges (BotOS) bow cleanly outward with zero overlapping edge pills
  const botOs = `graph LR
    subgraph "BotOS"
      U["User"] -->|"sends message"| P["Messaging App"]
      P -->|"delivers to"| B["Your Bot"]
      B -->|"asks"| A["AI Agent"]
      A -->|"replies"| B
      B -->|"sends reply"| P
      P -->|"shows reply"| U
    end`
  const botScene = compileDiagram(mermaidToDiagram(botOs))
  const botTags = botScene.shapes.filter((s) => s.kind === 'rect' && s.cls === 'edgeTag')
  assert.equal(botTags.length, 6, 'all 6 BotOS edge labels emitted')
  for (let i = 0; i < botTags.length; i++) {
    for (let j = i + 1; j < botTags.length; j++) {
      const t1 = botTags[i]; const t2 = botTags[j]
      const ox = Math.min(t1.x + t1.w, t2.x + t2.w) - Math.max(t1.x, t2.x)
      const oy = Math.min(t1.y + t1.h, t2.y + t2.h) - Math.max(t1.y, t2.y)
      assert.ok(ox <= 0 || oy <= 0, `BotOS edge tags must not overlap: ${JSON.stringify([t1, t2])}`)
    }
  }

  // 7. Mermaid Markdown backslash escapes in labels (e.g. `1\. Embed`, `\"quote\"`, `\(x\)`) unescape cleanly
  const ragSpec = mermaidToDiagram('graph LR\n  Q[Query] -->|1\\. Embed| E[Query Vector]\n  E -->|2\\. \\"Search\\"| DB[(Vector DB)]')
  assert.equal(ragSpec.edges[0].label, '1. Embed')
  assert.equal(ragSpec.edges[1].label, '2. "Search"')
})

test('Mermaid parity: ER cardinality, HTML/#-entities, <br/> edge labels, Markdown/FA strings, frontmatter, arch/req/venn/state/zenuml, and wide LR width', () => {
  // 1. ER diagram crow's-foot cardinality (`||--o{`, `||--|{`, `}o..|o`)
  const erSpec = mermaidToDiagram('erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ LINE-ITEM : contains')
  assert.ok(erSpec && erSpec.type === 'er')
  assert.equal(erSpec.entities.length, 3)
  assert.equal(erSpec.relations.length, 2)
  assert.equal(erSpec.relations[0].cardinality, '1:N')
  assert.equal(erSpec.relations[1].to, 'LINE-ITEM')

  // 2. HTML entities, Mermaid #-entities, inline HTML tags, and <br/> on edge labels (keeping decoded <file> intact!)
  const entSpec = mermaidToDiagram(
    'flowchart LR\n  A["Read &lt;file&gt;<br/><b>Fast</b>"] -->|"Yes<br/>&quot;OK&quot; &#40;v2&#41;"| B["Quote:#quot; Heart:#9829; #40;ok#41;"]',
  )
  assert.equal(entSpec.nodes[0].title, 'Read <file>')
  assert.equal(entSpec.nodes[0].note, 'Fast')
  assert.equal(entSpec.edges[0].label, 'Yes "OK" (v2)')
  assert.equal(entSpec.nodes[1].title, 'Quote:" Heart:♥ (ok)')

  // 3. Mermaid Markdown strings ("`...`") and FontAwesome icon prefixes (`fab:fa-*`, `fa:fa-*`)
  const mdSpec = mermaidToDiagram('flowchart LR\n  A["`The **cat** in the hat`"] --> B["fab:fa-twitter for peace"] --> C(fa:fa-spinner)')
  assert.equal(mdSpec.nodes[0].title, 'The cat in the hat')
  assert.equal(mdSpec.nodes[1].title, 'for peace')
  assert.equal(mdSpec.nodes[2].title, 'spinner')

  // 4. Mermaid YAML frontmatter (`---\ntitle: ...\n---`) and multi-line `%%{init:...}%%`
  const fmSpec = mermaidToDiagram('---\ntitle: Order Pipeline\n---\n%%{init:\n  {"theme":"base"}\n}%%\nflowchart LR\n  A[Start] --> B[End]')
  assert.ok(fmSpec && fmSpec.eyebrow === 'Order Pipeline')
  assert.equal(fmSpec.nodes.length, 2)

  // 5. architecture-beta spaced ports (`db: L -- R : api`)
  const archSpec = mermaidToDiagram('architecture-beta\n  service db(database)[Database]\n  service api(server)[API]\n  db: L -- R : api')
  assert.ok(archSpec && archSpec.edges.length === 1)

  // 6. requirementDiagram optional element/requirement prefix on relations
  const reqSpec = mermaidToDiagram('requirementDiagram\n  requirement r1 {\n    id: 1\n  }\n  element comp {\n    type: mod\n  }\n  element comp - satisfies -> r1')
  assert.ok(reqSpec && reqSpec.edges.length === 1)

  // 7. venn-beta v11 `set A "Set A" [x, y, r]` and `intersection A B "A & B" [50]`
  const vennSpec = mermaidToDiagram('venn-beta\n  title Overlap\n  set A "Set A" [100, 100, 80]\n  set B "Set B" [160, 100, 80]\n  intersection A B "A & B" [50]')
  assert.ok(vennSpec && vennSpec.sets.length === 2 && vennSpec.unions.length === 1)
  assert.equal(vennSpec.sets[0].title, 'Set A')
  assert.equal(vennSpec.unions[0].title, 'A & B')

  // 8. stateDiagram-v2 composite state (no phantom group node) + <<choice>> diamond
  const stSpec = mermaidToDiagram('stateDiagram-v2\n  state if_ok <<choice>>\n  [*] --> First\n  state First {\n    [*] --> Inner\n  }\n  First --> if_ok\n  if_ok --> Done : yes')
  assert.ok(!stSpec.nodes.some((n) => n.id === 'First'), 'composite state ID should not duplicate as phantom node')
  assert.equal(stSpec.nodes.find((n) => n.id === 'if_ok').shape, 'diamond')

  // 9. ZenUML block call & dashed return arrow
  const zenSpec = mermaidToDiagram('zenuml\n  Client -> Server {\n    data = Database.query();\n    Server --> Client: return data;\n  }')
  assert.ok(zenSpec && zenSpec.actors.length === 3 && zenSpec.messages.length === 3)

  // 10. Wide flat LR graph with 9 columns & edge labels never clips text past canvas width
  const wideLr = 'graph LR\n  A[Step 1] -->|validate input| B[Step 2] -->|parse| C[Step 3] -->|check auth| D[Step 4] -->|plan| E[Step 5] -->|run tool| F[Step 6] -->|hook| G[Step 7] -->|audit log| H[Step 8] -->|emit| I[audit.jsonl]'
  const wideScene = compileDiagram(mermaidToDiagram(wideLr))
  for (const sh of wideScene.shapes) {
    if (sh.kind === 'text') {
      assert.ok(sh.x >= 0 && sh.x <= wideScene.width, `text "${sh.text}" x=${sh.x} must stay within width=${wideScene.width}`)
    }
  }

  // 11. Smart Strategy Flow (TB decision chain with multi-rank Yes skip-edges & wide subgraph headers):
  //     each subgraph header fits inside its frame, skip-edges route on distinct nested outer lanes, and 0 edge tags overlap
  const smartFlow = `flowchart TD
    START[Over Budget?] --> S1
    subgraph S1["Step 1: Summarize Tools"]
      ST[LLM summarizes tool outputs]
    end
    S1 --> C1{Under budget?}
    C1 -->|Yes| DONE[Done]
    C1 -->|No| S2
    subgraph S2["Step 2: Truncate Tools"]
      TT[Truncate remaining outputs]
    end
    S2 --> C2{Under budget?}
    C2 -->|Yes| DONE
    C2 -->|No| S3
    subgraph S3["Step 3: Sliding Window"]
      SW[Keep recent messages]
    end
    S3 --> C3{Under budget?}
    C3 -->|Yes| DONE
    C3 -->|No| S4
    subgraph S4["Step 4: Summarize History"]
      SH[LLM summarizes conversation]
    end
    S4 --> DONE`
  const sfScene = compileDiagram(mermaidToDiagram(smartFlow))
  const sfFrames = sfScene.shapes.filter((s) => s.kind === 'rect' && s.cls === 'soft')
  const sfHeaders = sfScene.shapes.filter((s) => s.kind === 'text' && s.cls === 'eb')
  assert.equal(sfFrames.length, 4)
  for (let i = 0; i < sfHeaders.length; i++) {
    const hdr = sfHeaders[i]
    const frm = sfFrames[i]
    const approxW = hdr.text.length * 8.4 + 20
    assert.ok(frm.w >= approxW, `subgraph header "${hdr.text}" (~${approxW}px) must fit inside frame width ${frm.w}px`)
  }
  const sfTags = sfScene.shapes.filter((s) => s.kind === 'rect' && s.cls === 'edgeTag')
  assert.equal(sfTags.length, 6, 'all 6 Yes/No edge labels emitted')
  for (let i = 0; i < sfTags.length; i++) {
    assert.ok(sfTags[i].x >= 0 && sfTags[i].x + sfTags[i].w <= sfScene.width, 'edge tag within canvas')
    for (let j = i + 1; j < sfTags.length; j++) {
      const a = sfTags[i]; const b = sfTags[j]
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      assert.ok(ox <= 0 || oy <= 0, `Smart Strategy Flow tags must not overlap: ${JSON.stringify([a, b])}`)
    }
  }
})
