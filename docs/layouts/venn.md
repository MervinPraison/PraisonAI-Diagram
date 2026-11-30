---
title: Venn Diagram
description: Overlapping sets and labeled intersections for 2–3 categories.
---

# Venn Diagram

Overlapping sets and labeled intersections for 2–3 categories.

## Interactive YAML Example (`type: venn`)

```diagram
type: venn
title: Tooling Overlap
sets:
  - { id: A, title: Mermaid Syntax, size: 12 }
  - { id: B, title: Interactive Walkthrough, size: 12 }
  - { id: C, title: Zero-CDN Offline, size: 10 }
overlaps:
  - { sets: [A, B], label: Live Docs }
  - { sets: [A, B, C], label: PraisonAI Diagram }
```

### YAML Source

```yaml
type: venn
title: Tooling Overlap
sets:
  - { id: A, title: Mermaid Syntax, size: 12 }
  - { id: B, title: Interactive Walkthrough, size: 12 }
  - { id: C, title: Zero-CDN Offline, size: 10 }
overlaps:
  - { sets: [A, B], label: Live Docs }
  - { sets: [A, B, C], label: PraisonAI Diagram }
```

## Mermaid Compatibility (`venn-beta`)

Existing Mermaid `venn-beta` syntax compiles to the exact same interactive `venn` layout:

```mermaid
venn-beta
  title Tooling Overlap
  set A["Mermaid Syntax"]: 12
  set B["Interactive Walkthrough"]: 12
  set C["Zero-CDN Offline"]: 10
  union A,B["Live Docs"]: 4
  union A,B,C["PraisonAI Diagram"]: 3
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `venn` |
| `sets` | Yes | 2–3 circles (`{ id, title, size? }`) |
| `overlaps` | No | Intersection labels (`{ sets: [id1, id2], label }`) |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
