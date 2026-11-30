---
title: PraisonAI Diagram
description: Turn Mermaid flowcharts, sequence diagrams, and YAML specs into interactive, offline animated walkthroughs.
---

# PraisonAI Diagram

**PraisonAI Diagram** (`aidiagram` on PyPI, `aidiagram-js` on npm) turns ordinary Mermaid diagrams and concise YAML specs into interactive, theme-aware, step-by-step animated walkthroughs with zero runtime dependencies.

> **Try it live now:** Open the **[PraisonAI Diagram Live Playground (praison.ai/diagram/)](https://praison.ai/diagram/)** — paste any of the 24 Mermaid types or YAML specs, preview live, share stateless links, and export animated SVG, 2x PNG, or offline HTML with zero sign-up.

Click any node below, press **Play**, or press `←` / `→` to step through the pipeline:

```mermaid
flowchart LR
  subgraph Author["1. Write Anywhere"]
    MD["Mermaid Markdown<br/>or YAML Spec"]
  end
  subgraph Engine["2. PraisonAI Diagram"]
    IMP["Fidelity Importer<br/>Zero silent loss"]
  end
  subgraph Output["3. Output"]
    WEB["Interactive View<br/>Play · Pan · Export"]
    FB["Mermaid.js Fallback<br/>Source preserved"]
  end
  MD --> IMP
  IMP -->|"24 layouts"| WEB
  IMP -.->|"opt-out / invalid"| FB
  style IMP fill:#e0b25a
```

## 3 Steps to Your First Diagram

1. **Install** the runtime you need:
   - Python CLI / offline HTML: `pip install aidiagram`
   - Browser / React / JS: `npm install aidiagram-js`
   - WordPress plugin: install `PraisonAI Diagram` (Gutenberg block + shortcode + auto-upgrade)
2. **Write** any of the **24 official Mermaid diagram types** (`flowchart`, `sequenceDiagram`, `pie`, `xychart-beta`, `gantt`, `classDiagram`, `erDiagram`, `stateDiagram-v2`, `mindmap`, `gitGraph`, and more) or a clean **YAML** spec with full arrow & direction parity.
3. **Render** interactively in the browser, export a single offline HTML file (`aidiagram html`), or drop directly into a PraisonAIUI docs site or WordPress.

## Why PraisonAI Diagram?

| Feature | Classic Static Mermaid | PraisonAI Diagram |
|---|---|---|
| All **24 official Mermaid diagram types** + **24 YAML layouts** | Yes | Built-in |
| Step-by-step **Play / Pause** & `←` / `→` walkthrough | No | Built-in |
| **Hover path focus** (highlights connected edges & nodes) | No | Built-in |
| **Click-to-inspect** descriptions, copyable CLI snippets, links | No | Built-in |
| **Direction-accurate animated pulses** (forward, reverse, bidirectional, reduced-motion safe) | No | Built-in |
| **Drag-pan, zoom, fullscreen, SVG & 2x PNG export** | Partial | Built-in |
| **Zero silent conversion loss** | N/A | Strict fail-closed fallback |
| **Runtime dependencies** | ~2.8 MB bundle | **0 dependencies** (~45 kB gzip) |

## Where to Go Next

- **[60-Second Quick Start](/docs/getting-started/quickstart)** — Step-by-step setup for Python, HTML, and JS.
- **[Keep Writing Mermaid](/docs/getting-started/mermaid)** — All 24 supported Mermaid diagram types, arrows, frames, and fallback rules.
- **[Arrows, Directions & Animation](/docs/guides/arrows-and-directions)** — Plain-English guide to `LR`/`RL`/`TB`/`BT`, forward/reverse/bidirectional/undirected arrows, and YAML ↔ Mermaid parity.
- **[All 24 Layouts](/docs/layouts)** — Live interactive guides for every flow, chart, and engineering layout.
- **[PraisonAIUI Integration](/docs/guides/praisonaiui)** — Auto-upgrade Mermaid blocks and author `diagram` fences in Markdown docs.
