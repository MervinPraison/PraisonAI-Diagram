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

export function normalizeStatus(raw) {
  if (raw == null) return undefined
  const v = String(raw).trim().toLowerCase()
  if (v === 'pass' || v === 'ok' || v === 'success') return 'pass'
  if (v === 'warn' || v === 'warning' || v === 'caution') return 'warn'
  if (v === 'danger' || v === 'error' || v === 'fail' || v === 'blocked' || v === 'critical') return 'danger'
  if (v === 'active' || v === 'running' || v === 'info') return 'active'
  if (v === 'idle' || v === 'muted' || v === 'disabled' || v === 'pending') return 'idle'
  return undefined
}

export function normItem(raw, fallbackId) {
  if (typeof raw === 'string' || typeof raw === 'number') {
    return { id: fallbackId, title: String(raw), link: true }
  }
  if (raw && typeof raw === 'object') {
    const title = raw.title != null ? String(raw.title) : fallbackId
    const status = normalizeStatus(raw.status)
    const badge = raw.badge != null && String(raw.badge).trim() ? String(raw.badge).trim() : undefined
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
      ...(status ? { status } : {}),
      ...(badge ? { badge } : {}),
      shape: raw.shape != null ? String(raw.shape).trim().toLowerCase() : undefined,
      link: raw.link !== false,
    }
  }
  return { id: fallbackId, title: fallbackId, link: true }
}

export function boxCls(it) {
  if (it.status === 'pass') return 'boxOk'
  if (it.status === 'warn') return 'boxWarn'
  if (it.status === 'danger') return 'boxDanger'
  if (it.status === 'active') return 'boxHi'
  if (it.status === 'idle') return 'boxIdle'
  return it.highlight ? 'boxHi' : it.fallback ? 'boxBack' : 'box'
}

export function badgeClsPair(status) {
  if (status === 'pass') return ['badgeOk', 'badgeOkT']
  if (status === 'danger') return ['badgeDanger', 'badgeDangerT']
  if (status === 'warn' || status === 'active') return ['badgeWarn', 'badgeWarnT']
  if (status === 'idle') return ['badgeIdle', 'badgeIdleT']
  return ['badgeAcc', 'badgeAccT']
}

/** Emit a compact top-right status/badge chip anchored to a node's bounding box. */
export function emitNodeBadge(shapes, it, box) {
  if (!it?.badge || !box) return
  const txt = String(it.badge).toUpperCase()
  const [rectCls, textCls] = badgeClsPair(it.status)
  const bw = Math.max(28, Math.round(tw(txt, 10.5, true) + 14))
  const bh = 18
  const bx = r1(box.x + box.w - bw - 6)
  const by = r1(Math.max(2, box.y - 9))
  shapes.push({ kind: 'rect', x: bx, y: by, w: bw, h: bh, rx: 9, cls: rectCls, nodeId: it.id })
  shapes.push({ kind: 'text', x: r1(bx + bw / 2), y: r1(by + 12.5), text: txt, cls: textCls, anchor: 'middle', nodeId: it.id })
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
  const status = normalizeStatus(e.status)
  const isBack = Boolean(forceBack || e.fallback || e.dashed || status === 'danger')
  const isOk = !isBack && status === 'pass'
  const isIdle = !isBack && status === 'idle'
  const isHi = Boolean(e.highlight || e.thick || status === 'active' || status === 'warn')
  let animate
  if (e.animate === false || (isIdle && e.animate == null)) {
    animate = 'none'
  } else if (e.animate === true || e.animate == null || String(e.animate).trim().toLowerCase() === 'auto') {
    animate = arrow
  } else {
    animate = normalizeArrowKind(e.animate, arrow)
  }

  let pathCls
  if (animate === 'forward') pathCls = isBack ? 'back' : isOk ? 'flowOk' : 'flow'
  else if (animate === 'reverse') pathCls = isBack ? 'backR' : isOk ? 'flowOkR' : 'flowR'
  else if (animate === 'both') pathCls = isBack ? 'backBi' : isOk ? 'flowOkBi' : 'flowBi'
  else pathCls = isBack ? 'wireBack' : isOk ? 'wireOk' : isIdle ? 'wireIdle' : isHi ? 'wireHi' : 'wire'

  const arrCls = isBack ? 'arrBack' : isOk ? 'arrOk' : isIdle ? 'arrIdle' : 'arr'

  return {
    arrow,
    hasEndArrow: arrow === 'forward' || arrow === 'both',
    hasStartArrow: arrow === 'reverse' || arrow === 'both',
    isBack,
    status,
    arrCls,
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
