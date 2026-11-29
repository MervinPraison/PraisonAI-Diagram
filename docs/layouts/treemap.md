---
title: Treemap
description: Squarified hierarchical area breakdown for budgets, bundles, or storage.
---

# Treemap

Squarified hierarchical area breakdown for budgets, bundles, or storage.

## Mermaid Example (`treemap-beta`)

```mermaid
treemap-beta
"Bundle Breakdown"
  "Layouts"
    "Flow & Graph": 42
    "Charts": 34
    "Engineering": 28
  "Core Runtime"
    "Importers": 24
    "Web Component": 18
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: treemap
title: Bundle Breakdown
groups:
  - title: Layouts
    children:
      - { title: Flow & Graph, value: 42 }
      - { title: Charts, value: 34 }
      - { title: Engineering, value: 28 }
  - title: Core Runtime
    children:
      - { title: Importers, value: 24 }
      - { title: Web Component, value: 18 }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `treemap` |
| `groups` | Yes *(or `items`)* | List of `{ title, children: [{ title, value }] }` sections (flat `items: [{ title, value, group? }]` also supported) |
| `title` | No | Chart heading |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
