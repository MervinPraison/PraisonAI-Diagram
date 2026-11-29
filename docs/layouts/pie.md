---
title: Pie Chart
description: Proportional donut chart with total center callout and interactive legend.
---

# Pie Chart

Proportional donut chart with total center callout and interactive legend.

## Mermaid Example (`pie`)

```mermaid
pie title Traffic Sources
  "Docs" : 52
  "GitHub" : 28
  "Blog" : 20
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: pie
title: Traffic Sources
showData: true
slices:
  - { title: Docs, value: 52 }
  - { title: GitHub, value: 28 }
  - { title: Blog, value: 20 }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `pie` |
| `slices` | Yes | List of `{ title, value }` positive slices |
| `title` | No | Chart heading |
| `showData` | No | Display raw numbers alongside percentages |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
