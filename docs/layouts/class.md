---
title: Class Diagram
description: UML class compartments with stereotypes, members, and relationships.
---

# Class Diagram

UML class compartments with stereotypes, members, and relationships.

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

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
