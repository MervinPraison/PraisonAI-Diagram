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

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: gitgraph
branches: [main, feat]
commits:
  - { id: init, branch: main }
  - { id: layouts, branch: feat, parents: [init], highlight: true }
  - { id: importers, branch: feat, parents: [layouts] }
  - { id: release, branch: main, parents: [init, importers], tag: v0.2.0 }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `gitgraph` |
| `commits` | Yes | Ordered `{ id, branch, parents?, tag?, highlight? }` |
| `branches` | No | Ordered swimlane names |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
