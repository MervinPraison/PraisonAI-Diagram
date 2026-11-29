/**
 * Shared geometry, typography fitting, item normalization, and graph connection helpers
 * used by every modular layout plugin.
 */
import { safeHref } from './parser.js'

export const PAD = 18

export const r1 = (n) => Math.round(n * 10) / 10
export const tw = (s, px, mono = false) => String(s).length * px * (mono ? 0.62 : 0.56)

export function wrap(s, maxPx, px = 13.5) {
  const words = String(s).split(/\s+/).filter(Boolean)
  const lines = []
  let cur = ''
  for (const w of words) {
    const nxt = cur ? `${cur} ${w}` : w
    if (cur && tw(nxt, px) > maxPx) {
      lines.push(cur)
      cur = w
    } else {
      cur = nxt
    }
  }
  if (cur) lines.push(cur)
  return lines
}

export function shrink(s, maxPx, px, mono = false, minPx = 11.5) {
  let cur = px
  while (cur >= minPx) {
    if (tw(s, cur, mono) <= maxPx) return cur
    cur -= 0.5
  }
  return minPx
}

export function fitLines(s, maxPx, px, mono = false) {
  const safeMax = Math.max(maxPx, 48)
  let lines = mono ? [String(s)] : wrap(s, safeMax, px)
  const widest = lines.reduce((a, b) => (tw(b, px, mono) > tw(a, px, mono) ? b : a), '')
  const size = shrink(widest, safeMax, px, mono, 11.5)
  if (size !== px && !mono) lines = wrap(s, safeMax, size)
  return { lines, px: size }
}

export function normItem(raw, fallbackId) {
  if (typeof raw === 'string' || typeof raw === 'number') {
    return { id: fallbackId, title: String(raw), link: true }
  }
  if (raw && typeof raw === 'object') {
    const title = raw.title != null ? String(raw.title) : fallbackId
    return {
      id: raw.id != null && String(raw.id).trim() ? String(raw.id).trim() : fallbackId,
      title,
      note: raw.note != null ? String(raw.note) : undefined,
      detail: raw.detail != null ? String(raw.detail) : undefined,
      description: raw.description != null ? String(raw.description) : undefined,
      code: raw.code != null ? String(raw.code) : undefined,
      href: safeHref(raw.href),
      highlight: Boolean(raw.highlight),
      fallback: Boolean(raw.fallback),
      shape: raw.shape != null ? String(raw.shape).trim().toLowerCase() : undefined,
      link: raw.link !== false,
    }
  }
  return { id: fallbackId, title: fallbackId, link: true }
}

export function boxCls(it) {
  return it.highlight ? 'boxHi' : it.fallback ? 'boxBack' : 'box'
}

export function clampWidth(raw, fallback = 880) {
  const n = Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.max(420, Math.min(1600, Math.round(n)))
}

export function addEyebrow(shapes, spec, W) {
  if (!spec.eyebrow) return PAD
  const txt = String(spec.eyebrow).toUpperCase()
  const px = shrink(txt, (W - 2 * PAD) / 1.15, 12, true, 9.5)
  shapes.push({
    kind: 'text',
    x: PAD,
    y: PAD + 6,
    text: txt,
    cls: spec.accent_eyebrow ? 'ebA' : 'eb',
    fontSize: px !== 12 ? px : undefined,
  })
  return PAD + 22
}

export function addLines(shapes, x, y, lines, cls, anchor, gap, px, basePx, nodeId) {
  lines.forEach((ln, i) => {
    shapes.push({
      kind: 'text',
      x: r1(x),
      y: r1(y + i * gap),
      text: ln,
      cls,
      anchor,
      fontSize: px !== basePx ? px : undefined,
      nodeId,
    })
  })
}

export function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}

export function makeArrowPoints(tx, ty, ux, uy, len = 9, halfW = 4.6) {
  const bx = tx - ux * len
  const by = ty - uy * len
  const px = -uy * halfW
  const py = ux * halfW
  return `${r1(tx)},${r1(ty)} ${r1(bx + px)},${r1(by + py)} ${r1(bx - px)},${r1(by - py)}`
}

export function normalizeArrowKind(raw, fallback = 'forward') {
  if (raw == null) return fallback
  const v = String(raw).trim().toLowerCase()
  if (v === 'forward' || v === 'end' || v === 'right' || v === 'out') return 'forward'
  if (v === 'reverse' || v === 'back' || v === 'start' || v === 'left' || v === 'in') return 'reverse'
  if (v === 'both' || v === 'bidirectional' || v === 'bi') return 'both'
  if (v === 'none' || v === 'undirected' || v === 'off' || v === 'false') return 'none'
  return fallback
}

export function resolveEdgeStyle(edge = {}, defaultArrow = 'forward', forceBack = false) {
  const e = edge && typeof edge === 'object' ? edge : {}
  let arrow = normalizeArrowKind(e.arrow, null)
  if (!arrow) {
    if (e.undirected) arrow = 'none'
    else if (e.bidirectional) arrow = 'both'
    else if (e.reverse) arrow = 'reverse'
    else arrow = normalizeArrowKind(defaultArrow, 'forward')
  }
  const isBack = Boolean(forceBack || e.fallback || e.dashed)
  const isHi = Boolean(e.highlight || e.thick)
  let animate
  if (e.animate === false) {
    animate = 'none'
  } else if (e.animate === true || e.animate == null || String(e.animate).trim().toLowerCase() === 'auto') {
    animate = arrow
  } else {
    animate = normalizeArrowKind(e.animate, arrow)
  }

  let pathCls
  if (animate === 'forward') pathCls = isBack ? 'back' : 'flow'
  else if (animate === 'reverse') pathCls = isBack ? 'backR' : 'flowR'
  else if (animate === 'both') pathCls = isBack ? 'backBi' : 'flowBi'
  else pathCls = isBack ? 'wireBack' : isHi ? 'wireHi' : 'wire'

  return {
    arrow,
    hasEndArrow: arrow === 'forward' || arrow === 'both',
    hasStartArrow: arrow === 'reverse' || arrow === 'both',
    isBack,
    arrCls: isBack ? 'arrBack' : 'arr',
    animate,
    pathCls,
    bidirectional: animate === 'both',
    reverse: arrow === 'reverse',
    undirected: arrow === 'none',
  }
}

export function finalizeConnections(nodes, edges) {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  for (const e of edges) {
    const a = byId.get(e.from)
    const b = byId.get(e.to)
    if (a) {
      if (!a.connectedNodeIds.includes(e.to)) a.connectedNodeIds.push(e.to)
      a.connectedEdgeIndices.push(e.index)
    }
    if (b) {
      if (!b.connectedNodeIds.includes(e.from)) b.connectedNodeIds.push(e.from)
      b.connectedEdgeIndices.push(e.index)
    }
  }
}
