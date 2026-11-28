import { addEyebrow, addLines, clampWidth, finalizeConnections, fitLines, normItem, polar, r1, shrink } from '../geometry.js'

/** Loop layout: 3-8 numbered nodes on a circle with an orbiting dot. */
export function compileLoop(spec) {
  const W = Math.max(560, clampWidth(spec.width))
  const rawNodes = Array.isArray(spec.nodes) ? spec.nodes : []
  if (rawNodes.length < 3 || rawNodes.length > 8) throw new Error("loop: 'nodes' needs 3-8 items")
  const items = rawNodes.map((n, i) => normItem(n, `node-${i + 1}`))

  const shapes = []
  const top = addEyebrow(shapes, spec, W)
  let r = Number(spec.radius) || (items.length <= 6 ? 145 : 185)
  let labW = items.length <= 6 ? 185 : 145
  if (W / 2 - r - 50 < labW) {
    r = Math.max(100, Math.floor(W / 2 - 50 - labW))
    labW = Math.max(90, Math.floor(W / 2 - r - 50))
  }
  const firstTitle = fitLines(items[0].title, labW, 15)
  const firstNote = items[0].note ? fitLines(items[0].note, labW, 12) : { lines: [], px: 12 }
  const firstBlock = 18 * (firstTitle.lines.length - 1) + 15 * firstNote.lines.length
  const cx = W / 2
  const cy = top + 70 + firstBlock + 16 + r

  shapes.push({ kind: 'circle', cx, cy, r, cls: 'orbit' })
  shapes.push({ kind: 'circle', cx, cy, r, cls: 'orbitF' })
  shapes.push({ kind: 'circle', cx, cy: cy - r, r: 6, cls: 'dot', spin: true })

  const center = Array.isArray(spec.center)
    ? spec.center.map(String)
    : typeof spec.center === 'string' && spec.center.trim()
      ? [spec.center.trim()]
      : []
  if (spec.center_eyebrow) {
    shapes.push({ kind: 'text', x: cx, y: cy - 12 * center.length - 14, text: String(spec.center_eyebrow).toUpperCase(), cls: 'ebA', anchor: 'middle' })
  }
  center.slice(0, 3).forEach((ln, i) => {
    const big = center.length === 1 || i === 0 || i === center.length - 1
    const base = big ? 22 : 12
    const px = shrink(ln, 2 * r - 70, base)
    shapes.push({ kind: 'text', x: cx, y: r1(cy + 4 + (i - (center.length - 1) / 2) * 24), text: ln, cls: big ? 'h1' : 'sm', anchor: 'middle', fontSize: big || px !== base ? px : undefined })
  })

  const nodes = []
  const edges = []
  let bottom = cy + r

  items.forEach((it, i) => {
    const id = it.id
    const nextId = items[(i + 1) % items.length].id
    edges.push({ index: i, from: id, to: nextId })

    const angle = -90 + (i * 360) / items.length
    const [x, y] = polar(cx, cy, r, angle)
    const nodeCls = it.highlight ? 'nodeHi' : it.fallback ? 'nodeBack' : 'node'
    shapes.push({ kind: 'circle', cx: r1(x), cy: r1(y), r: 20, cls: nodeCls, nodeId: id })
    shapes.push({ kind: 'text', x: r1(x), y: r1(y + 4), text: String(i + 1).padStart(2, '0'), cls: 'num', anchor: 'middle', nodeId: id })

    const tFit = fitLines(it.title, labW, 15)
    const nFit = it.note ? fitLines(it.note, labW, 12) : { lines: [], px: 12 }
    const block = 18 * (tFit.lines.length - 1) + 15 * nFit.lines.length
    const dx = x - cx
    let tx; let ty; let anc
    if (Math.abs(dx) < 1) {
      tx = x; ty = y < cy ? y - 30 - block : y + 40; anc = 'middle'
    } else if (dx > 0) {
      tx = x + 30; ty = y - 6; anc = 'start'
    } else {
      tx = x - 30; ty = y - 6; anc = 'end'
    }
    addLines(shapes, tx, ty, tFit.lines, 'h2', anc, 18, tFit.px, 15, id)
    const noteY = ty + 18 * (tFit.lines.length - 1) + 18
    addLines(shapes, tx, noteY, nFit.lines, 'sm', anc, 15, nFit.px, 12, id)
    bottom = Math.max(bottom, noteY + 15 * nFit.lines.length)

    nodes.push({ ...it, index: i, x: r1(x - 20), y: r1(y - 20), w: 40, h: 40, connectedNodeIds: [], connectedEdgeIndices: [] })
  })

  finalizeConnections(nodes, edges)
  return { type: 'loop', width: W, height: Math.round(bottom + 30), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', spinCenter: { cx, cy }, theme: spec.theme }
}
