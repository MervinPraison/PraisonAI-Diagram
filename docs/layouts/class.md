---
title: Class Diagram
description: UML class compartments with stereotypes, members, and directional relationships.
---

# Class Diagram

UML class compartments with stereotypes, members, and directional relationships.

## Mermaid Example (`classDiagram`)

```mermaid
classDiagram
  class DiagramEngine {
    +parse(spec)
    +compile(ast)
    +exportSvg()
  }
  class LayoutPlugin {
    <<interface>>
    +name string
    +render(spec)
  }
  DiagramEngine o-- LayoutPlugin : registers
```

## YAML Equivalent

Write the exact same diagram in YAML when you want extra inspector descriptions, links, or arrow/animation overrides:

```yaml
type: class
classes:
  - id: DiagramEngine
    title: DiagramEngine
    methods: ["+parse(spec)", "+compile(ast)", "+exportSvg()"]
  - id: LayoutPlugin
    title: LayoutPlugin
    stereotype: interface
    fields: ["+name string"]
    methods: ["+render(spec)"]
relations:
  - { from: DiagramEngine, to: LayoutPlugin, arrow: reverse, label: registers }
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `class` |
| `classes` | Yes | List of `{ id, title, stereotype?, fields?, methods? }` |
| `relations` | No | Edges `{ from, to, label?, arrow?, dashed?, reverse?, bidirectional?, undirected? }` |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
