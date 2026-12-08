---
title: XY Chart
description: Bar and line multi-series charts supporting vertical and horizontal axes.
---

# XY Chart

Bar and line multi-series charts supporting vertical and horizontal axes.

## Interactive YAML Example (`type: xychart`)

```diagram
type: xychart
title: Monthly Releases
xCategories: [Jan, Feb, Mar, Apr]
yLabel: Downloads
yRange: [0, 120]
series:
  - { kind: bar, title: Total, values: [42, 68, 91, 114] }
  - { kind: line, title: Trend, values: [35, 60, 84, 108] }
```

### YAML Source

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

## Mermaid Compatibility (`xychart-beta`)

Existing Mermaid `xychart-beta` syntax compiles to the exact same interactive `xychart` layout:

```mermaid
xychart-beta
  title "Monthly Releases"
  x-axis [Jan, Feb, Mar, Apr]
  y-axis "Downloads" 0 --> 120
  bar [42, 68, 91, 114]
  line [35, 60, 84, 108]
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `xychart` |
| `series` | Yes | List of `{ kind: bar | line, title?, values: [...] }`; with two or more titled series a legend is drawn above the plot |
| `title` | No | Chart title |
| `xCategories` | No | Category labels along the X axis (`xLabels` also works) |
| `yRange` | No | `[min, max]` axis bounds (`yMin` / `yMax` also work) |
| `xLabel` / `yLabel` | No | Axis titles (`xTitle` / `yTitle` also work) |
| `horizontal` | No | Accepted from Mermaid `xychart-beta horizontal`, but bars are still drawn vertically |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
