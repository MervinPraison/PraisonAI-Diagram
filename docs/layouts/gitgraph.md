---
title: GitGraph
description: Git branch swimlanes, commits, tags, cherry-picks, and merge curves.
---

# GitGraph

Git branch swimlanes, commits, tags, cherry-picks, and merge curves.

## Mermaid Example (`gitGraph`)

```mermaid
gitGraph
  commit id: "init"
  branch feat
  checkout feat
  commit id: "layouts" type: HIGHLIGHT
  commit id: "importers"
  checkout main
  merge feat tag: "v0.2.0"
```

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
