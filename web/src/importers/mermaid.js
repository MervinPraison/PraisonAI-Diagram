/**
 * Zero-dependency Mermaid -> PraisonAI Diagram importer.
 *
 * Semantic-fidelity policy:
 * - Only upgrades a Mermaid diagram when the ENTIRE diagram can be faithfully
 *   represented without silently dropping arrows, direction, notes, or blocks.
 * - Any unsupported directive, arrow style, direction (RL/BT), control frame,
 *   nested/unclosed subgraph, truncated line, or opt-out comment returns `null`
 *   so hosts can pass the exact original source unchanged to Mermaid.js.
 *
 * Supported subset:
 * - `flowchart` / `graph` (LR, TB, TD): node shapes, `<br/>` title+note split,
 *   chained edges (`A --> B --> C`), `&` fan-in/fan-out, edge labels (`-->|text|`,
 *   `-- text -->`), solid (`-->`), thick (`==>`), dashed (`-.->`), bidirectional
 *   (`<-->`, `<==>`, `<-.->`), undirected (`---`, `-.-`, `===`), single-level
 *   `subgraph ... end`, and `style`/`class` highlight hints (<= 14 nodes).
 * - `sequenceDiagram`: `participant` / `actor` aliases, solid/dashed arrows
 *   (`->>`, `->`, `-)`, `-->>`, `-->`, `--)`), self-calls, `autonumber`, and
 *   `Note over/left of/right of <actor[,actor]>: <text>` (<= 6 actors).
 */

const MAX_GRAPH_NODES = 14
const MAX_SEQ_ACTORS = 6

const FLOW_ANY_DIR_RE = /^(?:flowchart|graph)\s+([A-Za-z]+)\b/i
const FLOW_SUPPORTED_DIRS = new Set(['LR', 'TB', 'TD'])
const SEQ_HEADER_RE = /^sequenceDiagram\b/i
const OPT_OUT_RE = /^%%\s*(?:visual|diagram)\s*:\s*off\b/i
const DIRECTIVE_RE = /^%%\s*(?:visual|diagram)\s*:\s*(.+)$/i
const MERMAID_KNOWN_HEADER_RE = /^(?:flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|mindmap|timeline|zenuml|sankey-beta|xychart-beta|block-beta|packet-beta|kanban|architecture-beta)\b/i

/** Parse optional `%% diagram: frame=minimal, attribution=false` comment directives. */
export function parseMermaidDirectives(source) {
  const out = {}
  if (typeof source !== 'string') return out
  for (const raw of source.replace(/\r\n?/g, '\n').split('\n')) {
    const m = DIRECTIVE_RE.exec(raw.trim())
    if (!m) continue
    const body = m[1].trim()
    if (/^off\b/i.test(body)) continue
    for (const part of body.split(/[\s,;]+/)) {
      const kv = /^([a-z_-]+)\s*=\s*([a-z0-9_-]+)$/i.exec(part.trim())
      if (!kv) continue
      const k = kv[1].toLowerCase()
      const v = kv[2].toLowerCase()
      if (k === 'frame' || k === 'chrome') {
        if (v === 'card' || v === 'true') out.frame = 'card'
        else if (v === 'minimal' || v === 'hover' || v === 'floating') out.frame = 'minimal'
        else if (v === 'none' || v === 'frameless' || v === 'false') out.frame = 'none'
      } else if (k === 'attribution' || k === 'logo' || k === 'branding') {
        if (v === 'true' || v === 'on' || v === 'yes') out.attribution = true
        else if (v === 'false' || v === 'off' || v === 'no') out.attribution = false
      }
    }
  }
  return out
}

export function hasOptOutComment(source) {
  if (typeof source !== 'string') return false
  return source.replace(/\r\n?/g, '\n').split('\n').some((raw) => OPT_OUT_RE.test(raw.trim()))
}

/** True if text starts with any Mermaid diagram header (supported or unsupported). */
export function isMermaidSource(source) {
  if (typeof source !== 'string') return false
  for (const raw of source.replace(/\r\n?/g, '\n').split('\n')) {
    const t = raw.trim()
    if (!t || t.startsWith('%%')) continue
    return MERMAID_KNOWN_HEADER_RE.test(t)
  }
  return false
}

