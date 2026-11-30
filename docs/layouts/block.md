---
title: Block Diagram
description: Column-grid architecture blocks with spans, spacers, and directional connectors.
---

# Block Diagram

Column-grid architecture blocks with spans, spacers, and directional connectors.

## Interactive YAML Example (`type: block`)

```diagram
type: block
columns: 3
blocks:
  - { id: a, title: Browser Client, span: 2 }
  - { id: b, title: Edge CDN, span: 1 }
  - { space: true, span: 1 }
  - { id: c, title: API Gateway, span: 2 }
edges:
  - { from: a, to: c, arrow: forward }
  - { from: b, to: c, arrow: both }
```

### YAML Source

```yaml
type: block
columns: 3
blocks:
  - { id: a, title: Browser Client, span: 2 }
  - { id: b, title: Edge CDN, span: 1 }
  - { space: true, span: 1 }
  - { id: c, title: API Gateway, span: 2 }
edges:
  - { from: a, to: c, arrow: forward }
  - { from: b, to: c, arrow: both }
```

## Mermaid Compatibility (`block-beta`)

Existing Mermaid `block-beta` syntax compiles to the exact same interactive `block` layout:

```mermaid
block-beta
  columns 3
  a["Browser Client"]:2 b["Edge CDN"]
  space c["API Gateway"]:2
  a --> c
  b <--> c
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `block` |
| `blocks` | Yes | Grid cells `{ id, title, span? }` or `{ space: true, span? }` |
| `columns` | No | Grid column count (`1`–`8`, default `3`) |
| `edges` | No | Connectors `{ from, to, arrow?, reverse?, bidirectional?, undirected?, animate? }` |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
