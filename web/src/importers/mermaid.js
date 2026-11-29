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

import {
  parseGantt,
  parseJourney,
  parsePacket,
  parsePie,
  parseQuadrant,
  parseRadar,
  parseSankey,
  parseTreemap,
  parseVenn,
  parseXyChart,
} from './mermaidCharts.js'
import {
  parseArchitecture,
  parseBlockDiagram,
  parseC4,
  parseClassDiagram,
  parseErDiagram,
  parseGitGraph,
  parseKanban,
  parseMindmap,
  parseRequirement,
} from './mermaidStructured.js'
import { cleanMermaidLabel, splitTitleNote } from './mermaidText.js'

const MAX_GRAPH_NODES = 36
const MAX_SEQ_ACTORS = 10

const FLOW_ANY_DIR_RE = /^(?:flowchart|graph)\s+([A-Za-z]+)\b/i
const FLOW_SUPPORTED_DIRS = new Set(['LR', 'RL', 'TB', 'TD', 'BT'])
const SEQ_HEADER_RE = /^sequenceDiagram\b/i
const OPT_OUT_RE = /^%%\s*(?:visual|diagram)\s*:\s*off\b/i
const DIRECTIVE_RE = /^%%\s*(?:visual|diagram)\s*:\s*(.+)$/i
const MERMAID_KNOWN_HEADER_RE = /^(?:flowchart|graph|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|mindmap|timeline|zenuml|sankey(?:-beta)?|xychart(?:-beta)?|block(?:-beta)?|packet(?:-beta)?|kanban|architecture(?:-beta)?|radar(?:-beta)?|treemap(?:-beta)?|venn(?:-beta)?)\b/i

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

/**
 * Skip leading Mermaid YAML frontmatter (`---\ntitle: ...\n---`) and
 * single/multi-line `%%{init: ...}%%` directive blocks, returning remaining
 * lines plus any frontmatter `title`.
 */
function stripMermaidPreamble(source) {
  const allLines = source.replace(/\r\n?/g, '\n').split('\n')
  let i = 0
  let title = ''
  // Skip leading blank lines
  while (i < allLines.length && !allLines[i].trim()) i++
  // Optional Mermaid YAML frontmatter: --- ... ---
  if (i < allLines.length && allLines[i].trim() === '---') {
    let end = -1
    for (let j = i + 1; j < allLines.length; j++) {
      if (allLines[j].trim() === '---') { end = j; break }
    }
    if (end > i) {
      for (let j = i + 1; j < end; j++) {
        const tm = /^title\s*:\s*(.+)$/i.exec(allLines[j].trim())
        if (tm) title = cleanMermaidLabel(tm[1])
      }
      i = end + 1
    }
  }
  // Skip comments and single/multi-line %%{ ... }%% directives
  const rest = []
  let inDirective = false
  for (; i < allLines.length; i++) {
    const t = allLines[i].trim()
    if (inDirective) {
      if (t.includes('}%%')) inDirective = false
      continue
    }
    if (t.startsWith('%%{')) {
      if (!t.includes('}%%')) inDirective = true
      continue
    }
    rest.push(allLines[i])
  }
  return { lines: rest, title }
}

/** True if text starts with any Mermaid diagram header (supported or unsupported). */
export function isMermaidSource(source) {
  if (typeof source !== 'string') return false
  const { lines } = stripMermaidPreamble(source)
  for (const raw of lines) {
    const t = raw.trim()
    if (!t || t.startsWith('%%')) continue
    return MERMAID_KNOWN_HEADER_RE.test(t)
  }
  return false
}

/** True if text starts with any supported Mermaid diagram header (and is not opted out). */
export function looksLikeMermaid(source) {
  if (typeof source !== 'string') return false
  if (hasOptOutComment(source)) return false
  const { lines } = stripMermaidPreamble(source)
  for (const raw of lines) {
    const t = raw.trim()
    if (!t || t.startsWith('%%')) continue
    const fm = FLOW_ANY_DIR_RE.exec(t)
    if (fm) return FLOW_SUPPORTED_DIRS.has(fm[1].toUpperCase())
    return MERMAID_KNOWN_HEADER_RE.test(t)
  }
  return false
}

function unquoteLabel(s) {
  return cleanMermaidLabel(s)
}

