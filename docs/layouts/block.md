---
title: Block Diagram
description: Column-grid architecture blocks with spans, spacers, and connectors.
---

# Block Diagram

Column-grid architecture blocks with spans, spacers, and connectors.

## Mermaid Example (`block-beta`)

```mermaid
block-beta
  columns 3
  a["Browser Client"]:2 b["Edge CDN"]
  space c["API Gateway"]:2
  a --> c
  b --> c
```

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
