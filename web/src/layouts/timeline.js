import { PAD, addEyebrow, addLines, boxCls, clampWidth, finalizeConnections, fitLines, makeArrowPoints, normItem, r1, resolveEdgeStyle, shrink, tw } from '../geometry.js'

/** Timeline layout: ordered events along a flowing rail (LR or RL) with alternating labels, directional arrowheads, and sequential glow. */
export function compileTimeline(spec) {
  const rawEvents = Array.isArray(spec.events) ? spec.events : []
  if (rawEvents.length < 2) throw new Error("timeline: 'events' needs at least 2 items")
  const ev = rawEvents.map((e, i) => normItem(e, `event-${i + 1}`))
  const n = ev.length
  const W = clampWidth(spec.width, n <= 3 ? 680 : n === 4 ? 760 : 840)
  const dirUpper = String(spec.direction ?? 'LR').toUpperCase()
  const isRL = dirUpper === 'RL'
  const st = resolveEdgeStyle(
    { arrow: spec.arrow, reverse: spec.reverse, bidirectional: spec.bidirectional, undirected: spec.undirected, animate: spec.animate },
    'forward',
  )

  const shapes = []
  const top = addEyebrow(shapes, spec, W)
  const ly = top + 96
  let m = 44
  for (let k = 0; k < 4; k++) {
    const slotEst = (W - 2 * PAD - 2 * m) / Math.max(n - 1, 1)
    m = Math.max(44, Math.min(2 * slotEst - 14, 240) / 2)
  }
  const x0 = PAD + m
  const x1 = W - PAD - m
  const slot = (x1 - x0) / Math.max(n - 1, 1)

  shapes.push({ kind: 'path', d: `M${PAD} ${ly} H${W - PAD}`, cls: 'wire' })

  const xs = ev.map((_, i) => (n > 1 ? (isRL ? x1 - i * slot : x0 + i * slot) : W / 2))
  const nodes = []
  const edges = []
  let bottom = ly

  ev.forEach((it, i) => {
    const id = it.id
    const x = xs[i]
    if (i > 0) {
      const prevX = xs[i - 1]
      const sign = x >= prevX ? 1 : -1
      const sx = prevX + sign * (st.hasStartArrow ? 15 : 9)
      const ex = x - sign * (st.hasEndArrow ? 15 : 9)
      const d = `M${r1(sx)} ${ly} H${r1(ex)}`
      edges.push({ index: i - 1, from: ev[i - 1].id, to: id })
      shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: i - 1, fromId: ev[i - 1].id, toId: id })
      if (st.pathCls !== 'wire') {
        shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex: i - 1, fromId: ev[i - 1].id, toId: id })
      }
      if (st.hasEndArrow) {
        shapes.push({ kind: 'polygon', points: makeArrowPoints(x - sign * 9, ly, sign, 0, 7.5, 4), cls: st.arrCls, arrow: 'end', edgeIndex: i - 1, fromId: ev[i - 1].id, toId: id })
      }
      if (st.hasStartArrow) {
        shapes.push({ kind: 'polygon', points: makeArrowPoints(prevX + sign * 9, ly, -sign, 0, 7.5, 4), cls: st.arrCls, arrow: 'start', edgeIndex: i - 1, fromId: ev[i - 1].id, toId: id })
      }
    }

    shapes.push({ kind: 'circle', cx: r1(x), cy: ly, r: 8, cls: boxCls(it), nodeId: id })
    shapes.push({ kind: 'circle', cx: r1(x), cy: ly, r: 13, cls: 'hl', delayIndex: n - 1 - i, nodeId: id })
    const avail = n > 1 ? Math.min(2 * slot - 14, 240) : W - 2 * PAD
    const tpx = shrink(it.title, avail, 13.5, true)
    const nFit = it.note ? fitLines(it.note, avail, 13) : { lines: [], px: 13 }
    const half = Math.max(tw(it.title, tpx, true), ...nFit.lines.map((ln) => tw(ln, nFit.px))) / 2
    const lx = Math.min(Math.max(x, PAD + half), W - PAD - half)
    const yt = i % 2 === 0 ? ly - 28 - 17 * nFit.lines.length : ly + 38
    shapes.push({ kind: 'path', d: i % 2 === 0 ? `M${r1(x)} ${ly - 9} V${ly - 20}` : `M${r1(x)} ${ly + 9} V${ly + 20}`, cls: 'wire', nodeId: id })
    shapes.push({ kind: 'text', x: r1(lx), y: r1(yt), text: it.title, cls: 'mono', anchor: 'middle', fontSize: tpx !== 13.5 ? tpx : undefined, nodeId: id })
    addLines(shapes, lx, yt + 18, nFit.lines, 'sm', 'middle', 17, nFit.px, 13.5, id)
    bottom = Math.max(bottom, yt + 18 + 17 * nFit.lines.length)

    nodes.push({ ...it, index: i, x: r1(x - 14), y: ly - 14, w: 28, h: 28, connectedNodeIds: [], connectedEdgeIndices: [] })
  })

  finalizeConnections(nodes, edges)
  return { type: 'timeline', width: W, height: Math.round(bottom + PAD), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', glowCount: n, theme: spec.theme }
}
