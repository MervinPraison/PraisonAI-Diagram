---
title: User Journey
description: Experience satisfaction track scored 1–5 across sections and actors.
---

# User Journey

Experience satisfaction track scored 1–5 across sections and actors.

## Mermaid Example (`journey`)

```mermaid
journey
  title Authoring a Diagram
  section Write
    Paste Mermaid block: 5: Author
    Preview live SVG: 5: Author
  section Publish
    Deploy static site: 4: Author, CI
    Step through live: 5: Reader
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: journey
title: Authoring a Diagram
steps:
  - { title: Paste Mermaid block, section: Write, score: 5, actors: [Author] }
  - { title: Preview live SVG, section: Write, score: 5, actors: [Author] }
  - { title: Deploy static site, section: Publish, score: 4, actors: [Author, CI] }
  - { title: Step through live, section: Publish, score: 5, actors: [Reader] }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `journey` |
| `steps` | Yes | List of `{ title, score (1..5), section?, actors? }` |
| `title` | No | Journey title |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
