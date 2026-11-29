---
title: Timeline Layout
description: Ordered horizontal event rail with alternating above/below callouts and pulsing sweep highlights.
---

# Timeline Layout

Use `timeline` for ordered hook callbacks, request lifecycles, or release milestones along a single run.

## Live Interactive Example

```diagram
type: timeline
label: "Six hook events firing in order across one agent turn."
eyebrow: Lifecycle Hooks
events:
  - { title: before_agent, note: "load memory", description: "Injects user preferences and session state." }
  - { title: before_llm, note: "prompt final", description: "Last chance to redact secrets or trim context." }
  - { title: before_tool, note: "approve / block", highlight: true, description: "Enforces human approval or policy guardrails before running a tool." }
  - { title: after_tool, note: "audit log", description: "Logs structured tool output and latency." }
  - { title: after_llm, note: "verify schema", description: "Checks structured output and citations." }
  - { title: after_agent, note: "reply ready", description: "Persists turn transcript and emits completion." }
```

## Step-by-Step Guide

1. **Set `type: timeline`** and a concise `label`.
2. **List 2–10 `events`** in firing order — labels automatically alternate above and below the rail so adjacent events never collide.
3. **Highlight critical gates** (like `before_tool`) with `highlight: true`.
4. **Add `description` or `code`** so readers can click any event dot to read hook details.

## YAML Source

```yaml
type: timeline
label: "Six hook events firing in order across one agent turn."
eyebrow: Lifecycle Hooks
events:
  - { title: before_agent, note: "load memory" }
  - { title: before_llm, note: "prompt final" }
  - { title: before_tool, note: "approve / block", highlight: true }
  - { title: after_tool, note: "audit log" }
  - { title: after_llm, note: "verify schema" }
  - { title: after_agent, note: "reply ready" }
```

## Direction & Arrow Options

Set `direction: RL` to run the timeline right-to-left, or customize connectors with `arrow` (`forward`, `reverse`, `both`, `none`) and `animate` (`auto`, `forward`, `reverse`, `both`, `none`). See [Arrows, Directions & Animation](../guides/arrows-and-directions.md) for all modes.

```yaml
type: timeline
label: Release milestones flowing right-to-left.
direction: RL
arrow: forward
events:
  - { title: "v1.0", note: "Initial launch" }
  - { title: "v2.0", note: "Plugin API", highlight: true }
  - { title: "v3.0", note: "24 Mermaid types" }
```

### Equivalent Mermaid Syntax

```mermaid
timeline
  title Release History
  v1.0 : Initial launch
  v2.0 : Plugin API
  v3.0 : 24 Mermaid types
```

## Field Reference

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `timeline` |
| `label` | Yes | Accessible 1-sentence summary |
| `events` | Yes | 2–10 ordered event items (`{ title, note?, highlight?, description?, code? }`) |
| `direction` | No | `LR` *(default)* or `RL` — arrows and pulses automatically follow the rail direction |
| `arrow` | No | `forward` *(default)*, `reverse`, `both`, or `none` |
| `animate` | No | `auto` *(matches arrow)*, `forward`, `reverse`, `both`, or `none` |
| `eyebrow` | No | Uppercase header over the rail |