/** Parse one node token like `A["Label<br/>Sub"]`, `B(Round)`, `C{Decide}`, `D[(DB)]`, `E@{ shape: cyl, label: "DB" }`, or bare `A`. */
function parseNodeToken(token) {
  const t = token.trim().replace(/:::[A-Za-z0-9_-]+$/, '').trim()
  if (!t) return null
  // Support Mermaid v11 `A@{ shape: cyl, label: "DB" }` extended node syntax
  const v11 = /^([A-Za-z0-9_.-]+)\s*@\{([\s\S]*)\}$/.exec(t)
  if (v11) {
    const id = v11[1]
    const body = v11[2]
    const lblM = /label\s*:\s*(?:"([^"]*)"|'([^']*)'|([^,}\n]+))/i.exec(body)
    const rawLbl = lblM ? (lblM[1] ?? lblM[2] ?? lblM[3] ?? '').trim() : id
    const shpM = /shape\s*:\s*(?:"([^"]*)"|'([^']*)'|([^,}\n]+))/i.exec(body)
    const rawShp = shpM ? (shpM[1] ?? shpM[2] ?? shpM[3] ?? '').trim().toLowerCase() : ''
    const v11Shape =
      /^(?:cyl|cylinder|db|database|lin-cyl|h-cyl)$/.test(rawShp) ? 'cylinder'
        : /^(?:diam|diamond|decision|question)$/.test(rawShp) ? 'diamond'
          : /^(?:stadium|pill|terminal|start|stop)$/.test(rawShp) ? 'pill'
            : /^(?:circ|circle|dbl-circ|sm-circ|f-circ|fr-circ)$/.test(rawShp) ? 'circle'
              : undefined
    const { title, note } = splitTitleNote(rawLbl)
    return { id, title: title || id, note, ...(v11Shape ? { shape: v11Shape } : {}), explicit: true }
  }
  // Order longest delimiters first
  const patterns = [
    [/^([A-Za-z0-9_.-]+)\s*\(\(\(([\s\S]*?)\)\)\)$/, 'circle'],
    [/^([A-Za-z0-9_.-]+)\s*\[\(([\s\S]*?)\)\]$/, 'cylinder'],
    [/^([A-Za-z0-9_.-]+)\s*\(\(([\s\S]*?)\)\)$/, 'circle'],
    [/^([A-Za-z0-9_.-]+)\s*\(\[([\s\S]*?)\]\)$/, 'pill'],
    [/^([A-Za-z0-9_.-]+)\s*\[\[([\s\S]*?)\]\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\{\{([\s\S]*?)\}\}$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\[\/([\s\S]*?)\/\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\[\\([\s\S]*?)\\\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\[\/([\s\S]*?)\\\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\[\\([\s\S]*?)\/\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*>([\s\S]*?)\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\[([\s\S]*?)\]$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\(([\s\S]*?)\)$/, undefined],
    [/^([A-Za-z0-9_.-]+)\s*\{([\s\S]*?)\}$/, 'diamond'],
    [/^([A-Za-z0-9_.-]+)$/, undefined],
  ]
  for (const [re, shape] of patterns) {
    const m = re.exec(t)
    if (!m) continue
    const id = m[1]
    if (m[2] !== undefined) {
      const { title, note } = splitTitleNote(m[2])
      return { id, title: title || id, note, ...(shape ? { shape } : {}), explicit: true }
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
    if (/^(?:o-+o|x-+x|-+o|-+x|o-+|x-+)/.test(rest)) {
      return { unsupported: true }
    }
    // Invisible layout link: ~~~
    let m = /^~{3,}/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: false,
        highlight: false,
        bidirectional: false,
        reverse: false,
        undirected: true,
        invisible: true,
        label: undefined,
      }
    }
    // Bidirectional pipe-labeled: <-->|text|, <-.->|text|, <==>|text|
    m = /^(<-+\.+-*>|<={2,}>|<-{2,}>)\s*\|([^|]*)\|/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('<='),
        bidirectional: true,
        reverse: false,
        undirected: false,
        label: unquoteLabel(m[2]),
      }
    }
    // Bidirectional inline text: <-- text -->, <-. text .->, <== text ==>
    m = /^<--\s+([^->\n]+?)\s+-->/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: false, bidirectional: true, reverse: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^<==\s+([^=>\n]+?)\s+==>/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: true, bidirectional: true, reverse: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^<-\.(?!-)\s*([^\n]+?)\s*\.->/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: true, highlight: false, bidirectional: true, reverse: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    // Bidirectional plain: <-->  <-.->  <==>
    m = /^(<-+\.+-*>|<={2,}>|<-{2,}>)/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('<='),
        bidirectional: true,
        reverse: false,
        undirected: false,
        label: undefined,
      }
    }
    // Reverse pipe-labeled: <--|text|, <---|text|, <-.-|text|, <==|text|
    m = /^(<-+\.+-+|<={2,}|<-{2,})\s*\|([^|]*)\|/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('<='),
        bidirectional: false,
        reverse: true,
        undirected: false,
        label: unquoteLabel(m[2]),
      }
    }
    // Reverse inline text: <-- text --, <== text ==, <-. text .-
    m = /^<--\s+([^->\n]+?)\s+--(?![->])/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: false, bidirectional: false, reverse: true, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^<==\s+([^=>\n]+?)\s+==(?!=|>)/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: true, bidirectional: false, reverse: true, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^<-\.(?!-)\s*([^\n]+?)\s*\.-(?![->])/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: true, highlight: false, bidirectional: false, reverse: true, undirected: false, label: unquoteLabel(m[1]) }
    }
    // Reverse plain: <--  <---  <-.-  <==
    m = /^(<-+\.+-+|<={2,}|<-{2,})/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.'),
        highlight: m[1].startsWith('<='),
        bidirectional: false,
        reverse: true,
        undirected: false,
        label: undefined,
      }
    }
    // Directed double-dash/thick/dotted pipe-labeled: --|label|-->  ==|label|==>  -.|label|.->
    m = /^(--|==|-\.)\s*\|([^|]*)\|\s*(-->|==>|\.->)/.exec(rest)
    if (m) {
      return {
        len: m[0].length,
        fallback: m[1].includes('.') || m[3].includes('.'),
        highlight: m[1].startsWith('='),
        bidirectional: false,
        undirected: false,
        label: unquoteLabel(m[2]),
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
    // Directed inline text: -- label -->, == label ==>, -. label .->, or -.label.->
    m = /^--\s+([^->\n]+?)\s+-->/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: false, bidirectional: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^==\s+([^=>\n]+?)\s+==>/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: true, bidirectional: false, undirected: false, label: unquoteLabel(m[1]) }
    }
    m = /^-\.(?!-)\s*([^\n]+?)\s*\.->/.exec(rest)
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
    // Undirected inline text: -- text ---, == text ===, -. text .-
    m = /^--\s+([^->\n]+?)\s+---/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: false, bidirectional: false, undirected: true, label: unquoteLabel(m[1]) }
    }
    m = /^==\s+([^=>\n]+?)\s+===/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: false, highlight: true, bidirectional: false, undirected: true, label: unquoteLabel(m[1]) }
    }
    m = /^-\.(?!-)\s*([^\n]+?)\s*\.-/.exec(rest)
    if (m) {
      return { len: m[0].length, fallback: true, highlight: false, bidirectional: false, undirected: true, label: unquoteLabel(m[1]) }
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
    if (ch === '"' || (ch === "'" && bracket === 0)) { quote = ch; buf += ch; i++; continue }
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
    if (ch === '"' || (ch === "'" && bracket === 0)) { quote = ch; buf += ch; continue }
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

/** Join multiline bracketed/quoted flowchart statements and split top-level semicolons. */
function normalizeFlowStatements(lines) {
  const joined = []
  let pending = ''
  let quote = null
  let bracket = 0

  const scanBalance = (str) => {
    for (let i = 0; i < str.length; i++) {
      const ch = str[i]
      if (quote) {
        if (ch === '\\' && quote === '"' && i + 1 < str.length) { i++; continue }
        if (ch === quote) quote = null
        continue
      }
      if (ch === '"') { quote = '"'; continue }
      if (ch === '[' || ch === '(' || ch === '{') bracket++
      else if (ch === ']' || ch === ')' || ch === '}') bracket = Math.max(0, bracket - 1)
    }
  }

  for (const raw of lines) {
    const t = raw.trim()
    if (!pending) {
      if (!t || t.startsWith('%%')) continue
      pending = t
      scanBalance(t)
    } else {
      pending += '<br/>' + t
      scanBalance(t)
    }
    if (!quote && bracket === 0) {
      joined.push(pending)
      pending = ''
    }
  }
  if (pending) joined.push(pending) // Unclosed -> splitEdgeChain fails closed!

  // Split top-level semicolons (outside quotes, brackets, pipe labels, and HTML entities like &gt;)
  const out = []
  for (const stmt of joined) {
    let buf = ''
    let q = null
    let b = 0
    let inPipe = false
    for (let i = 0; i < stmt.length; i++) {
      const ch = stmt[i]
      if (q) {
        buf += ch
        if (ch === '\\' && q === '"' && i + 1 < stmt.length) { buf += stmt[++i]; continue }
        if (ch === q) q = null
        continue
      }
      if (ch === '"') { q = '"'; buf += ch; continue }
      if (ch === '|' && b === 0) { inPipe = !inPipe; buf += ch; continue }
      if (ch === '[' || ch === '(' || ch === '{') { b++; buf += ch; continue }
      if (ch === ']' || ch === ')' || ch === '}') { b = Math.max(0, b - 1); buf += ch; continue }
      if (ch === ';' && b === 0 && !inPipe) {
        if (/(?:&|#)(?:#?\d+|#?x[0-9a-f]+|[a-z]+)$/i.test(buf)) { buf += ch; continue }
        if (buf.trim()) out.push(buf.trim())
        buf = ''
        continue
      }
      buf += ch
    }
    if (buf.trim()) out.push(buf.trim())
  }
  return out
}

function parseFlowchart(lines, dirRaw) {
  const upper = dirRaw.toUpperCase()
  if (!FLOW_SUPPORTED_DIRS.has(upper)) return null
  const dir = upper === 'TD' ? 'TB' : upper
  const nodesMap = new Map()
  const edges = []
  const groupStack = []
  const groups = []
  const allSubgraphs = []
  const highlightedIds = new Set()
  const styledIds = new Set()
  const transparentClasses = new Set()
  const transparentIds = new Set()
  const classAssignments = []
  const clickHrefs = new Map()
  const explicitNodeIds = new Set()

  const ensureNode = (parsed) => {
    if (!parsed) return null
    if (parsed.explicit) explicitNodeIds.add(parsed.id)
    const existing = nodesMap.get(parsed.id)
    if (existing) {
      if (parsed.explicit) {
        existing.title = parsed.title
        if (parsed.note) existing.note = parsed.note
        if (parsed.shape) existing.shape = parsed.shape
      }
      if (!existing.group && groupStack.length > 0) existing.group = groupStack[groupStack.length - 1].id
      return existing
    }
    const nd = {
      id: parsed.id,
      title: parsed.title,
      ...(parsed.note ? { note: parsed.note } : {}),
      ...(parsed.shape ? { shape: parsed.shape } : {}),
      ...(groupStack.length > 0 ? { group: groupStack[groupStack.length - 1].id } : {}),
    }
    nodesMap.set(parsed.id, nd)
    return nd
  }

  const isTransparentStyle = (css) => /fill\s*:\s*none\b/i.test(css) && /(?:stroke\s*:\s*none\b|stroke-width\s*:\s*0(?:px)?\b)/i.test(css)

  for (const raw of normalizeFlowStatements(lines)) {
    const line = raw.trim().replace(/;$/, '').trim()
    if (!line || line.startsWith('%%')) continue

    // Directives: accessibility, linkStyle, classDef, per-subgraph direction, and click hrefs
    if (/^(?:accTitle|accDescr|linkStyle)\b/i.test(line)) continue

    const classDefM = /^classDef\s+([A-Za-z0-9_-]+)\s+(.+)$/i.exec(line)
    if (classDefM) {
      if (isTransparentStyle(classDefM[2])) transparentClasses.add(classDefM[1])
      continue
    }
    if (/^classDef\b/i.test(line)) continue

    const dirM = /^direction\s+(LR|RL|TB|TD|BT)\b/i.exec(line)
    if (dirM) {
      const subDir = dirM[1].toUpperCase() === 'TD' ? 'TB' : dirM[1].toUpperCase()
      if (groupStack.length > 0) groupStack[groupStack.length - 1].direction = subDir
      continue
    }

    const clickM = /^click\s+([A-Za-z0-9_.-]+)\s+"([^"]+)"/i.exec(line)
    if (clickM) { clickHrefs.set(clickM[1], clickM[2]); continue }
    if (/^click\b/i.test(line)) continue

    // Track `style ID ...` or `class ID cls` for transparency and selective highlight hints
    const styleM = /^style\s+([A-Za-z0-9_.-]+)\s+(.+)$/i.exec(line)
    if (styleM) {
      if (isTransparentStyle(styleM[2])) transparentIds.add(styleM[1])
      else styledIds.add(styleM[1])
      continue
    }
    if (/^style\b/i.test(line)) continue
    const classM = /^class\s+([A-Za-z0-9_,.-]+)\s+(\S+)/i.exec(line)
    if (classM) {
      classAssignments.push({ ids: classM[1].split(',').map((id) => id.trim()).filter(Boolean), cls: classM[2] })
      continue
    }

    const subM = /^subgraph\s+(.+)$/i.exec(line)
    if (subM) {
      const rest = subM[1].trim()
      let gid; let gtitle
      const idBracket = /^([A-Za-z0-9_.-]+)\s*\[([\s\S]*)\]$/.exec(rest)
      if (idBracket) {
        gid = idBracket[1]
        gtitle = unquoteLabel(idBracket[2]).trim()
      } else if (/^[A-Za-z0-9_.-]+$/.test(rest)) {
        gid = rest
        gtitle = rest
      } else {
        gtitle = unquoteLabel(rest).trim()
        gid = `g-${allSubgraphs.length + 1}`
      }
      const parent = groupStack.length > 0 ? groupStack[groupStack.length - 1].id : undefined
      const grp = {
        id: gid,
        title: gtitle,
        ...(parent ? { parent } : {}),
      }
      allSubgraphs.push(grp)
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
              ...(edge.reverse ? { reverse: true } : {}),
              ...(edge.undirected ? { undirected: true } : {}),
              ...(edge.invisible ? { invisible: true } : {}),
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

  // Resolve class assignments (classDef may appear after or before `class`)
  for (const { ids, cls } of classAssignments) {
    if (transparentClasses.has(cls) || /^transparent$/i.test(cls)) {
      ids.forEach((id) => transparentIds.add(id))
    } else if (/hi|accent|primary|active/i.test(cls)) {
      ids.forEach((id) => highlightedIds.add(id))
    }
  }

  // Remove phantom nodes that were only created because an edge referenced a subgraph ID
  // (e.g., `Input --> AgentTeam` or forward-ref `Start --> Agent1` before `subgraph Agent1[ ]`).
  const groupById = new Map(groups.map((g) => [g.id, g]))
  const hasDescendantNode = (gid) => {
    for (const nd of nodesMap.values()) {
      if (nd.id === gid) continue
      let cur = nd.group
      while (cur) {
        if (cur === gid) return true
        cur = groupById.get(cur)?.parent
      }
    }
    return false
  }
  for (const grp of groups) {
    if (transparentIds.has(grp.id)) grp.transparent = true
    const dupNode = nodesMap.get(grp.id)
    if (dupNode && hasDescendantNode(grp.id) && (!explicitNodeIds.has(grp.id) || dupNode.title === grp.title || !grp.title)) {
      if (!grp.title && dupNode.title) grp.title = dupNode.title
      nodesMap.delete(grp.id)
    }
  }
  // Drop completely empty groups (no descendant nodes)
  const activeGroups = groups.filter((g) => hasDescendantNode(g.id))

  const nodes = [...nodesMap.values()]
  // Concentric nested subgraphs around a single core node (e.g. 5-layer stack) -> native `stack` layout
  if (nodes.length === 1 && edges.length === 0 && allSubgraphs.length >= 2) {
    const layers = [...allSubgraphs.map((g) => ({ id: g.id, title: g.title })), { ...nodes[0], highlight: true }]
    return {
      type: 'stack',
      label: `Layered stack (${layers.length} layers).`,
      layers,
    }
  }
  if (nodes.length < 2 || nodes.length > MAX_GRAPH_NODES || (edges.length < 1 && activeGroups.length < 1)) return null
  // Only treat inline `style ID ...` as a highlight hint when selective (not uniformly styling every node).
  const nodeStyleCount = nodes.filter((nd) => styledIds.has(nd.id)).length
  const applySelectiveStyles = nodeStyleCount > 0 && nodeStyleCount < nodes.length
  nodes.forEach((nd) => {
    if (highlightedIds.has(nd.id) || (applySelectiveStyles && styledIds.has(nd.id))) nd.highlight = true
    if (clickHrefs.has(nd.id)) nd.href = clickHrefs.get(nd.id)
  })

  return {
    type: 'graph',
    label: `Diagram with ${nodes.length} nodes and ${edges.length} connections.`,
    direction: dir,
    nodes,
    edges,
    ...(activeGroups.length ? { groups: activeGroups } : {}),
  }
}

function parseSequence(lines) {
  const actorsMap = new Map()
  const messages = []
  const frames = []
  const frameStack = []
  let numbered = false
  let seqTitle = ''
  const SEQ_ARROW_RE = /<<-->>|<<->>|<<--|<<-|-->>|--\)|--x|-->|->>|-\)|-x|->/

  const ensureActor = (id, title = undefined) => {
    const cleanId = id.trim()
    if (!cleanId || /[:;<>]/.test(cleanId)) return null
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
    const titleM = /^title\s*:\s*(.+)$|^title\s+(.+)$/i.exec(line)
    if (titleM && !SEQ_ARROW_RE.test(line)) { seqTitle = unquoteLabel(titleM[1] || titleM[2]); continue }
    if (/^(?:activate|deactivate|destroy|link|links|properties|details|accTitle|accDescr|classDef|class|style)\b/i.test(line) && !SEQ_ARROW_RE.test(line)) continue

    // Box grouping around participants: push dummy box frame so `end` balances
    if (/^box(?:\s+|$)/i.test(line) && !SEQ_ARROW_RE.test(line)) {
      frameStack.push({ isBox: true })
      continue
    }

    // Control frames: alt / opt / loop / par / critical / break / rect (never match participant names like `Loop->>Worker:`)
    if (!SEQ_ARROW_RE.test(line)) {
      const frameOpen = /^(alt|opt|loop|par|critical|break|rect)(?:\s+(.*))?$/i.exec(line)
      if (frameOpen) {
        const kind = frameOpen[1].toLowerCase()
        const label = kind === 'rect' ? '' : cleanMermaidLabel(frameOpen[2] || '')
        frameStack.push({ kind, label, start: messages.length, dividers: [] })
        continue
      }
      const frameDiv = /^(else|and|option)(?:\s+(.*))?$/i.exec(line)
      if (frameDiv) {
        const top = frameStack[frameStack.length - 1]
        if (top && !top.isBox) top.dividers.push({ at: messages.length, label: cleanMermaidLabel(frameDiv[2] || '') || frameDiv[1].toLowerCase() })
        continue
      }
      if (/^end$/i.test(line)) {
        if (!frameStack.length) return null
        const top = frameStack.pop()
        if (!top.isBox && messages.length > top.start) {
          frames.push({ kind: top.kind, label: top.label, start: top.start, end: messages.length - 1, ...(top.dividers.length ? { dividers: top.dividers } : {}) })
        }
        continue
      }
    }

    // Native support for `Note over/left of/right of <actor[,actor]>: <text>`
    const noteM = /^Note\s+(over|left\s+of|right\s+of)\s+([^:]+)\s*:\s*(.+)$/i.exec(line)
    if (noteM) {
      const posRaw = noteM[1].toLowerCase()
      const position = posRaw.startsWith('left') ? 'left' : posRaw.startsWith('right') ? 'right' : 'over'
      const actorIds = noteM[2].split(',').map((s) => s.trim()).filter(Boolean)
      if (actorIds.length < 1 || actorIds.length > 2) return null
      if (position !== 'over' && actorIds.length !== 1) return null
      const noteText = cleanMermaidLabel(noteM[3].replace(/<br\s*\/?>/gi, ' · ').replace(/\\n/g, ' · '))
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

    const partM = /^(?:create\s+)?(?:participant|actor|boundary|control|entity|database|collections|queue)\s+(.+?)(?:\s+as\s+(.+))?$/i.exec(line)
    if (partM) {
      if (!ensureActor(partM[1], partM[2])) return null
      continue
    }

    // Sequence arrows including bidirectional (`<<->>`, `<<-->>`), reverse (`<<-`, `<<--`), optional +/- activation suffix, and spaced actor names
    const msgM = /^([^:>-]+?)\s*(<<-->>|<<->>|<<--|<<-|-->>|--\)|--x|-->|->>|-\)|-x|->)([+-]?)\s*([^:+-][^:]*?)\s*:\s*(.*)$/.exec(line)
    if (msgM) {
      const from = msgM[1].trim()
      const arrow = msgM[2]
      const to = msgM[4].trim()
      const label = cleanMermaidLabel(msgM[5])
      if (!ensureActor(from) || !ensureActor(to)) return null
      const isBi = arrow === '<<->>' || arrow === '<<-->>'
      const isRev = arrow === '<<-' || arrow === '<<--'
      messages.push({
        from,
        to,
        label,
        ...(arrow.startsWith('--') || arrow.startsWith('<<--') || arrow.endsWith('x') ? { fallback: true } : {}),
        ...(isBi ? { bidirectional: true } : {}),
        ...(isRev ? { reverse: true } : {}),
      })
      continue
    }

    // Fail closed on any unrecognized line (including truncated streaming lines)
    return null
  }

  if (frameStack.length !== 0) return null
  const actors = [...actorsMap.values()]
  if (actors.length < 2 || actors.length > MAX_SEQ_ACTORS || messages.length < 1) return null
  if (actors.length >= 2) actors[Math.floor(actors.length / 2)].highlight = true

  return {
    type: 'sequence',
    label: seqTitle || `Sequence across ${actors.map((a) => a.title).join(', ')}.`,
    ...(seqTitle ? { eyebrow: seqTitle } : {}),
    ...(numbered ? { numbered: true } : {}),
    ...(frames.length ? { frames } : {}),
    actors,
    messages,
  }
}

