# PraisonAI Diagram

**YAML-first interactive diagrams with 24 native layouts and built-in support for all 24 official Mermaid types — offline-ready, animated walkthroughs with zero runtime dependencies.**

> **Live Playground:** https://praison.ai/diagram/ · **Docs:** https://diagram.praison.ai/

[![Docs](https://img.shields.io/badge/Docs-diagram.praison.ai-blue)](https://diagram.praison.ai)
[![Playground](https://img.shields.io/badge/Playground-praison.ai%2Fdiagram-amber)](https://praison.ai/diagram/)
[![PyPI](https://img.shields.io/pypi/v/aidiagram?label=PyPI%20aidiagram)](https://pypi.org/project/aidiagram/)
[![npm](https://img.shields.io/npm/v/aidiagram-js?label=npm%20aidiagram-js)](https://www.npmjs.com/package/aidiagram-js)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

<a href="https://diagram.praison.ai/" title="Open interactive walkthrough on diagram.praison.ai">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/hero-light.svg" />
  <img alt="PraisonAI Diagram turns YAML specs or Mermaid Markdown into interactive animated walkthroughs" src="./docs/images/hero-light.svg" width="680" />
</picture>
</a>

<sub>▶ <a href="https://diagram.praison.ai/">Open interactive docs</a> · <a href="https://praison.ai/diagram/">Launch live playground</a> · <a href="https://diagram.praison.ai/docs/guides/github-readme">Add animated diagrams to your own GitHub README</a></sub>

Write clean, readable **PraisonAI YAML** across **24 built-in interactive layouts** (with click-to-inspect descriptions, copyable CLI code snippets, and links) — or drop in any of the **24 official Mermaid diagram types** as a built-in compatibility option (with 1-click **Convert to YAML** in the playground). Readers get **Play/Pause walkthroughs**, **keyboard stepping (`←` / `→`)**, **hover path focus**, **drag-pan & zoom**, **fullscreen**, and **1-click animated SVG + 2x PNG export**.

---

## Step-by-Step Quick Start

### Option 1 — Node.js / npm / React / Astro / Next.js (`praisonai-diagram` / `aidiagram-js`)

1. **Install from npm (zero runtime dependencies, pure ESM):**
   ```bash
   npm install praisonai-diagram
   # or directly: npm install aidiagram-js
   ```
2. **Drop `<praisonai-diagram>` onto any page** *(strict-CSP `adoptedStyleSheets`, live `theme="auto"` sync, `data:` URI 2x PNG export)*:
   ```html
   <script type="module">
     import 'praisonai-diagram'
   </script>

   <praisonai-diagram theme="auto" accent="amber">
   type: flow
   eyebrow: Pipeline
   steps:
     - title: Author YAML
       note: "24 native layouts"
       status: pass
       badge: OK
     - title: Interactive Render
       note: "Play · Pan · Export"
       highlight: true
   </praisonai-diagram>
   ```
   *(Paste Mermaid inside `<praisonai-diagram>` whenever you need Mermaid compatibility.)*
3. **React / Next.js / Astro Island:**
   ```tsx
   import { PraisonDiagram } from 'praisonai-diagram/react'

   export function Demo({ spec }: { spec: string }) {
     return <PraisonDiagram spec={spec} theme="auto" accent="amber" />
   }
   ```
4. **Astro / MDX / Markdown Remark plugin (` ```diagram ` & ` ```mermaid ` fences):**
   ```ts
   import remarkPraisonaiDiagram from 'praisonai-diagram/remark'
   ```
5. **Node.js CLI (`html`, `validate`, `svg`, `readme`):**
   ```bash
   npx praisonai-diagram html workflow.yaml --out workflow.html
   npx praisonai-diagram validate docs/
   ```
   *(JSON Schema for VS Code YAML autocomplete exported at `aidiagram-js/schema`.)*

### Option 2 — Python CLI & Offline HTML (`aidiagram`)

1. **Install from PyPI:**
   ```bash
   python -m pip install aidiagram
   ```
2. **Create a PraisonAI YAML diagram (`workflow.yaml`):**
   ```yaml
   type: flow
   eyebrow: Release Pipeline
   numbered: true
   steps:
     - title: Open PR
       note: "Run tests & lint"
       description: "CI validates every change automatically."
       code: "pytest && ruff check ."
     - title: Review
       note: "Architecture check"
       highlight: true
     - title: Ship
       note: "Tag & publish"
   ```
   *(Standard Mermaid `.mmd` files work identically too.)*
3. **Export a self-contained offline HTML page:**
   ```bash
   aidiagram html workflow.yaml --out workflow.html
   ```
4. **Open `workflow.html`** directly in any browser (`file://`, zero CDN calls, Apache-2.0 license + notices embedded).

**Python API:**
```python
from aidiagram import write_interactive_html, mermaid_to_diagram

write_interactive_html("workflow.yaml", "workflow.html", theme="dark", accent="amber")
spec = mermaid_to_diagram("flowchart LR\n  A <--> B\n")  # Mermaid compatibility
```

### Option 3 — Programmatic JS Engine (`aidiagram-js`)

```js
import { parseDiagramSpec, compileDiagram, sceneToSvg, renderInteractiveHtml } from 'aidiagram-js'

const parsed = parseDiagramSpec('type: flow\nsteps:\n  - title: Client\n  - title: Server\n')
if (parsed.ok) {
  const svg = sceneToSvg(compileDiagram(parsed.spec), 'dark')
}
const html = renderInteractiveHtml('type: flow\nsteps: [Client, Server]', { theme: 'dark' })
```

### Option 4 — Docs Sites (`PraisonAIUI`)

1. **Use ```` ```diagram ```` YAML fences** for all **24 native layouts** with rich click-to-inspect `description`, copyable `code` snippets, and clickable `href` links.
2. **Existing ```` ```mermaid ```` fences still work automatically** — all 24 official Mermaid diagram types upgrade with a 1-click **Classic** toggle.
3. **Customize frame chrome or opt out per block** using YAML fields or Mermaid comments:
   - `frame: minimal` (or `%% diagram: frame=minimal`) — frameless stage with floating hover toolbar
   - `frame: none` (or `%% diagram: frame=none`) — pure frameless interactive SVG
   - `attribution: false` (or `%% diagram: attribution=false`) — hide the subtle `PraisonAI Diagram` link
   - `%% diagram: off` — keep a Mermaid block on classic Mermaid.js permanently

> **Live Playground:** https://praison.ai/diagram/ · **Interactive Docs & Gallery:** https://diagram.praison.ai

---

## Mermaid Drop-in Examples (Zero Silent Loss)

### Bidirectional Sync (`A <--> B`)

```mermaid
flowchart LR
  A["Client State<br/>Browser / CLI"] <-->|"Sync"| B["Server State<br/>API / Store"]
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/bidir-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/bidir-light.svg" />
  <img alt="Bidirectional flowchart preserving arrowheads on both ends of A and B" src="./docs/images/bidir-light.svg" width="880" />
</picture>

### Sequence Diagram with Participant Notes

```mermaid
sequenceDiagram
  autonumber
  participant A as Author
  participant B as Reviewer
  A->>B: Open pull request
  Note over B: Manual approval required
  B-->>A: Approved & ready
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/seq-note-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/seq-note-light.svg" />
  <img alt="Sequence diagram showing Note over Reviewer anchored on the lifeline" src="./docs/images/seq-note-light.svg" width="880" />
</picture>

### Strict Fidelity Contract (All 24 Mermaid Diagram Types)

| Mermaid Input | Result |
|---|---|
| `flowchart` / `graph` (`LR`, `RL`, `TB`, `TD`, `BT`, ≤ 36 nodes), recursive nested & transparent `subgraph`s, per-subgraph `direction`, paired bowed edges, nested outer `TB` skip-lanes, v11 `@{}` shapes, HTML/`#`-entities, Markdown strings, `fa:` prefixes, YAML frontmatter, `<-->` / `---` / `-->` / `-.->` / `==>` | Upgraded to interactive graph walkthrough (concentric nested subgraphs → `stack`) |
| `sequenceDiagram` (≤ 10 actors), `autonumber`, `Note over / left of / right of`, `alt`/`opt`/`loop`/`par`/`critical`/`break`/`rect`/`box`, `<<->>`, spaced names, `zenuml` | Upgraded to interactive sequence walkthrough |
| `pie`, `xychart-beta`, `gantt`, `quadrantChart`, `radar-beta`, `treemap-beta`, `sankey-beta`, `venn-beta`, `classDiagram`, `erDiagram`, `stateDiagram-v2`, `mindmap`, `timeline`, `gitGraph`, `journey`, `kanban`, `packet-beta`, `block-beta`, `architecture-beta`, `C4Context`..`C4Deployment`, `requirementDiagram` | Upgraded to native interactive layout |
| `%% diagram: off` / `%% visual: off`, cross-endpoints (`o--o`/`x--x`), unclosed subgraphs/frames, truncated streaming fences | Fails closed (`null`) — original source passed unchanged to Mermaid.js (or shown with Copy in standalone mode) |

---

## All 24 Built-in Interactive Layouts

Every layout supports light & dark themes, 4 accent presets (`amber`, `indigo`, `teal`, `rose`), click-to-inspect `description`/`code`/`href`, keyboard navigation, and animated SVG + 2x PNG export. See the [full 24-layout gallery](./docs/layouts/index.md) (core 8 editorial layouts + 16 chart, engineering, and workflow layouts):

| Layout | Best For | Docs Guide |
|---|---|---|
| **`flow`** | Sequential steps with optional return/rollback arrow | [docs/layouts/flow.md](./docs/layouts/flow.md) |
| **`graph`** | Multi-branch DAGs, cycles, subgraphs, bidirectional flows | [docs/layouts/graph.md](./docs/layouts/graph.md) |
| **`sequence`** | Protocols, API handshakes, self-calls, participant notes | [docs/layouts/sequence.md](./docs/layouts/sequence.md) |
| **`loop`** | Continuous autonomous cycles (Plan → Act → Observe → Reflect) | [docs/layouts/loop.md](./docs/layouts/loop.md) |
| **`stack`** | Concentric architecture or control layers | [docs/layouts/stack.md](./docs/layouts/stack.md) |
| **`fan`** | One source fanning out to 2–10 backends or tools | [docs/layouts/fan.md](./docs/layouts/fan.md) |
| **`timeline`** | Ordered lifecycle events or hooks along one run | [docs/layouts/timeline.md](./docs/layouts/timeline.md) |
| **`map`** | 3-column Inputs → Core Platform → Outputs ecosystem map | [docs/layouts/map.md](./docs/layouts/map.md) |

### 1. Flow — Pipeline with Rollback

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/flow-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/flow-light.svg" />
  <img alt="Flow layout showing a 4-step pipeline with an animated rollback arrow" src="./docs/images/flow-light.svg" width="880" />
</picture>

<details>
<summary>View YAML spec</summary>

```yaml
type: flow
label: "OpenShip turns a feature branch into a reviewed, CI-green draft PR."
eyebrow: Flow · 4-step pipeline
numbered: true
steps:
  - {title: praisonai ship, note: "Secret guard, AI PR text, draft PR"}
  - {title: Self-Review, note: "Lockfile-filtered diff, typed findings"}
  - {title: PR Steward, note: "Fix CI, conflicts & threads (3-try cap)", highlight: true}
  - {title: Approvals & Merge, note: ".praisonai/approvals.yml; human merges", fallback: true}
back: {from: 4, to: 3, label: "changes requested"}
```
</details>

### 2. Graph — Layered Multi-Agent DAG

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/graph-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/graph-light.svg" />
  <img alt="Graph layout showing a layered multi-agent routing DAG with retry arc" src="./docs/images/graph-light.svg" width="880" />
</picture>

<details>
<summary>View YAML spec</summary>

```yaml
type: graph
label: "Incoming requests route through policy guardrails to specialized agents and a verifier."
eyebrow: Graph · Multi-Agent DAG
direction: LR
nodes:
  - {id: client, title: Client, note: "Web · CLI · Bot"}
  - {id: router, title: Router Agent, note: "Intent + policy", highlight: true}
  - {id: coder, title: Code Agent, note: "Repo + tests"}
  - {id: docs, title: Research Agent, note: "Docs + RAG"}
  - {id: verify, title: Verifier, note: "Quality gate"}
edges:
  - {from: client, to: router, label: "prompt"}
  - {from: router, to: coder, label: "code"}
  - {from: router, to: docs, label: "lookup"}
  - {from: coder, to: verify, label: "patch"}
  - {from: docs, to: verify, label: "citations"}
  - {from: verify, to: router, label: "retry", fallback: true}
```
</details>

### 3. Sequence — Streaming Handshake with Notes

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/sequence-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/sequence-light.svg" />
  <img alt="Sequence layout showing a WebSocket ticket handshake with self-call and participant note" src="./docs/images/sequence-light.svg" width="880" />
</picture>

### 4. Loop — Autonomous Agent Cycle

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/loop-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/loop-light.svg" />
  <img alt="Loop layout showing Plan, Act, Observe, and Reflect orbiting a central invariant" src="./docs/images/loop-light.svg" width="880" />
</picture>

### 5. Stack — Concentric Control Layers

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/stack-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/stack-light.svg" />
  <img alt="Stack layout showing Prompt inside Context inside Harness" src="./docs/images/stack-light.svg" width="880" />
</picture>

### 6. Fan — One Agent to Eight Backends

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/fan-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/fan-light.svg" />
  <img alt="Fan layout showing one Agent fanning out to eight sandbox backends" src="./docs/images/fan-light.svg" width="880" />
</picture>

### 7. Timeline — Lifecycle Hooks

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/timeline-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/timeline-light.svg" />
  <img alt="Timeline layout showing six ordered hook events during an agent run" src="./docs/images/timeline-light.svg" width="880" />
</picture>

### 8. Map — Ecosystem Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/map-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/map-light.svg" />
  <img alt="Map layout showing inputs on the left, core platform in the center, and models on the right" src="./docs/images/map-light.svg" width="880" />
</picture>

---

## Interactive Playground & Documentation Site

- **Browse the interactive docs locally with PraisonAIUI:**
  ```bash
  pip install aiui
  aiui validate --strict
  aiui build --output aiui-output/
  aiui serve --output aiui-output/ --port 8000
  ```
- **Try the live browser playground** (`web/examples/index.html`):
  ```bash
  cd web && npm run serve
  # Open http://127.0.0.1:4173/examples/index.html
  ```

### Documentation Map

- [Overview & Quick Start](./docs/getting-started/quickstart.md)
- [Keep Writing Mermaid](./docs/getting-started/mermaid.md)
- [All 24 Layout Guides](./docs/layouts/index.md) — [Flow](./docs/layouts/flow.md) · [Graph](./docs/layouts/graph.md) · [Sequence](./docs/layouts/sequence.md) · [Loop](./docs/layouts/loop.md) · [Stack](./docs/layouts/stack.md) · [Fan](./docs/layouts/fan.md) · [Timeline](./docs/layouts/timeline.md) · [Map](./docs/layouts/map.md) · [+16 Charts, Engineering & Workflows](./docs/layouts/index.md)
- [Web Component & Custom Plugins](./docs/guides/web-component.md)
- [Python CLI & API](./docs/guides/python-cli.md)
- [PraisonAIUI Integration](./docs/guides/praisonaiui.md)
- [GitHub README.md Animated Diagrams & Action](./docs/guides/github-readme.md)
- [Spec, Tokens & Security Reference](./docs/reference/spec.md)

## License

Licensed under the **Apache License, Version 2.0**. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
