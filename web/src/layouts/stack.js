import { addEyebrow, boxCls, clampWidth, emitNodeBadge, finalizeConnections, normItem, shrink, tw } from '../geometry.js'

/** Stack layout: nested concentric layers with an inside-out highlight sweep. */
export function compileStack(spec) {
  const W = clampWidth(spec.width, 720)
  const rawLayers = Array.isArray(spec.layers) ? spec.layers : []
  if (rawLayers.length < 2) throw new Error("stack: 'layers' needs at least 2 items")
  const rows = rawLayers.map((l, i) => normItem(l, `layer-${i + 1}`))

  const shapes = []
  const top = addEyebrow(shapes, spec, W) - 4
  const n = rows.length
  const w0 = W - 16
  let below = false
  rows.forEach((it, i) => {
    const w = w0 - i * 48
    const left = Math.max(tw(it.title.toUpperCase(), 13.5, true) * 1.06, tw(it.note ?? '', 13.5))
    if (it.detail && left + 24 + tw(it.detail, 12.5, true) > w - 32) below = true
  })
  const step = below ? 72 : 56
  const innerH = below ? 66 : 50

  const nodes = []
  const edges = []

  rows.forEach((it, i) => {
    const id = it.id
    const x = 8 + i * 24
    const y = top + i * step
    const w = w0 - i * 48
    const h = i === n - 1 ? innerH : top + (n - 1) * step + innerH + (n - 1 - i) * 22 - y
    const rx = Math.max(12 - i, 4)
    const cls = it.status ? boxCls(it) : i === n - 1 ? 'inner' : i === 0 && spec.outer_dashed ? 'ring m' : 'ring'
    shapes.push({ kind: 'rect', x, y, w, h, rx, cls, nodeId: id })
    shapes.push({ kind: 'rect', x, y, w, h, rx, cls: 'hl', delayIndex: i, nodeId: id })
    emitNodeBadge(shapes, it, { x, y, w, h })

    const tpx = shrink(it.title.toUpperCase(), (w - 32) * 0.94, 13.5, true)
    shapes.push({ kind: 'text', x: x + 16, y: y + 22, text: it.title.toUpperCase(), cls: 'lab', fontSize: tpx !== 13.5 ? tpx : undefined, nodeId: id })
    if (it.note) {
      const npx = shrink(it.note, w - 32, 13.5)
      shapes.push({ kind: 'text', x: x + 16, y: y + 40, text: it.note, cls: 'q', fontSize: npx !== 13.5 ? npx : undefined, nodeId: id })
    }
    if (it.detail) {
      if (below) {
        const dpx = shrink(it.detail, w - 32, 12.5, true)
        shapes.push({ kind: 'text', x: x + 16, y: y + 58, text: it.detail, cls: 'p', fontSize: dpx !== 12.5 ? dpx : undefined, nodeId: id })
      } else {
        shapes.push({ kind: 'text', x: x + w - 16, y: y + 30, text: it.detail, cls: 'p', anchor: 'end', nodeId: id })
      }
    }
    if (i > 0) edges.push({ index: i - 1, from: rows[i - 1].id, to: id })
    nodes.push({ ...it, highlight: it.highlight || i === n - 1, index: i, x, y, w, h, connectedNodeIds: [], connectedEdgeIndices: [] })
  })

  finalizeConnections(nodes, edges)
  const H = top + (n - 1) * step + innerH + (n - 1) * 22 + 12
  return { type: 'stack', width: W, height: Math.round(H), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', glowCount: n, theme: spec.theme }
}
