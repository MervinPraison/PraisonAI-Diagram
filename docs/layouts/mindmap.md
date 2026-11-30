---
title: Mindmap
description: Balanced radial mindmap with color-coded subtrees.
---

# Mindmap

Balanced radial mindmap with color-coded subtrees.

## Interactive YAML Example (`type: mindmap`)

```diagram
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

### YAML Source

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

## Mermaid Compatibility (`mindmap`)

Existing Mermaid `mindmap` syntax compiles to the exact same interactive `mindmap` layout:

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

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `mindmap` |
| `root` | Yes | Nested tree `{ title, children?: [...] }` |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
