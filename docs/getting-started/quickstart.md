---
title: Quick Start
description: Install aidiagram (Python) or aidiagram-js (npm) and build your first interactive diagram in 60 seconds.
---

# Quick Start

Follow the track for your stack — each takes less than a minute.

## Track A: Python CLI & Offline HTML (`aidiagram`)

1. **Install `aidiagram`:**
   ```bash
   python -m pip install aidiagram
   ```
2. **Save a PraisonAI YAML file** as `workflow.yaml` (any of the **24 native layouts** — or drop in a Mermaid `.mmd` file):
   ```yaml
   type: flow
   eyebrow: Release Pipeline
   numbered: true
   steps:
     - title: Open pull request
       note: "Run tests & lint"
     - title: Review changes
       note: "Approve patch"
       highlight: true
     - title: Ship release
       note: "Publish artifacts"
   ```
3. **Export to a standalone offline HTML file:**
   ```bash
   aidiagram html workflow.yaml --out workflow.html
   ```
4. **Open `workflow.html`** in your browser. It runs over `file://` with zero network requests and includes an accessible Apache-2.0 license footer.

### Python API

```python
from aidiagram import write_interactive_html, render_interactive_html

# Write directly to disk (accepts YAML, JSON, or any of the 24 Mermaid types)
write_interactive_html("workflow.yaml", "workflow.html", theme="dark", accent="amber")

# Or get the HTML string in memory
html = render_interactive_html("type: flow\nsteps:\n  - title: Client\n  - title: Server\n", theme="light", accent="indigo")
```

## Track B: HTML Web Component (`aidiagram-js`)

1. **Install `aidiagram-js`:**
   ```bash
   npm install aidiagram-js
   ```
2. **Import once and render `<praisonai-diagram>`:**
   ```html
   <script type="module">
     import 'aidiagram-js'
   </script>

   <praisonai-diagram theme="auto" accent="amber">
   type: flow
   eyebrow: Release Pipeline
   numbered: true
   steps:
     - title: Open pull request
     - title: Review changes
     - title: Ship release
   </praisonai-diagram>
   ```
   *(All 24 official Mermaid diagram types also render directly inside `<praisonai-diagram>`.)*
3. **Interact with it:** click any card to inspect, press **Play** or `←`/`→` to step through, drag the canvas to pan, or click **SVG** / **PNG** to export.

## Track C: Programmatic JavaScript / TypeScript

1. **Parse and compile any Mermaid, YAML, or JSON input:**
   ```ts
   import { parseDiagramSpec, compileDiagram, sceneToSvg } from 'aidiagram-js'

   const parsed = parseDiagramSpec(`
   type: flow
   label: Three-step release flow.
   numbered: true
   steps:
     - { title: Build, note: "Bundle assets" }
     - { title: Test, note: "Run checks", highlight: true }
     - { title: Release, note: "Publish packages" }
   `)

   if (parsed.ok) {
     const scene = compileDiagram(parsed.spec)
     const darkSvg = sceneToSvg(scene, 'dark')
     const lightSvg = sceneToSvg(scene, 'light')
   }
   ```

## Live Example

Try stepping through this exact quick-start diagram right here:

```diagram
type: flow
label: Three-step release flow.
eyebrow: Quick Start
numbered: true
steps:
  - title: Build
    note: "Bundle assets"
    description: "Compiles Mermaid or YAML into a typed scene graph."
    code: "aidiagram html workflow.mmd --out workflow.html"
  - title: Test
    note: "Run checks"
    description: "Validates semantic fidelity with zero silent loss."
    highlight: true
  - title: Release
    note: "Publish packages"
    description: "Share offline HTML, animated SVGs, or interactive docs."
```
