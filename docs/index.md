---
title: PraisonAI Diagram
description: Turn clean YAML (or any of the 24 Mermaid types) into interactive, animated walkthroughs — zero dependencies.
---

# PraisonAI Diagram

Click any card below, press **Play**, or use `←` / `→` to step through:

```diagram
type: flow
eyebrow: How It Works
label: "Author clean YAML or paste Mermaid to compile interactive, offline animated diagrams."
numbered: true
steps:
  - title: Author YAML
    note: "24 diagram types"
    description: "Describe flows, charts, and architecture in readable YAML with click-to-inspect notes, code, and links."
    code: "type: flow\nsteps:\n  - title: Build\n  - title: Ship"
  - title: Or Paste Mermaid
    note: "All 24 types supported"
    description: "Drop in existing Mermaid syntax anytime, or convert it to YAML in one click."
    code: "flowchart LR\n  A --> B --> C"
  - title: Interactive Stage
    note: "0 deps · ~45 kB"
    description: "Play/Pause stepping, hover path focus, pan/zoom, and light/dark themes run 100% locally."
    highlight: true
  - title: Share & Export
    note: "SVG · PNG · HTML"
    description: "Export animated SVG, 2x PNG, single-file offline HTML, or share stateless links."
    code: "aidiagram html diagram.yaml --out diagram.html"
back:
  from: 4
  to: 1
  label: "iterate live"
```

> **[Open Live Playground →](https://praison.ai/diagram/)** — edit YAML, test all 24 Mermaid types, convert to YAML in 1 click, and export SVG, 2x PNG, or offline HTML with zero sign-up.

## Write YAML in 5 Seconds

```yaml
type: flow
numbered: true
steps:
  - title: Open PR
    note: "Run tests"
    code: "pytest && ruff check ."
  - title: Review
    highlight: true
  - title: Ship
```

**Install & render anywhere:**

```bash
pip install aidiagram && aidiagram html workflow.yaml --out workflow.html   # Python CLI / offline HTML
npm install aidiagram-js                                                    # Web Component / React / JS
```

## Why PraisonAI Diagram?

| Capability | Classic Mermaid | PraisonAI Diagram |
|---|---|---|
| Authoring format | Mermaid only | **YAML-first** + all **24 Mermaid types** |
| Interactivity | Static SVG | **Play/Pause**, `←`/`→`, hover focus, pan & zoom |
| Click-to-inspect metadata | No | **`description`**, copyable **`code`**, **`href`** links |
| Animated directional pulses | No | Built-in (reduced-motion safe) |
| Runtime bundle | ~2.8 MB | **0 dependencies** (~45 kB gzip) |

## Explore

- **[Quick Start](/docs/getting-started/quickstart)** — Build your first diagram in 60 seconds.
- **[All 24 Diagrams](/docs/layouts)** — Live interactive YAML examples for every diagram type.
- **[YAML Reference](/docs/reference/spec)** — Full schema, tokens, frame modes, and security guarantees.
- **[Mermaid Compatibility](/docs/getting-started/mermaid)** — All 24 supported Mermaid types and fallback rules.
- **[Arrows & Animation](/docs/guides/arrows-and-directions)** — Directions (`LR`/`RL`/`TB`/`BT`), reverse, and bidirectional flows.
- **[PraisonAIUI Integration](/docs/guides/praisonaiui)** — Embed `diagram` YAML and Mermaid blocks in docs sites.
