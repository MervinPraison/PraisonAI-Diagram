---
title: Sankey Diagram
description: Weighted flow bands distributing quantities across stages.
---

# Sankey Diagram

Weighted flow bands distributing quantities across stages.

## Interactive YAML Example (`type: sankey`)

```diagram
type: sankey
title: Visitor Funnel
links:
  - { from: Search, to: Docs, value: 60 }
  - { from: GitHub, to: Docs, value: 40 }
  - { from: Docs, to: Install, value: 55 }
  - { from: Docs, to: Demo, value: 45 }
  - { from: Install, to: Production, value: 48 }
```

### YAML Source

```yaml
type: sankey
title: Visitor Funnel
links:
  - { from: Search, to: Docs, value: 60 }
  - { from: GitHub, to: Docs, value: 40 }
  - { from: Docs, to: Install, value: 55 }
  - { from: Docs, to: Demo, value: 45 }
  - { from: Install, to: Production, value: 48 }
```

## Mermaid Compatibility (`sankey-beta`)

Existing Mermaid `sankey-beta` syntax compiles to the exact same interactive `sankey` layout:

```mermaid
sankey-beta
Search,Docs,60
GitHub,Docs,40
Docs,Install,55
Docs,Demo,45
Install,Production,48
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `sankey` |
| `links` | Yes | List of `{ from, to, value }` weighted connections |
| `title` | No | Optional heading |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
