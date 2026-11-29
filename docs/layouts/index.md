---
title: Layout Gallery
description: Pick the right PraisonAI Diagram layout from all 24 built-in interactive types covering all 24 official Mermaid diagrams.
---

# Layout Gallery

Choose the shape that matches your claim. All **24 built-in layouts** render in light and dark mode, adapt down to 390 px screens, support keyboard stepping (`←` / `→`), and export animated SVG and 2x PNG with zero external dependencies (~45 KB gzipped total).

## Flow & Systems Layouts (8)

| When you want to show... | Use | Interactive Step Mode | Guide |
|---|---|---|---|
| A linear sequence of stages (with optional rollback) | **`flow`** | Nodes | [Flow guide](/docs/layouts/flow) |
| Branching paths, subgraphs, cycles, state/C4/architecture, or bidirectional sync | **`graph`** | Nodes | [Graph guide](/docs/layouts/graph) |
| Messages, notes, and `alt`/`opt`/`loop`/`par`/`rect` frames over time | **`sequence`** | Messages & notes | [Sequence guide](/docs/layouts/sequence) |
| A repeating cycle around a core invariant | **`loop`** | Nodes | [Loop guide](/docs/layouts/loop) |
| Nested layers or control boundaries | **`stack`** | Layers | [Stack guide](/docs/layouts/stack) |
| One source distributing to 2–10 backends or tools | **`fan`** | Nodes | [Fan guide](/docs/layouts/fan) |
| Ordered hooks, milestones, or events along a run | **`timeline`** | Events | [Timeline guide](/docs/layouts/timeline) |
| Inputs on the left, core platform in the center, outputs on the right | **`map`** | Panels & chips | [Map guide](/docs/layouts/map) |

## Charts & Data Layouts (8)

| When you want to show... | Use | Mermaid Header | Guide |
|---|---|---|---|
| Proportional parts of a whole (donut + legend) | **`pie`** | `pie` | [Pie guide](/docs/layouts/pie) |
| Bar and line multi-series charts (vertical or horizontal) | **`xychart`** | `xychart-beta` | [XY Chart guide](/docs/layouts/xychart) |
| Project schedules, dependencies, and milestones | **`gantt`** | `gantt` | [Gantt guide](/docs/layouts/gantt) |
| 2x2 priority or impact-vs-effort matrices | **`quadrant`** | `quadrantChart` | [Quadrant guide](/docs/layouts/quadrant) |
| Multi-axis comparisons on a spider web | **`radar`** | `radar-beta` | [Radar guide](/docs/layouts/radar) |
| Hierarchical proportional area breakdowns | **`treemap`** | `treemap-beta` | [Treemap guide](/docs/layouts/treemap) |
| Weighted flow distribution across stages | **`sankey`** | `sankey-beta` | [Sankey guide](/docs/layouts/sankey) |
| Overlapping sets and intersections | **`venn`** | `venn-beta` | [Venn guide](/docs/layouts/venn) |

## Engineering & Workflow Layouts (8)

| When you want to show... | Use | Mermaid Header | Guide |
|---|---|---|---|
| UML classes, interfaces, members, and inheritance | **`class`** | `classDiagram` | [Class guide](/docs/layouts/class) |
| Database entities, PK/FK columns, and cardinality | **`er`** | `erDiagram` | [ER guide](/docs/layouts/er) |
| Radial hierarchical brainstorming trees | **`mindmap`** | `mindmap` | [Mindmap guide](/docs/layouts/mindmap) |
| Git branches, commits, tags, and merges | **`gitgraph`** | `gitGraph` | [GitGraph guide](/docs/layouts/gitgraph) |
| User experience steps scored 1–5 by actor | **`journey`** | `journey` | [User Journey guide](/docs/layouts/journey) |
| Multi-column boards with cards and metadata | **`kanban`** | `kanban` | [Kanban guide](/docs/layouts/kanban) |
| 32-bit wire protocol headers and bit offsets | **`packet`** | `packet-beta` | [Packet guide](/docs/layouts/packet) |
| Column-grid architecture blocks with spans | **`block`** | `block-beta` | [Block guide](/docs/layouts/block) |

## Common Controls Across All 24 Layouts

1. **Click any node, slice, bar, task, or message** to open the inline inspector (`description`, copyable `code`, and safe `href` link).
2. **Press Play** (or `←` / `→` / `Home` / `End` / `Escape`) to step through automatically or by keyboard.
3. **Hover any node** to highlight its connected edges and dim unrelated parts.
4. **Drag the canvas** to pan, use **− / 100% / +** to zoom, or open **Fullscreen**.
5. **Export** a standalone CSS-animated **SVG** or crisp **2x PNG**, or copy the source spec.
