---
title: Layout Gallery
description: Pick the right PraisonAI Diagram layout from all 24 built-in interactive types covering all 24 official Mermaid diagrams.
---

# Layout Gallery

Choose the shape that matches your claim. All **24 built-in layouts** render in light and dark mode, adapt down to 390 px screens, support keyboard stepping (`←` / `→`), and export animated SVG and 2x PNG with zero external dependencies (~45 KB gzipped total).

## Flow & Systems Layouts (8)

| When you want to show... | Use | Interactive Step Mode | Guide |
|---|---|---|---|
| A linear sequence of stages (with optional rollback) | **`flow`** | Nodes | [Flow guide](flow.md) |
| Branching paths, subgraphs, cycles, state/C4/architecture, or bidirectional sync | **`graph`** | Nodes | [Graph guide](graph.md) |
| Messages, notes, and `alt`/`opt`/`loop`/`par`/`rect` frames over time | **`sequence`** | Messages & notes | [Sequence guide](sequence.md) |
| A repeating cycle around a core invariant | **`loop`** | Nodes | [Loop guide](loop.md) |
| Nested layers or control boundaries | **`stack`** | Layers | [Stack guide](stack.md) |
| One source distributing to 2–10 backends or tools | **`fan`** | Nodes | [Fan guide](fan.md) |
| Ordered hooks, milestones, or events along a run | **`timeline`** | Events | [Timeline guide](timeline.md) |
| Inputs on the left, core platform in the center, outputs on the right | **`map`** | Panels & chips | [Map guide](map.md) |

## Charts & Data Layouts (8)

| When you want to show... | Use | Mermaid Header | Guide |
|---|---|---|---|
| Proportional parts of a whole (donut + legend) | **`pie`** | `pie` | [Pie guide](pie.md) |
| Bar and line multi-series charts (vertical or horizontal) | **`xychart`** | `xychart-beta` | [XY Chart guide](xychart.md) |
| Project schedules, dependencies, and milestones | **`gantt`** | `gantt` | [Gantt guide](gantt.md) |
| 2x2 priority or impact-vs-effort matrices | **`quadrant`** | `quadrantChart` | [Quadrant guide](quadrant.md) |
| Multi-axis comparisons on a spider web | **`radar`** | `radar-beta` | [Radar guide](radar.md) |
| Hierarchical proportional area breakdowns | **`treemap`** | `treemap-beta` | [Treemap guide](treemap.md) |
| Weighted flow distribution across stages | **`sankey`** | `sankey-beta` | [Sankey guide](sankey.md) |
| Overlapping sets and intersections | **`venn`** | `venn-beta` | [Venn guide](venn.md) |

## Engineering & Workflow Layouts (8)

| When you want to show... | Use | Mermaid Header | Guide |
|---|---|---|---|
| UML classes, interfaces, members, and inheritance | **`class`** | `classDiagram` | [Class guide](class.md) |
| Database entities, PK/FK columns, and cardinality | **`er`** | `erDiagram` | [ER guide](er.md) |
| Radial hierarchical brainstorming trees | **`mindmap`** | `mindmap` | [Mindmap guide](mindmap.md) |
| Git branches, commits, tags, and merges | **`gitgraph`** | `gitGraph` | [GitGraph guide](gitgraph.md) |
| User experience steps scored 1–5 by actor | **`journey`** | `journey` | [User Journey guide](journey.md) |
| Multi-column boards with cards and metadata | **`kanban`** | `kanban` | [Kanban guide](kanban.md) |
| 32-bit wire protocol headers and bit offsets | **`packet`** | `packet-beta` | [Packet guide](packet.md) |
| Column-grid architecture blocks with spans | **`block`** | `block-beta` | [Block guide](block.md) |

## Common Controls Across All 24 Layouts

1. **Click any node, slice, bar, task, or message** to open the inline inspector (`description`, copyable `code`, and safe `href` link).
2. **Press Play** (or `←` / `→` / `Home` / `End` / `Escape`) to step through automatically or by keyboard.
3. **Hover any node** to highlight its connected edges and dim unrelated parts.
4. **Drag the canvas** to pan, use **− / 100% / +** to zoom, or open **Fullscreen**.
5. **Export** a standalone CSS-animated **SVG** or crisp **2x PNG**, or copy the source spec.
