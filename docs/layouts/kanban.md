---
title: Kanban Board
description: Multi-column card board with ticket IDs, assignees, and priority badges.
---

# Kanban Board

Multi-column card board with ticket IDs, assignees, and priority badges.

## Mermaid Example (`kanban`)

```mermaid
kanban
  todo[Backlog]
    t1[Add custom theme]@{ ticket: "D-12", priority: "Medium" }
  doing[In Progress]
    t2[Ship 24 layouts]@{ ticket: "D-14", assigned: "Core", priority: "High" }
  done[Released]
    t3[WordPress plugin]@{ ticket: "D-10", priority: "High" }
```

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
