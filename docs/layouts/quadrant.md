---
title: Quadrant Chart
description: 2x2 priority and impact-vs-effort scatter matrix.
---

# Quadrant Chart

2x2 priority and impact-vs-effort scatter matrix.

## Interactive YAML Example (`type: quadrant`)

```diagram
type: quadrant
title: Feature Priority
xAxis: [Low Effort, High Effort]
yAxis: [Low Impact, High Impact]
quadrants: [Strategic Bets, Quick Wins, Fill-Ins, Defer]
points:
  - { title: Interactive SVG, x: 0.25, y: 0.88 }
  - { title: WP Plugin, x: 0.35, y: 0.78 }
  - { title: Full 24 Types, x: 0.72, y: 0.92 }
```

### YAML Source

```yaml
type: quadrant
title: Feature Priority
xAxis: [Low Effort, High Effort]
yAxis: [Low Impact, High Impact]
quadrants: [Strategic Bets, Quick Wins, Fill-Ins, Defer]
points:
  - { title: Interactive SVG, x: 0.25, y: 0.88 }
  - { title: WP Plugin, x: 0.35, y: 0.78 }
  - { title: Full 24 Types, x: 0.72, y: 0.92 }
```

## Mermaid Compatibility (`quadrantChart`)

Existing Mermaid `quadrantChart` syntax compiles to the exact same interactive `quadrant` layout:

```mermaid
quadrantChart
  title Feature Priority
  x-axis Low Effort --> High Effort
  y-axis Low Impact --> High Impact
  quadrant-1 Strategic Bets
  quadrant-2 Quick Wins
  quadrant-3 Fill-Ins
  quadrant-4 Defer
  Interactive SVG: [0.25, 0.88]
  WP Plugin: [0.35, 0.78]
  Full 24 Types: [0.72, 0.92]
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `quadrant` |
| `points` | Yes | List of `{ title, x, y }` with `x` and `y` in `0..1` |
| `quadrants` | No | 4 labels `[Q1, Q2, Q3, Q4]` |
| `xAxis` / `yAxis` | No | 2-element `[low, high]` axis labels |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
