---
title: Arrows, Directions & Animation
description: Plain-English guide to controlling layout direction, forward/reverse/bidirectional/undirected arrows, and animated flow in both YAML and Mermaid.
---

# Arrows, Directions & Animation

One simple rule governs every PraisonAI Diagram: **animation always flows in the exact direction the arrow points.**

- Point an arrow **forward** → the pulse travels forward (`A → B`).
- Point an arrow in **reverse** → the pulse travels in reverse (`A ← B`).
- Put arrows on **both sides** → two opposing pulses cross cleanly (`A ↔ B`).
- Remove arrowheads (**undirected**) → the connector stays calm with no misleading one-way dot (`A — B`).

Everything works identically whether you write **YAML** or **Mermaid**.

---

## 1. Quick Cheat Sheet (YAML ↔ Mermaid)

| What you want | Visual | YAML option | Mermaid (`flowchart`) | Mermaid (`sequenceDiagram`) | Animation |
|---|---|---|---|---|---|
| **Forward** *(default)* | `A ──▶ B` | `arrow: forward` | `A --> B` | `A->>B: msg` | Flows `A → B` |
| **Reverse** | `A ◀── B` | `arrow: reverse` *(or `reverse: true`)* | `A <-- B` or `A <--- B` | `A<<-B: msg` | Flows `B → A` |
| **Both sides** | `A ◀─▶ B` | `arrow: both` *(or `bidirectional: true`)* | `A <--> B` | `A<<->>B: msg` | Dual opposing pulses `A ↔ B` |
| **No arrow** | `A ─── B` | `arrow: none` *(or `undirected: true`)* | `A --- B` | — | Calm static line (no dot) |
| **Dashed / fallback** | `A - -▶ B` | `fallback: true` *(or `dashed: true`)* | `A -.-> B` / `A <-.- B` | `A-->>B: msg` | Dashed amber, matches arrow |
| **Thick / highlight** | `A ══▶ B` | `highlight: true` | `A ==> B` / `A <== B` | — | Thicker accent stroke |

---

## 2. Layout Directions (`direction`)

Set `direction` at the top of any YAML spec (or right after `flowchart` / `graph` in Mermaid):

| Layout | Supported `direction` values | What changes |
|---|---|---|
| `flow`, `graph` | `LR` *(default)*, `RL`, `TB`, `TD`, `BT` | Arranges cards left-to-right, right-to-left, top-to-bottom, or bottom-to-top — arrows and pulses follow automatically |
| `timeline` | `LR` *(default)*, `RL` | Orders events left-to-right or right-to-left along the rail |
| `fan` | `out` *(default)*, `in`, `both` | `out`: source → targets · `in`: targets → source · `both`: bidirectional |
| `loop` | `cw` *(default)*, `ccw` *(or `reverse: true`)* | Spins the orbiting dot and numbers stages clockwise or counter-clockwise |
| `map` | `left_direction` & `right_direction` (`forward`, `reverse`, `both`, `none`) | Controls left (inputs ↔ center) and right (center ↔ outputs) independently |

### Example: Vertical Bottom-to-Top Flow (`direction: BT`)

```yaml
type: flow
label: Layered stack built from the bottom up.
direction: BT
steps:
  - title: Base Layer
    note: Storage & OS
  - title: Runtime
    note: Agent Engine
  - title: App UI
    note: Interactive Docs
```

### Example: Right-to-Left Flow (`direction: RL`)

```yaml
type: flow
label: Reverse-order review flow.
direction: RL
steps:
  - title: First
  - title: Second
  - title: Third
```

---

## 3. Mixing Forward, Reverse, Bidirectional & Undirected Arrows

You can set a default `arrow:` for the whole diagram **or** override any individual step, edge, or message.

### In YAML (`type: flow`)

```yaml
type: flow
label: Mixing reverse, bidirectional, undirected, and rollback arrows in one flow.
direction: LR
steps:
  - title: Plan
  - title: Build
    arrow: reverse
    linkLabel: pull
  - title: Sync
    arrow: both
    linkLabel: sync
  - title: Archive
    arrow: none
back:
  from: 4
  to: 1
  label: Rollback
```

### In YAML (`type: graph`)

```yaml
type: graph
label: Graph with all four arrow styles.
direction: LR
nodes:
  - { id: A, title: Client }
  - { id: B, title: Proxy }
  - { id: C, title: Cache }
  - { id: D, title: Primary }
  - { id: E, title: Replica }
edges:
  - { from: A, to: B, label: request }
  - { from: B, to: C, label: pull, arrow: reverse }
  - { from: C, to: D, label: sync, arrow: both }
  - { from: D, to: E, arrow: none }
```

### Exact Same Diagram in Mermaid

```mermaid
flowchart LR
  A[Client] -->|request| B[Proxy]
  B <--|pull| C[Cache]
  C <-->|sync| D[Primary]
  D --- E[Replica]
```

---

## 4. Controlling Animation Explicitly (`animate`)

By default, `animate: auto` keeps every animation synchronized with its arrowhead. If you want to override animation on a specific connector (or disable animation on a whole diagram), set `animate`:

- `animate: auto` *(default)* — always matches the arrow direction.
- `animate: forward` — always pulses `from → to`.
- `animate: reverse` — always pulses `to → from`.
- `animate: both` — dual opposing pulses (useful on undirected links where you still want live activity).
- `animate: none` *(or `animate: false`)* — static connector with no moving pulse.

```yaml
type: graph
label: Static undirected link vs animated bidirectional link.
direction: LR
nodes:
  - { id: A, title: Node A }
  - { id: B, title: Node B }
  - { id: C, title: Node C }
edges:
  - { from: A, to: B, arrow: none, animate: both, label: "heartbeat" }
  - { from: B, to: C, arrow: forward, animate: none, label: "static" }
```

> **Accessibility:** Every diagram respects `prefers-reduced-motion: reduce` automatically — pausing all CSS dash animations and hiding travelling dots while keeping every arrowhead and label crisp.
