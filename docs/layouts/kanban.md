---
title: Kanban Board
description: Multi-column card board with ticket IDs, assignees, and priority badges.
---

# Kanban Board

Multi-column card board with ticket IDs, assignees, and priority badges.

## Interactive YAML Example (`type: kanban`)

```diagram
type: kanban
columns:
  - title: Backlog
    tasks:
      - { title: Add custom theme, ticket: D-12, priority: Medium }
  - title: In Progress
    tasks:
      - { title: Ship 24 layouts, ticket: D-14, assigned: Core, priority: High }
  - title: Released
    tasks:
      - { title: WordPress plugin, ticket: D-10, priority: High }
```

### YAML Source

```yaml
type: kanban
columns:
  - title: Backlog
    tasks:
      - { title: Add custom theme, ticket: D-12, priority: Medium }
  - title: In Progress
    tasks:
      - { title: Ship 24 layouts, ticket: D-14, assigned: Core, priority: High }
  - title: Released
    tasks:
      - { title: WordPress plugin, ticket: D-10, priority: High }
```

## Mermaid Compatibility (`kanban`)

Existing Mermaid `kanban` syntax compiles to the exact same interactive `kanban` layout:

```mermaid
kanban
  todo[Backlog]
    t1[Add custom theme]@{ ticket: "D-12", priority: "Medium" }
  doing[In Progress]
    t2[Ship 24 layouts]@{ ticket: "D-14", assigned: "Core", priority: "High" }
  done[Released]
    t3[WordPress plugin]@{ ticket: "D-10", priority: "High" }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `kanban` |
| `columns` | Yes | List of `{ title, tasks: [{ title, ticket?, assigned?, priority? }] }` |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
