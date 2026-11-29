---
title: Gantt Chart
description: Project schedule bars with sections, dependencies, and milestones.
---

# Gantt Chart

Project schedule bars with sections, dependencies, and milestones.

## Mermaid Example (`gantt`)

```mermaid
gantt
  title Release Plan
  dateFormat YYYY-MM-DD
  section Build
  Design :done, d1, 2026-11-01, 4d
  Implement :active, i1, after d1, 6d
  Ship :milestone, m1, after i1, 0d
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: gantt
title: Release Plan
tasks:
  - { id: d1, title: Design, section: Build, start: 0, duration: 4, status: done }
  - { id: i1, title: Implement, section: Build, start: 4, duration: 6, status: active }
  - { id: m1, title: Ship, section: Build, start: 10, duration: 0, milestone: true }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `gantt` |
| `tasks` | Yes | List of `{ title, section?, start, duration, status?, milestone? }` |
| `title` | No | Schedule heading |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
