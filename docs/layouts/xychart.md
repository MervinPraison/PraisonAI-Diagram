---
title: XY Chart
description: Bar and line multi-series charts supporting vertical and horizontal axes.
---

# XY Chart

Bar and line multi-series charts supporting vertical and horizontal axes.

## Mermaid Example (`xychart-beta`)

```mermaid
xychart-beta
  title "Monthly Releases"
  x-axis [Jan, Feb, Mar, Apr]
  y-axis "Downloads" 0 --> 120
  bar [42, 68, 91, 114]
  line [35, 60, 84, 108]
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: xychart
title: Monthly Releases
xCategories: [Jan, Feb, Mar, Apr]
yLabel: Downloads
yRange: [0, 120]
series:
  - { kind: bar, title: Total, values: [42, 68, 91, 114] }
  - { kind: line, title: Trend, values: [35, 60, 84, 108] }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `xychart` |
| `series` | Yes | List of `{ kind: bar | line, title?, values: [...] }` |
| `xCategories` | No | Category labels along the X axis |
| `horizontal` | No | `true` rotates bars horizontally |
| `yRange` | No | Optional `[min, max]` axis bounds |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
