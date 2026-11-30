---
title: Keep Writing Mermaid
description: Drop in any of the 24 official Mermaid diagram types for interactive, zero-CDN animated upgrades with strict fail-closed fallback.
---

# Keep Writing Mermaid

You do not need to learn a new syntax to get interactive diagrams. Paste **any of the 24 official Mermaid diagram types** and `aidiagram` upgrades them automatically whenever the entire diagram can be faithfully preserved — test any snippet immediately in the **[Live Playground (praison.ai/diagram/)](https://praison.ai/diagram/)**.

## Step 1: Standard Flowchart (LR, RL, TB, TD, BT)

Write a normal `flowchart` or `graph` block in any direction (`LR`, `RL`, `TB`, `TD`, `BT`, up to 36 nodes):

```mermaid
flowchart LR
  A[Open pull request] --> B[Review changes]
  B --> C[Maintainer decides whether to merge]
```

## Step 2: Bidirectional, Undirected & Dotted Connectors

Both arrowheads (`<-->`, `<==>`, `<-.->`), undirected lines (`---`, `-.-`, `===`), inline dotted labels (`-.retry.->`, `-.governs.-`), double-dash pipes (`--|blocks|-->`), Mermaid v11 `A@{ shape, label }` nodes, and multiline labels are preserved faithfully:

```mermaid
flowchart LR
  Client["Client State<br/>Browser / CLI"] <-->|"Sync"| Server["Server State<br/>API / Store"]
```

## Step 3: Sequence Diagrams with Control Frames & Notes

`sequenceDiagram` supports up to 10 participants (including spaced names), `autonumber`, `title`, bidirectional `<<->>`, `Note over / left of / right of`, `box`, `activate`/`deactivate`, and shaded `alt`/`else`/`opt`/`loop`/`par`/`and`/`critical`/`break`/`rect` frames:

```mermaid
sequenceDiagram
  autonumber
  participant A as Author
  participant B as Reviewer
  A->>B: Open pull request
  alt Checks pass
    Note over B: Manual approval
    B-->>A: Approved & ready
  else Changes requested
    B-->>A: Request fixes
  end
```

## Step 4: Charts, Engineering & Workflows (All 24 Mermaid Types)

Charts (`pie`, `xychart-beta`, `gantt`, `quadrantChart`, `radar-beta`, `treemap-beta`, `sankey-beta`, `venn-beta`), engineering diagrams (`classDiagram`, `erDiagram`, `stateDiagram-v2`, `gitGraph`, `packet-beta`, `block-beta`, `architecture-beta`, `C4Context`..`C4Deployment`, `requirementDiagram`, `zenuml`), and workflows (`mindmap`, `timeline`, `journey`, `kanban`) all upgrade natively with zero external dependencies.

```mermaid
pie title Documentation Diagram Mix
  "Flowcharts" : 62
  "Sequence" : 28
  "Charts & Other" : 10
```

## Step 5: Customize Frame Chrome, Attribution, or Opt Out

1. **Remove the outer frame or link per diagram** using Mermaid comments (ignored by standard Mermaid.js):
   ```text
   %% diagram: frame=minimal, attribution=false
   flowchart LR
     A --> B
   ```
   Supported values: `frame=card` *(default)*, `frame=minimal` *(frameless + hover toolbar)*, `frame=none` *(pure frameless SVG)*, and `attribution=true|false`.
2. **Force classic Mermaid on any diagram** by placing `%% diagram: off` (or `%% visual: off`) at the top of your `mermaid` fence.
3. **Switch views at runtime:** Every upgraded Mermaid block in PraisonAIUI and the WordPress plugin includes a **Classic** button to toggle back to original Mermaid.
4. **Zero silent partial conversion:** Truncated streaming fences, unclosed blocks, and opted-out diagrams always return `null` from `mermaidToDiagram()` so hosts leave the original source untouched.

### Full 24-Type Mermaid Support Matrix

| Category | Supported Mermaid Headers | Layout Engine |
|---|---|---|
| **Flow & State** | `flowchart` / `graph` (`LR`/`RL`/`TB`/`TD`/`BT`, ≤ 36 nodes, recursive nested & transparent subgraphs, per-subgraph `direction`, bowed paired edges, nested outer `TB` skip-lanes, `click`, v11 `@{}` shapes, HTML/`#`-entities, Markdown strings, `fa:` prefixes, YAML frontmatter), `stateDiagram` / `stateDiagram-v2` (composite states, `<<choice>>`), `architecture-beta`, `C4Context` / `C4Container` / `C4Component` / `C4Dynamic` / `C4Deployment`, `requirementDiagram` | `graph` (+ concentric `stack`) |
| **Sequence** | `sequenceDiagram` (≤ 10 actors, frames, notes, `autonumber`, `<<->>`, spaced names), `zenuml` | `sequence` |
| **Charts & Data** | `pie`, `xychart` / `xychart-beta`, `gantt`, `quadrantChart`, `radar` / `radar-beta`, `treemap` / `treemap-beta`, `sankey` / `sankey-beta`, `venn` / `venn-beta` | `pie`, `xychart`, `gantt`, `quadrant`, `radar`, `treemap`, `sankey`, `venn` |
| **Engineering & Workflows** | `classDiagram` / `classDiagram-v2`, `erDiagram`, `mindmap`, `timeline`, `gitGraph`, `journey`, `kanban`, `packet` / `packet-beta`, `block` / `block-beta` | `class`, `er`, `mindmap`, `timeline`, `gitgraph`, `journey`, `kanban`, `packet`, `block` |
| **Fail-Closed Safety** | `%% diagram: off`, `%% visual: off`, cross-endpoints (`--x`, `o--o`), unclosed subgraphs/frames, truncated streaming fences | Clean fallback (exact source preserved) |
