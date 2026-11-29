---
title: Spec, Tokens & Security Reference
description: Complete YAML/JSON item fields, theme tokens, keyboard shortcuts, accessibility, and security boundaries.
---

# Spec, Tokens & Security Reference

## Frame Chrome & Attribution Options

Every diagram supports three frame modes (`frame` or alias `chrome`) plus an opt-out attribution link (`attribution`):

| Option | Values | Default | Behaviour |
|---|---|---|---|
| `frame` | `card`, `minimal`, `none` (or `false`) | `card` | `card`: full rounded frame + top toolbar + hint bar; `minimal`: frameless stage with floating hover/focus toolbar (Plotly/Streamdown style); `none`: pure frameless SVG with zero toolbar |
| `attribution` | `true`, `false` | `true` (`false` when `frame: none`) | Shows a subtle `PraisonAI Diagram` link (`https://diagram.praison.ai`) in the card footer or bottom-right corner; set `false` to hide cleanly |

Set them in **YAML** (`frame: minimal`, `attribution: false`), **Mermaid comments** (`%% diagram: frame=minimal, attribution=false`), **HTML attributes** (`<praisonai-diagram frame="minimal" attribution="false">`), or **CLI flags** (`--frame minimal --no-attribution`).

### Live Preview — `frame: minimal` (hover to reveal floating controls)

```mermaid
%% diagram: frame=minimal
flowchart LR
  A[Write Markdown] --> B[Hover for controls]
  B --> C[Zero heavy box]
```

### Live Preview — `frame: none` (pure frameless interactive SVG)

```mermaid
%% diagram: frame=none
flowchart LR
  A[Clean embed] --> B[Click to inspect]
  B --> C[Zero chrome]
```

## Common Item Fields

Every node, step, layer, actor, or event accepts either a plain string or a mapping with:

| Field | Type | Description |
|---|---|---|
| `title` | string | Primary card heading |
| `note` | string | Secondary subtitle rendered below `title` |
| `description` | string | Longer explanation shown in the inline inspector when clicked |
| `code` | string | Copyable code/CLI snippet shown in the inline inspector |
| `href` | string | Clickable reference link (`https:`, `http:`, `/path`, or `#anchor` only) |
| `highlight` | boolean | Highlights the card with the active accent tint and stroke |
| `fallback` | boolean | Styles the card or edge as a dashed recovery/return path |

## Direction, Arrow & Animation Options (YAML + Mermaid Parity)

Every directional layout (`flow`, `graph`, `sequence`, `fan`, `map`, `timeline`, `loop`, `class`, `er`, `block`) guarantees that **animation always flows in the exact direction the arrow points**:

| Option | Values | Applies To | Behaviour |
|---|---|---|---|
| `direction` | `LR`, `RL`, `TB`, `TD`, `BT` (`out`/`in`/`both` on `fan`, `cw`/`ccw` on `loop`) | Diagram root | Controls layout flow order and automatic arrow/animation vectors |
| `arrow` | `forward` *(default)*, `reverse`, `both`, `none` | Edge, step, message, or diagram default | Places arrowheads on `to` (`forward`), `from` (`reverse`), both ends (`both`), or omits arrowheads (`none`). Shorthand booleans: `reverse: true`, `bidirectional: true`, `undirected: true` |
| `animate` | `auto` *(default)*, `forward`, `reverse`, `both`, `none` | Edge, step, message, or diagram default | `auto` matches `arrow` (`forward` → `0→1`, `reverse` → `1→0`, `both` → opposing dual packets, `none` → static calm wire) |
| `fallback` / `dashed` | `true`, `false` | Edge, step, message, relation | Uses dashed secondary stroke while preserving exact arrow & animation direction |
| `left_direction` / `right_direction` | `forward` (`out`), `reverse` (`in`), `both`, `none` | `map` layout | Controls arrow and animation flow on the left and right connectors independently |

Mermaid parity: `-->` / `-.->` / `==>` (forward), `<--` / `<---` / `<-.-` / `<==` (reverse), `<-->` / `<-.->` / `<==>` (bidirectional), `---` / `-.-` / `===` (undirected), sequence `<<->>` / `<<-->>` (bidirectional) and `<<-` / `<<--` (reverse), plus UML class `<|--` / `<|..` / `<--` (reverse inheritance/association).

## Theme Token Overrides

Override any semantic token per mode using `theme: { light: {...}, dark: {...} }`:

| Token | Role |
|---|---|
| `ink` | Primary headings and strong borders |
| `body` | Body text |
| `muted` | Secondary notes and eyebrows |
| `line` | Neutral borders and connector wires |
| `card` | Card fill |
| `soft` | Soft panel and subgraph background |
| `acc` | Active accent stroke, arrows, and pulses |
| `hi` | Highlighted card fill |
| `ok` / `okbg` | Success badge text and fill |
| `back` | Fallback/rollback dashed edge colour |
| `bg` | Stage canvas background |

## Keyboard & Accessibility

| Key | Action |
|---|---|
| `ArrowRight` / `ArrowLeft` | Next / previous step |
| `Home` / `End` | Jump to first / last step |
| `Enter` / `Space` | Inspect focused node or step |
| `Escape` | Exit fullscreen or clear active selection |

- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` stops all CSS animations and hides travelling `<animateMotion>` dots while keeping all arrowheads and cards crisp.
- **Screen readers:** Every SVG sets `role="img"` and `aria-label` from `label`; icon-only buttons carry explicit `aria-label`s.

## Security Guarantees

- **Zero `innerHTML` / `dangerouslySetInnerHTML`:** Both the Web Component and React adapter construct pure DOM/JSX nodes.
- **Prototype pollution protection:** `__proto__`, `constructor`, and `prototype` keys are stripped during YAML/JSON parsing.
- **URL allowlist (`safeHref`):** Only `http:`, `https:`, root-relative `/`, and `#` anchors are permitted; `javascript:`, `data:`, and protocol-relative `//` URLs are rejected.
- **CSS token validation:** Custom `theme` values must match strict `#rgb` or `#rrggbb` hex strings, blocking `url(...)` exfiltration or CSS injection.