function parseTimeline(lines) {
  let title = ''
  let section = ''
  const events = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = unquoteLabel(m[1]); continue }
    m = /^section\s+(.+)$/i.exec(line)
    if (m) { section = unquoteLabel(m[1]); continue }

    if (line.startsWith(':')) {
      const note = cleanMermaidLabel(line.slice(1))
      if (events.length && note) {
        const prev = events[events.length - 1]
        prev.note = prev.note ? `${prev.note} · ${note}` : note
      }
      continue
    }
    const parts = line.split(':').map((s) => cleanMermaidLabel(s)).filter(Boolean)
    if (parts.length >= 2) {
      events.push({
        title: parts[0],
        note: parts.slice(1).join(' · '),
        ...(section ? { description: section } : {}),
      })
    } else if (parts.length === 1) {
      events.push({ title: parts[0], ...(section ? { note: section } : {}) })
    }
  }
  if (events.length < 2) return null
  return {
    type: 'timeline',
    label: title || `Timeline with ${events.length} milestones.`,
    ...(title ? { eyebrow: title } : {}),
    events,
  }
}

function parseStateDiagram(lines) {
  const nodesMap = new Map()
  const edges = []
  const groups = []
  const groupStack = []
  let direction = 'TB'
  let startCount = 0
  let endCount = 0

  const ensureState = (id, title = undefined) => {
    const clean = id.trim()
    if (!clean) return null
    let nd = nodesMap.get(clean)
    if (!nd) {
      nd = {
        id: clean,
        title: title || clean,
        ...(groupStack.length ? { group: groupStack[0].id } : {}),
      }
      nodesMap.set(clean, nd)
    } else if (title) {
      nd.title = title
    }
    return nd
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^(?:note|end note|classDef|class)\b/i.test(line)) continue
    const dirM = /^direction\s+(LR|RL|TB|TD|BT)$/i.exec(line)
    if (dirM) { direction = dirM[1].toUpperCase() === 'TD' ? 'TB' : dirM[1].toUpperCase(); continue }

    if (line === '}') { if (groupStack.length) groupStack.pop(); continue }
    const choiceM = /^state\s+([A-Za-z0-9_.-]+)\s+<<(choice|fork|join)>>$/i.exec(line)
    if (choiceM) {
      const st = ensureState(choiceM[1])
      if (st && choiceM[2].toLowerCase() === 'choice') st.shape = 'diamond'
      continue
    }
    const compM = /^state\s+(?:"([^"]+)"\s+as\s+)?([A-Za-z0-9_.-]+)\s*\{$/i.exec(line)
    if (compM) {
      const grp = { id: compM[2], title: cleanMermaidLabel(compM[1] || compM[2]) }
      if (groupStack.length === 0) groups.push(grp)
      groupStack.push(groupStack.length === 0 ? grp : groupStack[0])
      continue
    }
    const aliasM = /^state\s+"([^"]+)"\s+as\s+([A-Za-z0-9_.-]+)$/i.exec(line)
    if (aliasM) { ensureState(aliasM[2], cleanMermaidLabel(aliasM[1])); continue }

    const transM = /^(\[\*\]|[A-Za-z0-9_.-]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/.exec(line)
    if (transM) {
      let from = transM[1]
      let to = transM[2]
      if (from === '[*]') {
        from = `__start_${++startCount}`
        ensureState(from, 'Start').highlight = true
      } else {
        ensureState(from)
      }
      if (to === '[*]') {
        to = `__end_${++endCount}`
        ensureState(to, 'End').fallback = true
      } else {
        ensureState(to)
      }
      const lbl = transM[3] ? cleanMermaidLabel(transM[3]) : ''
      edges.push({ from, to, ...(lbl ? { label: lbl } : {}) })
      continue
    }

    const descM = /^([A-Za-z0-9_.-]+)\s*:\s*(.+)$/.exec(line)
    if (descM) {
      const st = ensureState(descM[1])
      const desc = cleanMermaidLabel(descM[2])
      if (st && desc) st.note = st.note ? `${st.note} · ${desc}` : desc
    }
  }
  // Remove phantom nodes whose ID matches a composite state group with child states
  for (const grp of groups) {
    const hasChild = [...nodesMap.values()].some((nd) => nd.id !== grp.id && nd.group === grp.id)
    if (hasChild && nodesMap.has(grp.id)) nodesMap.delete(grp.id)
  }
  const nodes = [...nodesMap.values()]
  if (nodes.length < 2 || edges.length < 1) return null
  return { type: 'graph', direction, label: `State diagram (${nodes.length} states).`, nodes, edges, ...(groups.length ? { groups } : {}) }
}

