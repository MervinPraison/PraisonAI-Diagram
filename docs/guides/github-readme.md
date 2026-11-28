---
title: GitHub README.md Diagrams
description: Embed light & dark animated SVGs with clickable interactive walkthrough links in any GitHub README.md.
---

# GitHub `README.md` Compatibility

GitHub strips `<script>` tags and custom elements (`<praisonai-diagram>`) from `README.md` for security, **but GitHub natively renders self-contained animated SVGs** (CSS `@keyframes` + SMIL `<animateMotion>` travelling dots + `@media (prefers-reduced-motion: reduce)`) inside theme-adaptive `<picture>` tags — and lets you wrap them in a clickable link to the live interactive walkthrough at **[diagram.praison.ai/play](/play/)**.

## What Works in GitHub `README.md`

| Feature | GitHub `README.md` | Interactive Web / Docs (`PraisonAIUI`) |
|---|---|---|
| Animated flow dashes + SMIL travelling pulses | Supported natively inside `<picture>` SVGs | Supported |
| Automatic light & dark mode switching | Supported via `<picture>` + `prefers-color-scheme` | Supported |
| `prefers-reduced-motion: reduce` safety | Built into every exported SVG | Built in |
| Play/Pause walkthrough, click-to-inspect, pan/zoom | Click diagram → opens `diagram.praison.ai/play/#spec=...` | Inline on page |
| Editable source in PR diffs | Collapsible `<details>` + raw Mermaid/YAML fence | Native Markdown fence |

## Step 1: Export Light & Dark Animated SVGs

Use `aidiagram-js` (zero dependencies, runs with Node.js):

```bash
npx aidiagram-js svg workflow.mmd --out-dir docs/images
```

This writes `docs/images/workflow-light.svg` and `docs/images/workflow-dark.svg` (both animated with CSS + SMIL `<animateMotion>` pulses) and prints the ready-to-paste GitHub `<picture>` snippet wrapped in a clickable link to `https://diagram.praison.ai/play/#spec=...`:

```html
<a href="https://diagram.praison.ai/play/#spec=..." title="Open interactive walkthrough">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/workflow-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/images/workflow-light.svg" />
  <img alt="Diagram with 3 nodes and 2 connections." src="./docs/images/workflow-light.svg" width="680" />
</picture>
</a>
```

## Step 2: Auto-Sync Diagrams Directly in `README.md`

Wrap any Mermaid or YAML diagram block in `README.md` with comment markers:

````markdown
<!-- aidiagram:start id="architecture" -->
<details>
<summary>View diagram source</summary>

```mermaid
flowchart LR
  A[Open pull request] --> B[Review changes]
  B --> C[Maintainer decides whether to merge]
```
</details>
<!-- aidiagram:end -->
````

Then run:

```bash
npx aidiagram-js readme README.md --out-dir docs/images
```

`aidiagram-js readme` compiles every marked block into `-light.svg` + `-dark.svg`, injects the theme-adaptive `<picture>` markup and `▶ Open interactive walkthrough` link right above `<details>`, and is safe to re-run idempotently.

## Step 3: Automate with a GitHub Action (Optional)

Drop this workflow into `.github/workflows/sync-readme-diagrams.yml` to keep your README SVGs updated automatically on every push:

```yaml
name: Sync README Diagrams
on:
  push:
    branches: [main]
    paths: ['README.md']

permissions:
  contents: write

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: npx aidiagram-js readme README.md --out-dir docs/images
      - run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add README.md docs/images/
          git diff --cached --quiet || (git commit -m "docs: sync animated README diagrams [skip ci]" && git push)
```