/** True if text looks like a Mermaid flowchart or sequenceDiagram (and is not opted out). */
export function looksLikeMermaid(source) {
  if (typeof source !== 'string') return false
  if (hasOptOutComment(source)) return false
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  for (const raw of lines) {
    const t = raw.trim()
    if (!t || t.startsWith('%%')) continue
    const fm = FLOW_ANY_DIR_RE.exec(t)
    if (fm) return FLOW_SUPPORTED_DIRS.has(fm[1].toUpperCase())
    return SEQ_HEADER_RE.test(t)
  }
  return false
}

function unquoteLabel(s) {
  const t = s.trim()
  if (t.length >= 2 && ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'")))) {
    return t.slice(1, -1)
  }
  return t
}

function splitTitleNote(raw) {
  const clean = unquoteLabel(raw)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\n/g, '\n')
    .replace(/<[^>]+>/g, '')
    .trim()
  const parts = clean.split('\n').map((p) => p.trim()).filter(Boolean)
  if (!parts.length) return { title: '' }
  if (parts.length === 1) return { title: parts[0] }
  return { title: parts[0], note: parts.slice(1).join(' · ') }
}

/** Parse one node token like `A["Label<br/>Sub"]`, `B(Round)`, `C{Decide}`, `D[(DB)]`, or bare `A`. */
function parseNodeToken(token) {
  const t = token.trim().replace(/:::[A-Za-z0-9_-]+$/, '').trim()
  if (!t) return null
  // Reject Mermaid v11 `A@{ shape: ... }` extended node syntax so it falls back faithfully
  if (/^[A-Za-z0-9_.-]+\s*@\{/.test(t)) return null
  // Order longest delimiters first
  const patterns = [
    /^([A-Za-z0-9_.-]+)\s*\[\(([\s\S]*?)\)\]$/,
    /^([A-Za-z0-9_.-]+)\s*\(\(([\s\S]*?)\)\)$/,
    /^([A-Za-z0-9_.-]+)\s*\(\[([\s\S]*?)\]\)$/,
    /^([A-Za-z0-9_.-]+)\s*\[\[([\s\S]*?)\]\]$/,
    /^([A-Za-z0-9_.-]+)\s*\{\{([\s\S]*?)\}\}$/,
    /^([A-Za-z0-9_.-]+)\s*\[([\s\S]*?)\]$/,
    /^([A-Za-z0-9_.-]+)\s*\(([\s\S]*?)\)$/,
    /^([A-Za-z0-9_.-]+)\s*\{([\s\S]*?)\}$/,
    /^([A-Za-z0-9_.-]+)$/,
  ]
  for (const re of patterns) {
    const m = re.exec(t)
    if (!m) continue
    const id = m[1]
    if (m[2] !== undefined) {
      const { title, note } = splitTitleNote(m[2])
      return { id, title: title || id, note, explicit: true }
    }
    return { id, title: id, explicit: false }
  }
  return null
}

/**
 * Split an edge statement into alternating [nodeToken, edgeInfo, nodeToken, ...].
 * Returns `{ unsupported: true }` if an unsupported connector (like `o--o`, `x--x`, `--o`, `--x`, `~~~`) is encountered.
 */
function splitEdgeChain(line) {
  const tokens = []
  let i = 0
  let buf = ''
  let quote = null
  let bracket = 0
  const n = line.length

  const matchConnector = (pos) => {
    const rest = line.slice(pos)
    // Unsupported Mermaid endpoints -> fail closed so Mermaid.js renders exact markers
    if (/^(?:o-+o|x-+x|-+o|-+x|o-+|x-+|<---+|<==+|~{3,})/.test(rest)) {
      return { unsupported: true }
    }
    // Bidirectional pipe-labeled: <-->|text|, <-.->|text|, <==>|text|
    let m = /^(<-+\.+-*>|<={2,}>|<-{2,}>)\s*\|([^|]*)\|/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('<='),
        bidirectional: true,
        undirected: false,
        label: unquoteLabel(m[2]),
      }
    }
    // Bidirectional inline text: <-- text -->
    m = /^<--\s+([^->\n]+?)\s+-->/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: false,
        highlight: false,
        bidirectional: true,
        undirected: false,
        label: unquoteLabel(m[1]),
      }
    }
    // Bidirectional plain: <-->  <-.->  <==>
    m = /^(<-+\.+-*>|<={2,}>|<-{2,}>)/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('<='),
        bidirectional: true,
        undirected: false,
        label: undefined,
      }
    }
    // Directed pipe-labeled: -->|"x"|  -.->|x|  ==>|x|
    m = /^(-+\.+-*>|={2,}>|-{2,}>)\s*\|([^|]*)\|/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('='),
        bidirectional: false,
        undirected: false,
        label: unquoteLabel(m[2]),
      }
    }
    // Directed inline text: -- label --> or -. label .->
    m = /^--\s+([^->\n]+?)\s+-->/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: false, bidirectional: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^-\.\s+([^.\n]+?)\s+\.->/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: true, highlight: false, bidirectional: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    // Directed plain: -.->  ==>  -->
    m = /^(-+\.+-*>|={2,}>|-{2,}>)/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('='),
        bidirectional: false,
        undirected: false,
        label: undefined,
      }
    }
    // Undirected pipe-labeled: ---|x|  -.-|x|  ===|x|
    m = /^(-+\.+-+|={3,}|-{3,})\s*\|([^|]*)\|/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('='),
        bidirectional: false,
        undirected: true,
        label: unquoteLabel(m[2]),
      }
    }
    // Undirected inline text: -- text ---
    m = /^--\s+([^->\n]+?)\s+---/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: false, bidirectional: false, undirected: true, label: unquoteLabel(m[1]) }
    }
    // Undirected plain: ---  -.-  ===
    m = /^(-+\.+-+|={3,}|-{3,})/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('='),
        bidirectional: false,
        undirected: true,
        label: undefined,
      }
    }
    return null
  }

  while (i < n) {
    const ch = line[i]
    if (quote) {
      buf += ch
      if (ch === '\\' && quote === '"' && i + 1 < n) { buf += line[++i]; i++; continue }
      if (ch === quote) quote = null
      i++
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; i++; continue }
    if (ch === '[' || ch === '(' || ch === '{') { bracket++; buf += ch; i++; continue }
    if (ch === ']' || ch === ')' || ch === '}') { bracket = Math.max(0, bracket - 1); buf += ch; i++; continue }

    if (bracket === 0 && (ch === '-' || ch === '=' || ch === '<' || ch === 'o' || ch === 'x' || ch === '~')) {
      const conn = matchConnector(i)
      if (conn?.unsupported) return { unsupported: true }
      if (conn && buf.trim()) {
        tokens.push({ kind: 'node', text: buf.trim() })
        tokens.push({ kind: 'edge', ...conn })
        buf = ''
        i += conn.len
        continue
      }
    }
    buf += ch
    i++
  }
  if (quote || bracket !== 0) return { unsupported: true }
  if (buf.trim()) tokens.push({ kind: 'node', text: buf.trim() })
  return { tokens }
}

