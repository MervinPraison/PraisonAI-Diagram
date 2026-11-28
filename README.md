# PraisonAI Diagram (`aidiagram`)

Turn supported Mermaid flowcharts and sequence diagrams into interactive, offline-ready, step-by-step animated walkthroughs — with zero runtime dependencies.

Authors keep writing ordinary Mermaid Markdown. Integrated sites render an interactive walkthrough (keyboard stepping, Play/Pause, hover path highlighting, pan/zoom, fullscreen, source copy, and animated SVG + 2x PNG export) when the entire diagram can be faithfully preserved, and fall back to classic Mermaid without silently dropping arrows, notes, or comments.

## Python (`aidiagram`)

```bash
python -m pip install aidiagram
aidiagram html workflow.mmd --out workflow.html
```

```python
from aidiagram import write_interactive_html, mermaid_to_diagram

write_interactive_html("workflow.mmd", "workflow.html", theme="dark", accent="amber")
```

Exported HTML pages work completely offline (`file://`), require zero CDN calls, and embed an accessible copy of the Apache-2.0 license and attribution notices.

## Browser / JavaScript (`aidiagram-js`)

```bash
npm install aidiagram-js
```

```html
<script type="module">
  import 'aidiagram-js'
</script>

<praisonai-diagram theme="auto" accent="amber">
flowchart LR
  A[Open pull request] --> B[Review changes]
  B --> C[Maintainer decides whether to merge]
</praisonai-diagram>
```

## Supported Mermaid Subset (Strict Semantic Fidelity)

| Input | Behaviour |
|---|---|
| `flowchart` / `graph` (`LR`, `TB`, `TD`, ≤ 14 nodes) | Interactive graph with subgraphs (1 level), chained arrows, `&` fan-in/out, edge labels, solid/dashed/thick, bidirectional (`<-->`, `<==>`, `<-.->`), and undirected (`---`) connectors |
| `sequenceDiagram` (≤ 6 actors) | Interactive sequence with `participant`/`actor` aliases, solid/dashed arrows, self-calls, `autonumber`, and `Note over / left of / right of` |
| Unsupported / oversized / opted-out (`gantt`, `erDiagram`, `quadrantChart`, `RL`/`BT`, nested subgraphs, `alt`/`loop`/`rect`/`box`, `click`, `direction`, `o--o`/`x--x`, truncated fences, `%% diagram: off`, `%% visual: off`) | Fails closed (`null`): host passes the verbatim original Mermaid source (including comments) unchanged to Mermaid.js, or displays the preserved source in standalone mode |

## Repository Layout

- `packages/pypi/aidiagram/` — Public Python package (`aidiagram` on PyPI) with bundled versioned browser runtime
- `web/` — Zero-dependency ESM engine, 8 built-in layouts, Mermaid importer, `<praisonai-diagram>` Web Component, TypeScript declarations, tests, and interactive gallery
- `tests/` — Shared Mermaid fidelity and offline HTML license regression tests

## License

Licensed under the **Apache License, Version 2.0**. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
