# PraisonAI Diagram (`aidiagram-js`)

**YAML-first interactive diagrams** with **24 built-in layouts** and drop-in compatibility for **all 24 official Mermaid diagram types** — offline-ready, step-by-step animated walkthroughs with zero runtime dependencies.

Write clean PraisonAI YAML with click-to-inspect `description`, copyable `code`, and `href` links (or paste existing Mermaid syntax as a compatibility option). Readers get keyboard stepping, Play/Pause walkthroughs, hover path focus, pan/zoom, fullscreen, source copy, and animated SVG & 2x PNG export.

> **Live Playground:** https://praison.ai/diagram/ · **Docs & Gallery:** https://diagram.praison.ai  
> **Python users:** install the companion package [`aidiagram`](https://pypi.org/project/aidiagram/) from PyPI (`pip install aidiagram`).

## Install

```bash
npm install aidiagram-js
# or canonical brand alias:
npm install praisonai-diagram
```

## Quick start (HTML / Web Component)

```html
<script type="module">
  import 'aidiagram-js'
</script>

<praisonai-diagram theme="auto" accent="amber" frame="card">
type: flow
eyebrow: Release Pipeline
numbered: true
steps:
  - title: Open PR
    note: "Run tests"
  - title: Review
    note: "Approve changes"
    highlight: true
  - title: Merge
    note: "Ship release"
</praisonai-diagram>
```

*(Any of the 24 official Mermaid diagram types also render directly inside `<praisonai-diagram>`.)*

### Frame Modes & Attribution Link

Control the outer chrome and subtle link via HTML attributes, YAML fields, or Mermaid `%% diagram:` directives:

- **`frame="card"`** *(default)*: full rounded card + top toolbar + subtle `PraisonAI Diagram` footer link.
- **`frame="minimal"`**: frameless stage with a compact hover/focus toolbar above the diagram + subtle corner link.
- **`frame="none"`**: pure frameless interactive SVG (zero toolbar, link hidden by default).
- **`attribution="false"`**: hides the `PraisonAI Diagram` link cleanly (`%% diagram: frame=minimal, attribution=false` in Mermaid).

The Web Component registers `<praisonai-diagram>` (primary), `<ai-diagram>`, and `<praisonai-visual>` (legacy alias) using distinct constructors so multiple tags can coexist in the same document.

## Programmatic API & Framework Integrations

### React (`aidiagram-js/react`)

```tsx
import { useRef } from 'react'
import { PraisonDiagram } from 'aidiagram-js/react'
import type { PraisonaiDiagramElement } from 'aidiagram-js'

export function Walkthrough({ spec }: { spec: string }) {
  const ref = useRef<PraisonaiDiagramElement>(null)
  return (
    <PraisonDiagram
      ref={ref}
      spec={spec}
      theme="auto"
      accent="amber"
      onSelect={(detail) => console.log(detail.node?.id)}
    />
  )
}
```

### Remark / Astro / MDX (`aidiagram-js/remark`)

```ts
import remarkPraisonaiDiagram from 'aidiagram-js/remark'

export default {
  markdown: {
    remarkPlugins: [[remarkPraisonaiDiagram, { theme: 'auto', accent: 'amber' }]],
  },
}
```

### Strict CSP & Live Theme Sync

- `<praisonai-diagram>` attaches a cached module-level `CSSStyleSheet` via `shadowRoot.adoptedStyleSheets` (no inline `<style>` tag under strict `style-src-elem 'self'`). For legacy fallback hash allowlisting, import `ELEMENT_CSS_SHA256` from `aidiagram-js/styles`.
- `theme="auto"` automatically observes `document.documentElement` (`class`, `data-theme`) and `prefers-color-scheme` changes.
- 2x PNG export uses `data:image/svg+xml;charset=utf-8,...` URIs so strict `img-src 'self' data:` CSP passes without `blob:`.
- Programmatic element methods: `play()`, `pause()`, `step(delta)`, `select(idOrIndex)`, `clearSelection()`, `highlightPath(from, to)`, `getNodeRect(nodeId)`, plus `::part(root|toolbar|stage|svg|inspector|hint|error)` hooks.

### Node.js CLI & JSON Schema

```bash
npx aidiagram-js html diagram.yaml --out diagram.html
npx aidiagram-js validate docs/
npx aidiagram-js svg diagram.yaml --out-dir docs/images
npx aidiagram-js readme README.md
```

JSON Schema for all 24 layouts is exported at `aidiagram-js/schema` (`schema/diagram.schema.json`).

### Core Engine

```js
import { parseDiagramSpec, compileDiagram, mermaidToDiagram, sceneToSvg, renderInteractiveHtml } from 'aidiagram-js'

const spec = mermaidToDiagram(`
flowchart LR
  A[Client] <--> B[Server]
`)
if (spec) {
  const scene = compileDiagram(spec)
  const svg = sceneToSvg(scene, 'dark')
}
const html = renderInteractiveHtml('type: flow\nsteps: [Client, Server]', { theme: 'dark' })
```

### Supported Mermaid coverage (strict semantic fidelity)

| Mermaid construct | Behaviour |
|---|---|
| `flowchart` / `graph` (`LR`/`RL`/`TB`/`TD`/`BT`, ≤ 36 nodes) | Recursive nested & transparent subgraphs, per-subgraph `direction`, paired bowed edges, nested outer `TB` skip-lanes, v11 `@{}` shapes, HTML/`#`-entities, Markdown strings, `fa:` prefixes, YAML frontmatter, chained/bidirectional/undirected arrows, and `click` links |
| `sequenceDiagram` (≤ 10 actors), `zenuml` | `participant`/`actor` aliases, solid/dashed/bidirectional arrows, self-calls, `autonumber`, `Note over / left of / right of`, `box`, and `alt`/`opt`/`loop`/`par`/`critical`/`break`/`rect` frames |
| Charts & engineering (`pie`, `xychart-beta`, `gantt`, `quadrantChart`, `radar-beta`, `treemap-beta`, `sankey-beta`, `venn-beta`, `classDiagram`, `erDiagram`, `stateDiagram-v2`, `mindmap`, `timeline`, `gitGraph`, `journey`, `kanban`, `packet-beta`, `block-beta`, `architecture-beta`, `C4*`, `requirementDiagram`) | Upgraded natively with zero external dependencies |
| Opt-out (`%% diagram: off` or `%% visual: off`), `o--o`/`x--x`, unclosed subgraphs/frames, truncated streaming fences | Returns `null` from importer; host falls back to Mermaid.js unchanged (or displays the preserved source in standalone mode) |

### Native interactive layouts

In addition to Mermaid, `aidiagram-js` ships **24 built-in layouts** (`flow`, `fan`, `loop`, `stack`, `timeline`, `map`, `graph`, `sequence`, `pie`, `xychart`, `gantt`, `quadrant`, `radar`, `treemap`, `sankey`, `venn`, `class`, `er`, `mindmap`, `gitgraph`, `journey`, `kanban`, `packet`, `block`), plus custom layout plugins via `registerLayout(name, fn)`.

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE) for full terms and attribution notices.
