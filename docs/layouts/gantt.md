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

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
