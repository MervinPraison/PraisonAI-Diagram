# PraisonAI Diagram (`aidiagram-js`)

Turn all 24 official Mermaid diagram types into interactive, offline-ready, step-by-step animated walkthroughs — with zero runtime dependencies.

Authors keep writing ordinary Mermaid Markdown. Integrated sites render an interactive walkthrough (keyboard stepping, Play/Pause, hover path focus, pan/zoom, fullscreen, source copy, and animated SVG & 2x PNG export) when the full diagram can be faithfully preserved, and fall back to classic Mermaid without losing a single arrow, note, or comment.

> **Live Docs & Interactive Gallery:** https://diagram.praison.ai  
> **Python users:** install the companion package [`aidiagram`](https://pypi.org/project/aidiagram/) from PyPI (`pip install aidiagram`).

## Install

```bash
npm install aidiagram-js
```

## Quick start (HTML / Web Component)

```html
<script type="module">
  import 'aidiagram-js'
</script>

<praisonai-diagram theme="auto" accent="amber" frame="card">
flowchart LR
  A[Open pull request] --> B[Review changes]
  B --> C[Maintainer decides whether to merge]
</praisonai-diagram>
```

### Frame Modes & Attribution Link

Control the outer chrome and subtle link via HTML attributes, YAML fields, or Mermaid `%% diagram:` directives:

- **`frame="card"`** *(default)*: full rounded card + top toolbar + subtle `PraisonAI Diagram` footer link.
- **`frame="minimal"`**: frameless stage with a compact hover/focus toolbar above the diagram + subtle corner link.
- **`frame="none"`**: pure frameless interactive SVG (zero toolbar, link hidden by default).
- **`attribution="false"`**: hides the `PraisonAI Diagram` link cleanly (`%% diagram: frame=minimal, attribution=false` in Mermaid).

The Web Component registers `<praisonai-diagram>` (primary), `<ai-diagram>`, and `<praisonai-visual>` (legacy alias) using distinct constructors so multiple tags can coexist in the same document.

## Programmatic API

```js
import { parseDiagramSpec, compileDiagram, mermaidToDiagram, sceneToSvg } from 'aidiagram-js'

const spec = mermaidToDiagram(`
flowchart LR
  A[Client] <--> B[Server]
`)
if (spec) {
  const scene = compileDiagram(spec)
  const svg = sceneToSvg(scene, 'dark')
}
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