/** Split on `&` only at top level (outside quotes and node label brackets `[]`, `()`, `{}`). */
function splitTopLevelAmpersand(text) {
  const parts = []
  let buf = ''
  let quote = null
  let bracket = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      buf += ch
      if (ch === '\\' && quote === '"' && i + 1 < text.length) { buf += text[++i]; continue }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue }
    if (ch === '[' || ch === '(' || ch === '{') { bracket++; buf += ch; continue }
    if (ch === ']' || ch === ')' || ch === '}') { bracket = Math.max(0, bracket - 1); buf += ch; continue }
    if (ch === '&' && bracket === 0) {
      if (buf.trim()) parts.push(buf.trim())
      buf = ''
      continue
    }
    buf += ch
  }
  if (buf.trim()) parts.push(buf.trim())
  return parts
}

function parseFlowchart(lines, dirRaw) {
  const upper = dirRaw.toUpperCase()
  if (!FLOW_SUPPORTED_DIRS.has(upper)) return null
  const dir = upper === 'TD' || upper === 'TB' ? 'TB' : 'LR'
  const nodesMap = new Map()
  const edges = []
  const groupStack = []
  const groups = []
  const highlightedIds = new Set()

  const ensureNode = (parsed) => {
    if (!parsed) return null
    const existing = nodesMap.get(parsed.id)
    if (existing) {
      if (parsed.explicit) {
        existing.title = parsed.title
        if (parsed.note) existing.note = parsed.note
      }
      if (!existing.group && groupStack.length > 0) existing.group = groupStack[groupStack.length - 1].id
      return existing
    }
    const nd = {
      id: parsed.id,
      title: parsed.title,
      ...(parsed.note ? { note: parsed.note } : {}),
      ...(groupStack.length > 0 ? { group: groupStack[groupStack.length - 1].id } : {}),
    }
    nodesMap.set(parsed.id, nd)
    return nd
  }

  for (const raw of lines) {
    const line = raw.trim().replace(/;$/, '').trim()
    if (!line || line.startsWith('%%')) continue

    // Fail closed on directives whose semantics we do not render faithfully
    if (/^(?:linkStyle|click|direction|accTitle|accDescr)\b/i.test(line)) return null
    if (/^classDef\b/i.test(line)) continue

    // Track `style ID ...` or `class ID highlight` as a subtle highlight hint
    const styleM = /^style\s+([A-Za-z0-9_.-]+)\b/i.exec(line)
    if (styleM) { highlightedIds.add(styleM[1]); continue }
    const classM = /^class\s+([A-Za-z0-9_,.-]+)\s+(\S+)/i.exec(line)
    if (classM) {
      if (/hi|accent|primary|active/i.test(classM[2])) {
        classM[1].split(',').forEach((id) => highlightedIds.add(id.trim()))
      }
      continue
    }

    const subM = /^subgraph\s+(.+)$/i.exec(line)
    if (subM) {
      if (groupStack.length >= 1) return null // nested subgraphs -> fall back to Mermaid.js
      const rest = subM[1].trim()
      let gid; let gtitle
      const idBracket = /^([A-Za-z0-9_.-]+)\s*\[(.+)\]$/.exec(rest)
      if (idBracket) {
        gid = idBracket[1]
        gtitle = unquoteLabel(idBracket[2])
      } else {
        gtitle = unquoteLabel(rest)
        gid = `g-${groups.length + 1}`
      }
      const grp = { id: gid, title: gtitle }
      groups.push(grp)
      groupStack.push(grp)
      continue
    }
    if (/^end$/i.test(line)) {
      if (groupStack.length === 0) return null
      groupStack.pop()
      continue
    }

    const split = splitEdgeChain(line)
    if (split.unsupported) return null
    const chain = split.tokens
    // Incomplete edge chain (e.g. `A -->` while streaming) -> fail closed
    if (chain.length >= 2 && chain.length % 2 === 0) return null
    if (chain.length >= 3) {
      for (let i = 0; i < chain.length - 2; i += 2) {
        const left = chain[i]
        const edge = chain[i + 1]
        const right = chain[i + 2]
        if (left.kind !== 'node' || edge.kind !== 'edge' || right.kind !== 'node') return null
        const leftParts = splitTopLevelAmpersand(left.text)
        const rightParts = splitTopLevelAmpersand(right.text)
        const leftNodes = leftParts.map((s) => ensureNode(parseNodeToken(s)))
        const rightNodes = rightParts.map((s) => ensureNode(parseNodeToken(s)))
        if (leftNodes.some((x) => !x) || rightNodes.some((x) => !x)) return null
        for (const a of leftNodes) {
          for (const b of rightNodes) {
            edges.push({
              from: a.id,
              to: b.id,
              ...(edge.label ? { label: edge.label } : {}),
              ...(edge.fallback ? { fallback: true } : {}),
              ...(edge.highlight ? { highlight: true } : {}),
              ...(edge.bidirectional ? { bidirectional: true } : {}),
              ...(edge.undirected ? { undirected: true } : {}),
            })
          }
        }
      }
      continue
    }

    // Standalone node declaration inside/outside subgraph; fail closed on unrecognized syntax
    const single = parseNodeToken(line)
    if (!single) return null
    ensureNode(single)
  }

  // Unclosed subgraph (including truncated streaming fences) -> fail closed
  if (groupStack.length !== 0) return null

  const nodes = [...nodesMap.values()]
  if (nodes.length < 2 || nodes.length > MAX_GRAPH_NODES || edges.length < 1) return null
  nodes.forEach((nd) => { if (highlightedIds.has(nd.id)) nd.highlight = true })

  return {
    type: 'graph',
    label: `Diagram with ${nodes.length} nodes and ${edges.length} connections.`,
    direction: dir,
    nodes,
    edges,
    ...(groups.length ? { groups } : {}),
  }
}

