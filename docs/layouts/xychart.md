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

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
