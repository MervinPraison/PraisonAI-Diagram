---
title: Mindmap
description: Balanced radial mindmap with color-coded subtrees.
---

# Mindmap

Balanced radial mindmap with color-coded subtrees.

## Mermaid Example (`mindmap`)

```mermaid
mindmap
  root((PraisonAI Diagram))
    Mermaid
      24 Types
      Fail-Closed
    Runtime
      Zero CDN
      45 KB Gzip
    Targets
      PraisonAIUI
      WordPress
      Python CLI
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: mindmap
root:
  title: PraisonAI Diagram
  children:
    - title: Mermaid
      children:
        - { title: 24 Types }
        - { title: Fail-Closed }
    - title: Runtime
      children:
        - { title: Zero CDN }
        - { title: 45 KB Gzip }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `mindmap` |
| `root` | Yes | Nested tree `{ title, children?: [...] }` |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