function parseSequence(lines) {
  const actorsMap = new Map()
  const messages = []
  let numbered = false

  const ensureActor = (id, title = undefined) => {
    const cleanId = id.trim()
    if (!cleanId || !/^[A-Za-z0-9_.-]+$/.test(cleanId)) return null
    const existing = actorsMap.get(cleanId)
    if (existing) {
      if (title) {
        const parsed = splitTitleNote(title)
        existing.title = parsed.title || cleanId
        if (parsed.note) existing.note = parsed.note
      }
      return existing
    }
    const parsed = splitTitleNote(title || cleanId)
    const a = { id: cleanId, title: parsed.title || cleanId, ...(parsed.note ? { note: parsed.note } : {}) }
    actorsMap.set(cleanId, a)
    return a
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    if (/^autonumber$/i.test(line)) { numbered = true; continue }

    // Fail closed on control frames, boxes, activation bars, links, and lifecycle blocks
    if (/^(?:alt|else|opt|par|and|loop|rect|box|critical|option|break|end|activate|deactivate|create|destroy|link|links|properties|details|accTitle|accDescr)\b/i.test(line)) {
      return null
    }

    // Native support for `Note over/left of/right of <actor[,actor]>: <text>`
    const noteM = /^Note\s+(over|left\s+of|right\s+of)\s+([^:]+)\s*:\s*(.+)$/i.exec(line)
    if (noteM) {
      const posRaw = noteM[1].toLowerCase()
      const position = posRaw.startsWith('left') ? 'left' : posRaw.startsWith('right') ? 'right' : 'over'
      const actorIds = noteM[2].split(',').map((s) => s.trim()).filter(Boolean)
      if (actorIds.length < 1 || actorIds.length > 2) return null
      if (position !== 'over' && actorIds.length !== 1) return null
      const noteText = noteM[3].trim().replace(/<br\s*\/?>/gi, ' · ').replace(/\\n/g, ' · ').replace(/<[^>]+>/g, '').trim()
      if (!noteText) return null
      for (const aid of actorIds) {
        if (!ensureActor(aid)) return null
      }
      messages.push({
        kind: 'note',
        position,
        actors: actorIds,
        from: actorIds[0],
        to: actorIds[actorIds.length - 1],
        label: noteText,
      })
      continue
    }

    const partM = /^(?:participant|actor)\s+([^\s]+)(?:\s+as\s+(.+))?$/i.exec(line)
    if (partM) {
      if (!ensureActor(partM[1], partM[2])) return null
      continue
    }

    // Reject activation shorthand (`->>+`, `-->>-`), cross (`-x`), or bidirectional (`<<->>`) arrows
    const msgM = /^([^\s:>-]+)\s*(-->>|--\)|-->|->>|-\)|->)\s*([^\s:+-][^\s:]*)\s*:\s*(.*)$/.exec(line)
    if (msgM) {
      const from = msgM[1].trim()
      const arrow = msgM[2]
      const to = msgM[3].trim()
      const label = msgM[4].trim().replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').trim()
      if (!ensureActor(from) || !ensureActor(to)) return null
      messages.push({
        from,
        to,
        label,
        ...(arrow.startsWith('--') ? { fallback: true } : {}),
      })
      continue
    }

    // Fail closed on any unrecognized line (including truncated streaming lines)
    return null
  }

  const actors = [...actorsMap.values()]
  if (actors.length < 2 || actors.length > MAX_SEQ_ACTORS || messages.length < 1) return null
  if (actors.length >= 2) actors[Math.floor(actors.length / 2)].highlight = true

  return {
    type: 'sequence',
    label: `Sequence across ${actors.map((a) => a.title).join(', ')}.`,
    ...(numbered ? { numbered: true } : {}),
    actors,
    messages,
  }
}

/**
 * Convert supported Mermaid source into a PraisonAI Diagram spec object,
 * or return `null` when unsupported / too dense / incomplete / explicitly opted out.
 */
export function mermaidToDiagram(source) {
  if (typeof source !== 'string') return null
  if (hasOptOutComment(source)) return null
  const allLines = source.replace(/\r\n?/g, '\n').split('\n')
  let startIdx = -1
  let header = ''
  for (let i = 0; i < allLines.length; i++) {
    const t = allLines[i].trim()
    if (!t || t.startsWith('%%')) continue
    startIdx = i
    header = t
    break
  }
  if (startIdx < 0) return null
  const body = allLines.slice(startIdx + 1)

  const directives = parseMermaidDirectives(source)
  const flowM = FLOW_ANY_DIR_RE.exec(header)
  if (flowM) {
    const res = parseFlowchart(body, flowM[1])
    return res ? { ...res, ...directives } : null
  }
  if (SEQ_HEADER_RE.test(header)) {
    const res = parseSequence(body)
    return res ? { ...res, ...directives } : null
  }
  return null
}

/** Compatibility alias for earlier callers. */
export const mermaidToVisual = mermaidToDiagram
