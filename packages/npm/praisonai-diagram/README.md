# PraisonAI Diagram (`praisonai-diagram`)

Canonical npm package for **PraisonAI Diagram** (re-exporting [`aidiagram-js`](https://www.npmjs.com/package/aidiagram-js)) — YAML-first interactive diagrams with **24 built-in layouts** and drop-in support for **all 24 official Mermaid types**, zero runtime dependencies, strict-CSP `adoptedStyleSheets`, live `theme="auto"` sync, React & Remark integrations, and Node.js CLI (`svg`, `readme`, `html`, `validate`).

> **Live Playground:** https://praison.ai/diagram/ · **Docs & Gallery:** https://diagram.praison.ai

## Install

```bash
npm install praisonai-diagram
```

## Web Component (Strict CSP + Live Dark Mode)

```html
<script type="module">
  import 'praisonai-diagram'
</script>

<praisonai-diagram theme="auto" accent="amber">
type: flow
eyebrow: Release Pipeline
steps:
  - title: Open PR
    status: pass
    badge: OK
  - title: Security Check
    status: warn
    badge: REVIEW
  - title: Deploy
    highlight: true
</praisonai-diagram>
```

## React / Next.js / Astro Island

```tsx
import { PraisonDiagram } from 'praisonai-diagram/react'

export function Architecture({ spec }: { spec: string }) {
  return <PraisonDiagram spec={spec} theme="auto" accent="indigo" />
}
```

## Astro / MDX / Remark Plugin

```ts
import remarkPraisonaiDiagram from 'praisonai-diagram/remark'

// astro.config.ts
export default {
  markdown: {
    remarkPlugins: [[remarkPraisonaiDiagram, { theme: 'auto', accent: 'amber' }]],
  },
}
```

## CLI (`svg`, `readme`, `html`, `validate`)

```bash
npx praisonai-diagram html diagram.yaml --out diagram.html
npx praisonai-diagram validate docs/
npx praisonai-diagram svg diagram.yaml --out-dir docs/images
```

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
