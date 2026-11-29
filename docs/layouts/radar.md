---
title: Radar Chart
description: Multi-axis spider-web comparisons across named metrics.
---

# Radar Chart

Multi-axis spider-web comparisons across named metrics.

## Mermaid Example (`radar-beta`)

```mermaid
radar-beta
  title Engine Comparison
  axis s["Speed"], b["Bundle"], a["A11y"], d["Dark Mode"], e["Export"]
  curve p["PraisonAI Diagram"]{s: 95, b: 96, a: 92, d: 98, e: 94}
  curve l["Legacy"]{s: 60, b: 40, a: 70, d: 65, e: 55}
```

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
