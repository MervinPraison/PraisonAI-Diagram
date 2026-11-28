import { PAD, addEyebrow, addLines, clampWidth, finalizeConnections, fitLines, normItem, r1, shrink, tw } from '../geometry.js'

/** Fan layout: one source connected to many targets (1 or 2 columns, direction out | in). */
export function compileFan(spec) {
  if (!spec.source) throw new Error("fan: 'source' is required")
  const rawTargets = Array.isArray(spec.targets) ? spec.targets : []
  if (rawTargets.length < 1) throw new Error("fan: 'targets' needs at least 1 item")
  const src = normItem(spec.source, 'source')
  const targets = rawTargets.map((t, i) => normItem(t, `target-${i + 1}`))
  const cols = targets.length > 6 ? 2 : 1
  const W = clampWidth(spec.width, cols === 1 ? 680 : 780)

  const shapes = []
  let top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const rows = Math.ceil(targets.length / cols)
  const sw = Math.min(240, Math.max(156, Math.round(W * 0.29)))
  const tx0 = PAD + sw + 76
  const pw = Math.max(96, (W - PAD - tx0 - (cols - 1) * 14) / cols)

  if (spec.targets_eyebrow) {
    shapes.push({ kind: 'text', x: tx0, y: top + 6, text: String(spec.targets_eyebrow).toUpperCase(), cls: 'eb' })
    top += 18
  }
  const ys = Array.from({ length: rows }, (_, r) => top + 4 + r * 42)
  const H0 = ys[ys.length - 1] + 34 + PAD

  const snote = src.note ? fitLines(src.note, sw - 34, 13.5) : { lines: [], px: 13.5 }
  const big = tw(src.title, 20) <= sw - 34
  const stitle = fitLines(src.title, sw - 34, big ? 20 : 16)
  const sh = 40 + 22 * stitle.lines.length + 18 * snote.lines.length
  const sy = (ys[0] + ys[ys.length - 1] + 34) / 2 - sh / 2
  const mid = r1(sy + sh / 2)
  const trunk = tx0 - 22
  const reverse = String(spec.direction ?? 'out').toLowerCase() === 'in'

  if (cols === 2) {
    const gy0 = ys[0] - 10
    const gy1 = ys[ys.length - 1] + 44
    shapes.push({ kind: 'rect', x: tx0 - 12, y: gy0, w: r1(W - PAD - tx0 + 12), h: gy1 - gy0, rx: 12, cls: 'soft' })
  }

  const nodes = []
  const edges = []

  shapes.push({ kind: 'rect', x: PAD, y: r1(sy), w: sw, h: sh, rx: 12, cls: src.highlight ? 'boxHi' : 'card', nodeId: src.id })
  addLines(shapes, PAD + 18, sy + 32, stitle.lines, big ? 'h1' : 'h2', 'start', 22, stitle.px, big ? 22 : 16, src.id)
  addLines(shapes, PAD + 18, sy + 32 + 22 * stitle.lines.length + 4, snote.lines, 'sm', 'start', 18, snote.px, 13.5, src.id)
  nodes.push({ ...src, index: 0, x: PAD, y: r1(sy), w: sw, h: sh, connectedNodeIds: [], connectedEdgeIndices: [] })

  shapes.push({ kind: 'path', d: `M${PAD + sw} ${mid} H${trunk}`, cls: reverse ? 'flowR' : 'flow' })

  const centers = []
  targets.forEach((it, i) => {
    const c = Math.floor(i / rows)
    const r = i % rows
    const x = tx0 + c * (pw + 14)
    const y = ys[r]
    const id = it.id
    edges.push({ index: edges.length, from: reverse ? id : src.id, to: reverse ? src.id : id })
    if (c === 0) centers.push(y + 17)
    const tpx = shrink(it.title, pw - 18, 14.5)
    shapes.push({ kind: 'rect', x: r1(x), y, w: r1(pw), h: 34, rx: 17, cls: it.highlight ? 'pillHi' : 'pill', nodeId: id })
    shapes.push({ kind: 'text', x: r1(x + pw / 2), y: r1(y + 22), text: it.title, cls: 'tx', anchor: 'middle', fontSize: tpx !== 14.5 ? tpx : undefined, nodeId: id })
    nodes.push({ ...it, index: i + 1, x: r1(x), y, w: r1(pw), h: 34, connectedNodeIds: [], connectedEdgeIndices: [] })
  })

  if (cols === 2) {
    shapes.push({ kind: 'path', d: `M${trunk} ${mid} H${tx0 - 12}`, cls: 'wire' })
  } else if (centers.length > 1) {
    shapes.push({ kind: 'path', d: `M${tx0} ${centers[0]} H${trunk} V${centers[centers.length - 1]} H${tx0}`, cls: 'wire' })
    for (let i = 1; i < centers.length - 1; i++) shapes.push({ kind: 'path', d: `M${tx0} ${centers[i]} H${trunk}`, cls: 'wire' })
    shapes.push({ kind: 'path', d: `M${trunk} ${Math.min(mid, centers[0])} V${Math.max(mid, centers[centers.length - 1])}`, cls: 'wire' })
  } else {
    shapes.push({ kind: 'path', d: `M${trunk} ${mid} H${tx0}`, cls: 'wire' })
  }

  finalizeConnections(nodes, edges)
  return { type: 'fan', width: W, height: Math.round(Math.max(H0, sy + sh + PAD)), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
