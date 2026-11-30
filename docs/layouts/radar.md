---
title: Radar Chart
description: Multi-axis spider-web comparisons across named metrics.
---

# Radar Chart

Multi-axis spider-web comparisons across named metrics.

## Interactive YAML Example (`type: radar`)

```diagram
type: radar
title: Engine Comparison
max: 100
axes:
  - { id: s, title: Speed }
  - { id: b, title: Bundle }
  - { id: a, title: A11y }
  - { id: d, title: Dark Mode }
  - { id: e, title: Export }
curves:
  - { id: p, title: PraisonAI Diagram, values: [95, 96, 92, 98, 94] }
  - { id: l, title: Legacy, values: [60, 40, 70, 65, 55] }
```

### YAML Source

```yaml
type: radar
title: Engine Comparison
max: 100
axes:
  - { id: s, title: Speed }
  - { id: b, title: Bundle }
  - { id: a, title: A11y }
  - { id: d, title: Dark Mode }
  - { id: e, title: Export }
curves:
  - { id: p, title: PraisonAI Diagram, values: [95, 96, 92, 98, 94] }
  - { id: l, title: Legacy, values: [60, 40, 70, 65, 55] }
```

## Mermaid Compatibility (`radar-beta`)

Existing Mermaid `radar-beta` syntax compiles to the exact same interactive `radar` layout:

```mermaid
radar-beta
  title Engine Comparison
  axis s["Speed"], b["Bundle"], a["A11y"], d["Dark Mode"], e["Export"]
  curve p["PraisonAI Diagram"]{s: 95, b: 96, a: 92, d: 98, e: 94}
  curve l["Legacy"]{s: 60, b: 40, a: 70, d: 65, e: 55}
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `radar` |
| `axes` | Yes | 3+ metrics (`{ id, title }`) |
| `curves` | Yes | 1+ series (`{ title, values: [...] }`) |
| `min` / `max` | No | Optional radial scale bounds |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
