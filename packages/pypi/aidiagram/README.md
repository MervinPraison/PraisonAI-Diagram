# PraisonAI Diagram (`aidiagram`)

**YAML-first interactive diagrams** (24 native layouts) with built-in compatibility for **all 24 official Mermaid diagram types** — compiled into self-contained, offline-ready HTML walkthroughs with zero external dependencies and no CDN requests.

> **Live Playground:** https://praison.ai/diagram/ · **Docs & Gallery:** https://diagram.praison.ai  
> **JavaScript / Browser users:** install [`aidiagram-js`](https://www.npmjs.com/package/aidiagram-js) from npm.

## Install

```bash
python -m pip install aidiagram
```

## CLI quick start

```bash
aidiagram html workflow.yaml --out workflow.html
aidiagram html workflow.yaml --out workflow.html --theme light --accent indigo --frame minimal
aidiagram html workflow.yaml --out workflow.html --frame none --no-attribution
aidiagram convert workflow.mmd --out workflow.json
aidiagram info
```

Open `workflow.html` directly in any browser — it works completely offline via `file://` with keyboard navigation (`←` / `→` / `Home` / `End`), Play/Pause walkthrough, hover path highlighting, pan/zoom, fullscreen, source copy, and animated SVG + 2x PNG export.

## Python API

```python
from aidiagram import write_interactive_html, render_interactive_html, mermaid_to_diagram

write_interactive_html("workflow.yaml", "workflow.html", theme="dark", accent="amber")
```

## Supported Mermaid coverage (all 24 diagram types)

- **`flowchart` / `graph`** (`LR`, `RL`, `TB`, `TD`, `BT`, ≤ 36 nodes): recursive nested & transparent subgraphs, per-subgraph `direction`, paired bowed edges, nested outer `TB` skip-lanes, v11 `@{}` shapes, HTML/`#`-entities, Markdown strings, `fa:` prefixes, YAML frontmatter, chained/bidirectional/undirected arrows, and `click` links.
- **`sequenceDiagram` & `zenuml`** (≤ 10 actors): `participant`/`actor` aliases, solid/dashed/bidirectional messages, self-calls, `autonumber`, `Note over / left of / right of`, `box`, and `alt`/`opt`/`loop`/`par`/`critical`/`break`/`rect` frames.
- **Charts, engineering & workflows**: `pie`, `xychart-beta`, `gantt`, `quadrantChart`, `radar-beta`, `treemap-beta`, `sankey-beta`, `venn-beta`, `classDiagram`, `erDiagram`, `stateDiagram-v2`, `mindmap`, `timeline`, `gitGraph`, `journey`, `kanban`, `packet-beta`, `block-beta`, `architecture-beta`, `C4Context`..`C4Deployment`, and `requirementDiagram`.
- **Fail-closed safety**: opted-out (`%% diagram: off`, `%% visual: off`), cross-endpoint (`o--o`/`x--x`), or truncated/unclosed fences return `None` from `mermaid_to_diagram()` and preserve the verbatim original Mermaid source with a Copy button.

## License

Licensed under the Apache License, Version 2.0. See `LICENSE` and `NOTICE` bundled in this distribution. Exported offline HTML pages embed the Apache-2.0 license and attribution notices directly inside the output file.
