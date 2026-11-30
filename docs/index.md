---
title: PraisonAI Diagram
description: Author clean YAML specs (or drop in any of the 24 official Mermaid types) to render interactive, offline animated walkthroughs.
---

# PraisonAI Diagram

**PraisonAI Diagram** (`aidiagram` on PyPI, `aidiagram-js` on npm) is a **YAML-first interactive diagram engine** with **built-in compatibility for all 24 official Mermaid diagram types** — turning readable specs into theme-aware, step-by-step animated walkthroughs with zero runtime dependencies.

> **Try it live now:** Open the **[PraisonAI Diagram Live Playground (praison.ai/diagram/)](https://praison.ai/diagram/)** — write native **PraisonAI YAML** (with rich descriptions, copyable code snippets, and links), switch to the **Mermaid** tab to test any of the 24 official types, click **Convert to YAML →**, share stateless links, and export animated SVG, 2x PNG, or offline HTML with zero sign-up.

Click any node below, press **Play**, or press `←` / `→` to inspect the YAML-powered interactive walkthrough:

```diagram
type: flow
eyebrow: YAML-First Pipeline
label: "Write readable PraisonAI YAML (or paste Mermaid) to render interactive, offline-ready walkthroughs."
numbered: true
steps:
  - title: Author YAML
    note: "24 native layouts"
    description: "Describe flows, loops, stacks, charts, and architecture with clean YAML plus click-to-inspect notes, code snippets, and links."
    code: "type: flow\neyebrow: Pipeline\nsteps: [...]"
  - title: Or Paste Mermaid
    note: "All 24 types supported"
    description: "Drop in existing Mermaid flowcharts, sequences, ERDs, or charts as a compatibility option — or convert them to YAML in one click."
    code: "flowchart LR\n  A --> B --> C"
  - title: Compile & Animate
    note: "0 dependencies · ~45 kB"
    description: "Direction-accurate SVG pulses, hover path focus, Play/Pause stepping, and dark/light theming run 100% locally."
    highlight: true
  - title: Ship Everywhere
    note: "HTML · Docs · WordPress"
    description: "Export animated SVG, 2x PNG, or single-file offline HTML — or embed in PraisonAIUI docs and WordPress."
    code: "aidiagram html diagram.yaml --out diagram.html"
back:
  from: 3
  to: 0
  label: "iterate in live playground"
```

## 3 Steps to Your First Diagram

1. **Install** the runtime you need:
   - Python CLI / offline HTML: `pip install aidiagram`
   - Browser / React / JS: `npm install aidiagram-js`
   - WordPress plugin: install `PraisonAI Diagram` (Gutenberg block + shortcode + Mermaid auto-upgrade)
2. **Write clean PraisonAI YAML** across **24 native interactive layouts** (`flow`, `loop`, `stack`, `fan`, `map`, `timeline`, `graph`, `sequence`, `pie`, `xychart`, `gantt`, `er`, `kanban`, `mindmap`, and more) with click-to-inspect `description`, copyable `code`, and `href` links — or drop in any of the **24 official Mermaid diagram types** as a built-in compatibility option.
3. **Render** interactively in the browser, export a single offline HTML file (`aidiagram html`), or embed directly into a PraisonAIUI docs site or WordPress.

## Why PraisonAI YAML?

| Feature | Classic Static Mermaid | PraisonAI Diagram (YAML + Mermaid Support) |
|---|---|---|
| **YAML-first declarative specs** (24 native layouts) | No | **Primary format** |
| **Click-to-inspect** descriptions, copyable CLI snippets, & links | No | Built-in (`description`, `code`, `href`) |
| Step-by-step **Play / Pause** & `←` / `→` walkthrough | No | Built-in |
| **Hover path focus** (highlights connected edges & nodes) | No | Built-in |
| **Direction-accurate animated pulses** (forward, reverse, bidirectional, reduced-motion safe) | No | Built-in |
| **All 24 official Mermaid diagram types** (plus 1-click **Convert to YAML**) | Yes | Built-in compatibility |
| **Drag-pan, zoom, fullscreen, SVG & 2x PNG export** | Partial | Built-in |
| **Runtime dependencies** | ~2.8 MB bundle | **0 dependencies** (~45 kB gzip) |

## Where to Go Next

- **[60-Second Quick Start](/docs/getting-started/quickstart)** — Step-by-step setup for Python, HTML, and JS.
- **[YAML Spec Reference](/docs/reference/spec)** — Full schema for nodes, `description`, `code`, `href`, directions, and frame modes.
- **[All 24 Layouts](/docs/layouts)** — Live interactive YAML guides for every flow, chart, and engineering layout.
- **[Mermaid Compatibility Guide](/docs/getting-started/mermaid)** — All 24 supported Mermaid diagram types, arrows, directives, and fail-closed fallback rules.
- **[Arrows, Directions & Animation](/docs/guides/arrows-and-directions)** — Plain-English guide to `LR`/`RL`/`TB`/`BT`, forward/reverse/bidirectional/undirected arrows, and YAML ↔ Mermaid parity.
- **[PraisonAIUI Integration](/docs/guides/praisonaiui)** — Author `diagram` YAML fences and auto-upgrade Mermaid blocks in Markdown docs.
