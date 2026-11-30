---
title: Packet Diagram
description: 32-bit wire protocol header grid with bit ranges and +N offsets.
---

# Packet Diagram

32-bit wire protocol header grid with bit ranges and +N offsets.

## Interactive YAML Example (`type: packet`)

```diagram
type: packet
title: UDP Header
fields:
  - { start: 0, end: 15, title: Source Port }
  - { start: 16, end: 31, title: Destination Port }
  - { start: 32, end: 47, title: Length }
  - { start: 48, end: 63, title: Checksum }
```

### YAML Source

```yaml
type: packet
title: UDP Header
fields:
  - { start: 0, end: 15, title: Source Port }
  - { start: 16, end: 31, title: Destination Port }
  - { start: 32, end: 47, title: Length }
  - { start: 48, end: 63, title: Checksum }
```

## Mermaid Compatibility (`packet-beta`)

Existing Mermaid `packet-beta` syntax compiles to the exact same interactive `packet` layout:

```mermaid
packet-beta
  title UDP Header
  0-15: "Source Port"
  16-31: "Destination Port"
  +16: "Length"
  +16: "Checksum"
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `packet` |
| `fields` | Yes | Bit ranges `{ start, end, title }` |
| `title` | No | Protocol header title |

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
