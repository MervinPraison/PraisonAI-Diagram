---
title: Packet Diagram
description: 32-bit wire protocol header grid with bit ranges and +N offsets.
---

# Packet Diagram

32-bit wire protocol header grid with bit ranges and +N offsets.

## Mermaid Example (`packet-beta`)

```mermaid
packet-beta
  title UDP Header
  0-15: "Source Port"
  16-31: "Destination Port"
  +16: "Length"
  +16: "Checksum"
```

## Interactivity

- **Click any element** to inspect its title, metadata, and details in the footer panel.
- **Press Play** (or `←` / `→`) to step through elements sequentially.
- **Export** crisp light/dark **SVG** or **2x PNG**, or zoom and pan interactively.
