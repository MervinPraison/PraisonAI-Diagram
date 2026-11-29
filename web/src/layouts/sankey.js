import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Sankey layout: multi-column proportional-height nodes connected by weighted Bezier flow ribbons. */
export function compileSankey(spec) {
  const rawLinks = Array.isArray(spec.links) ? spec.links : []
  const links = rawLinks
    .filter((l) => l && l.from && l.to && Number(l.value) > 0)
    .map((l) => ({ from: String(l.from), to: String(l.to), value: Number(l.value) }))
  if (links.length < 1) throw new Error("sankey: 'links' needs at least 1 weighted link")

  const nodeNames = []
  const seen = new Set()
  for (const l of links) {
    if (!seen.has(l.from)) { seen.add(l.from); nodeNames.push(l.from) }
    if (!seen.has(l.to)) { seen.add(l.to); nodeNames.push(l.to) }
  }

  // Assign column depth by longest incoming path
  const depth = new Map(nodeNames.map((id) => [id, 0]))
  for (let pass = 0; pass < nodeNames.length; pass++) {
    for (const l of links) {
      const next = (depth.get(l.from) ?? 0) + 1
      if (next > (depth.get(l.to) ?? 0) && next < nodeNames.length) depth.set(l.to, next)
    }
  }
  const maxCol = Math.max(...depth.values(), 1)
  const cols = Array.from({ length: maxCol + 1 }, () => [])
  nodeNames.forEach((id) => cols[depth.get(id) ?? 0].push(id))

  const inSum = new Map(nodeNames.map((id) => [id, 0]))
  const outSum = new Map(nodeNames.map((id) => [id, 0]))
  for (const l of links) {
    outSum.set(l.from, (outSum.get(l.from) ?? 0) + l.value)
    inSum.set(l.to, (inSum.get(l.to) ?? 0) + l.value)
  }
  const nodeVal = new Map(nodeNames.map((id) => [id, Math.max(inSum.get(id) ?? 0, outSum.get(id) ?? 0, 1)]))
  const maxColTotal = Math.max(...cols.map((c) => c.reduce((acc, id) => acc + nodeVal.get(id), 0)), 1)

  const W = clampWidth(spec.width, Math.max(700, Math.min(960, (maxCol + 1) * 230)))
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const areaY = top + 16
  const areaH = 260
  const nodeW = 18
  const colGap = (W - 2 * PAD - 160 - (maxCol + 1) * nodeW) / Math.max(maxCol, 1)
  const startX = PAD + 80

  const pos = new Map()
  const outCursor = new Map()
  const inCursor = new Map()

  cols.forEach((col, ci) => {
    const gapTotal = Math.max(col.length - 1, 0) * 14
    const usableH = Math.max(80, areaH - gapTotal)
    const scale = usableH / maxColTotal
    const totalH = col.reduce((a, id) => a + Math.max(16, nodeVal.get(id) * scale), 0) + gapTotal
    let y = areaY + (areaH - totalH) / 2
    const x = startX + ci * (nodeW + colGap)
    for (const id of col) {
      const h = Math.max(16, nodeVal.get(id) * scale)
      pos.set(id, { x, y, w: nodeW, h, col: ci })
      outCursor.set(id, y)
      inCursor.set(id, y)
      y += h + 14
    }
  })

  // Draw ribbons behind nodes
  const edges = []
  links.forEach((l, idx) => {
    const a = pos.get(l.from)
    const b = pos.get(l.to)
    if (!a || !b) return
    const hA = (l.value / nodeVal.get(l.from)) * a.h
    const hB = (l.value / nodeVal.get(l.to)) * b.h
    const sy = outCursor.get(l.from)
    const ty = inCursor.get(l.to)
    outCursor.set(l.from, sy + hA)
    inCursor.set(l.to, ty + hB)

    const x1 = a.x + a.w
    const x2 = b.x
    const mx = (x1 + x2) / 2
    const ribbon = `M${r1(x1)} ${r1(sy)} C ${r1(mx)} ${r1(sy)}, ${r1(mx)} ${r1(ty)}, ${r1(x2)} ${r1(ty)} L${r1(x2)} ${r1(ty + hB)} C ${r1(mx)} ${r1(ty + hB)}, ${r1(mx)} ${r1(sy + hA)}, ${r1(x1)} ${r1(sy + hA)} Z`
    shapes.push({ kind: 'path', d: ribbon, cls: `s${idx % 3}v`, edgeIndex: idx, fromId: l.from, toId: l.to })

    const centerPath = `M${r1(x1)} ${r1(sy + hA / 2)} C ${r1(mx)} ${r1(sy + hA / 2)}, ${r1(mx)} ${r1(ty + hB / 2)}, ${r1(x2)} ${r1(ty + hB / 2)}`
    shapes.push({ kind: 'path', d: centerPath, cls: 'flow', edgeIndex: idx, fromId: l.from, toId: l.to })
    edges.push({ index: idx, from: l.from, to: l.to, label: String(l.value) })
  })

  // Draw node bars + labels
  const nodes = nodeNames.map((id, i) => {
    const p = pos.get(id)
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: p.w, h: r1(p.h), rx: 4, cls: `s${i % 6}b`, nodeId: id })
    const isRight = p.col === maxCol
    const lx = isRight ? p.x + p.w + 8 : p.col === 0 ? p.x - 8 : p.x + p.w / 2
    const anc = isRight ? 'start' : p.col === 0 ? 'end' : 'middle'
    const ly = p.col > 0 && p.col < maxCol ? p.y - 6 : p.y + p.h / 2 + 4
    const px = shrink(id, 84, 13.5)
    shapes.push({ kind: 'text', x: r1(lx), y: r1(ly), text: id, cls: 'tx', anchor: anc, fontSize: px, nodeId: id })
    return { id, index: i, title: id, note: `Flow total: ${nodeVal.get(id)}`, x: r1(p.x), y: r1(p.y), w: p.w, h: r1(p.h), connectedNodeIds: [], connectedEdgeIndices: [] }
  })

  finalizeConnections(nodes, edges)
  return { type: 'sankey', width: W, height: Math.round(areaY + areaH + PAD + 8), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'edges', theme: spec.theme }
}