function parseZenUml(lines) {
  const actorsMap = new Map()
  const messages = []
  const stack = ['Client']

  const ensure = (id) => {
    const clean = id.trim()
    if (!clean) return
    if (!actorsMap.has(clean)) actorsMap.set(clean, { id: clean, title: clean })
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('//') || line.startsWith('%%') || /^title\b/i.test(line)) continue
    if (line === '}') { if (stack.length > 1) stack.pop(); continue }
    const annoM = /^@\w+\s+([A-Za-z0-9_.-]+)/.exec(line)
    if (annoM) { ensure(annoM[1]); continue }
    const arrowCallM = /^([A-Za-z0-9_.-]+)\s*->\s*([A-Za-z0-9_.-]+)\.([A-Za-z0-9_.-]+\([^)]*\))\s*(\{)?$/.exec(line)
    if (arrowCallM) {
      ensure(arrowCallM[1]); ensure(arrowCallM[2])
      messages.push({ from: arrowCallM[1], to: arrowCallM[2], label: cleanMermaidLabel(arrowCallM[3]) })
      if (arrowCallM[4]) stack.push(arrowCallM[2])
      continue
    }
    const arrowBlockM = /^([A-Za-z0-9_.-]+)\s*->\s*([A-Za-z0-9_.-]+)\s*(?::\s*([^{]+?)\s*)?\{$/.exec(line)
    if (arrowBlockM) {
      ensure(arrowBlockM[1]); ensure(arrowBlockM[2])
      messages.push({ from: arrowBlockM[1], to: arrowBlockM[2], label: cleanMermaidLabel(arrowBlockM[3] || 'call') })
      stack.push(arrowBlockM[2])
      continue
    }
    const arrowM = /^([A-Za-z0-9_.-]+)\s*(-->|->)\s*([A-Za-z0-9_.-]+)\s*:\s*(.+)$/.exec(line)
    if (arrowM) {
      ensure(arrowM[1]); ensure(arrowM[3])
      messages.push({
        from: arrowM[1],
        to: arrowM[3],
        label: cleanMermaidLabel(arrowM[4].replace(/;\s*$/, '')),
        ...(arrowM[2] === '-->' ? { fallback: true } : {}),
      })
      continue
    }
    const callM = /^(?:([A-Za-z0-9_.-]+)\s*=\s*)?([A-Za-z0-9_.-]+)\.([A-Za-z0-9_.-]+)\(([^)]*)\)\s*;?\s*(\{)?/.exec(line)
    if (callM) {
      const caller = stack[stack.length - 1]
      const target = callM[2]
      const msg = cleanMermaidLabel(`${callM[3]}(${callM[4].trim()})`)
      ensure(caller); ensure(target)
      messages.push({ from: caller, to: target, label: msg })
      if (callM[5]) stack.push(target)
      continue
    }
    const retM = /^return\s+(.+)$/i.exec(line)
    if (retM) {
      const retLbl = cleanMermaidLabel(retM[1].replace(/;\s*$/, ''))
      if (stack.length > 1) {
        const cur = stack[stack.length - 1]
        const prev = stack[stack.length - 2]
        messages.push({ from: cur, to: prev, label: retLbl, fallback: true })
      } else if (messages.length > 0) {
        const last = messages[messages.length - 1]
        messages.push({ from: last.to, to: last.from, label: retLbl, fallback: true })
      }
    }
  }
  const actors = [...actorsMap.values()]
  if (actors.length < 2 || messages.length < 1) return null
  return { type: 'sequence', label: `ZenUML sequence (${actors.length} actors).`, actors, messages }
}

/**
 * Convert supported Mermaid source into a PraisonAI Diagram spec object,
 * or return `null` when unsupported / too dense / incomplete / explicitly opted out.
 */
export function mermaidToDiagram(source) {
  if (typeof source !== 'string') return null
  if (hasOptOutComment(source)) return null
  const { lines: allLines, title: fmTitle } = stripMermaidPreamble(source)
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
  const finish = (res) => {
    if (!res) return null
    const extra = fmTitle && !res.eyebrow && !res.title ? { eyebrow: fmTitle } : {}
    return { ...res, ...extra, ...directives }
  }

  const flowM = FLOW_ANY_DIR_RE.exec(header)
  if (flowM) return finish(parseFlowchart(body, flowM[1]))
  if (SEQ_HEADER_RE.test(header)) return finish(parseSequence(body))
  if (/^timeline\b/i.test(header)) return finish(parseTimeline(body))
  if (/^stateDiagram(?:-v2)?\b/i.test(header)) return finish(parseStateDiagram(body))
  if (/^classDiagram\b/i.test(header)) return finish(parseClassDiagram(body))
  if (/^erDiagram\b/i.test(header)) return finish(parseErDiagram(body))
  if (/^pie\b/i.test(header)) return finish(parsePie(body, header.replace(/^pie\b/i, '').trim()))
  if (/^xychart(?:-beta)?\b/i.test(header)) return finish(parseXyChart(body))
  if (/^gantt\b/i.test(header)) return finish(parseGantt(body))
  if (/^journey\b/i.test(header)) return finish(parseJourney(body))
  if (/^quadrantChart\b/i.test(header)) return finish(parseQuadrant(body))
  if (/^mindmap\b/i.test(header)) return finish(parseMindmap(body))
  if (/^gitGraph\b/i.test(header)) return finish(parseGitGraph(body))
  if (/^kanban\b/i.test(header)) return finish(parseKanban(body))
  if (/^packet(?:-beta)?\b/i.test(header)) return finish(parsePacket(body))
  if (/^radar(?:-beta)?\b/i.test(header)) return finish(parseRadar(body))
  if (/^treemap(?:-beta)?\b/i.test(header)) return finish(parseTreemap(body))
  if (/^sankey(?:-beta)?\b/i.test(header)) return finish(parseSankey(body))
  if (/^block(?:-beta)?\b/i.test(header)) return finish(parseBlockDiagram(body))
  if (/^architecture(?:-beta)?\b/i.test(header)) return finish(parseArchitecture(body))
  if (/^(C4Context|C4Container|C4Component|C4Dynamic|C4Deployment)\b/i.test(header)) return finish(parseC4(body, header.split(/\s+/)[0]))
  if (/^requirementDiagram\b/i.test(header)) return finish(parseRequirement(body))
  if (/^zenuml\b/i.test(header)) return finish(parseZenUml(body))
  if (/^venn(?:-beta)?\b/i.test(header)) return finish(parseVenn(body))
  return null
}

/** Compatibility alias for earlier callers. */
export const mermaidToVisual = mermaidToDiagram
