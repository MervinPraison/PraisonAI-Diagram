---
title: ER Diagram
description: Database entity tables with PK/FK badges and cardinality labels.
---

# ER Diagram

Database entity tables with PK/FK badges and cardinality labels.

## Interactive YAML Example (`type: er`)

```diagram
type: er
entities:
  - id: USER
    title: USER
    fields:
      - { type: int, name: id, key: PK }
      - { type: string, name: handle }
  - id: DIAGRAM
    title: DIAGRAM
    fields:
      - { type: int, name: id, key: PK }
      - { type: int, name: user_id, key: FK }
relations:
  - { from: USER, to: DIAGRAM, cardinality: "1:N", label: authors }
```

### YAML Source

```yaml
type: er
entities:
  - id: USER
    title: USER
    fields:
      - { type: int, name: id, key: PK }
      - { type: string, name: handle }
  - id: DIAGRAM
    title: DIAGRAM
    fields:
      - { type: int, name: id, key: PK }
      - { type: int, name: user_id, key: FK }
relations:
  - { from: USER, to: DIAGRAM, cardinality: "1:N", label: authors }
```

## Mermaid Compatibility (`erDiagram`)

Existing Mermaid `erDiagram` syntax compiles to the exact same interactive `er` layout:

```mermaid
erDiagram
  USER ||--o{ DIAGRAM : authors
  DIAGRAM ||--|{ REVISION : tracks
  USER {
    int id PK
    string handle
  }
  DIAGRAM {
    int id PK
    int user_id FK
    string title
  }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `er` |
| `entities` | Yes | List of `{ id, title, fields: [{ type, name, key? }] }` |
| `relations` | No | Edges `{ from, to, cardinality?, label?, dashed? }` |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
