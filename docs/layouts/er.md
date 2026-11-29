---
title: ER Diagram
description: Database entity tables with PK/FK badges and cardinality labels.
---

# ER Diagram

Database entity tables with PK/FK badges and cardinality labels.

## Mermaid Example (`erDiagram`)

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

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
