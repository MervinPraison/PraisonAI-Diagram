import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Venn Diagram layout: 2 or 3 translucent overlapping set circles with intersection labels. */
export function compileVenn(spec) {
  const sets = Array.isArray(spec.sets) ? spec.sets.slice(0, 3) : []
  if (sets.length < 2) throw new Error("venn: 'sets' needs 2 or 3 sets")
  const unions = Array.isArray(spec.unions) ? spec.unions : []

  const W = clampWidth(spec.width, 620)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 26 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const R = 98
  const cx = W / 2
  const cy = top + titleOff + (sets.length === 2 ? R + 22 : R + 18)
  const centers = sets.length === 2
    ? [
        [cx - 58, cy],
        [cx + 58, cy],
      ]
    : [
        [cx - 54, cy + 44],
        [cx + 54, cy + 44],
        [cx, cy - 36],
      ]

  const byId = new Map()
  const nodes = sets.map((s, i) => {
    const id = String(s.id || `set-${i + 1}`)
    const title = String(s.title || id)
    const [x, y] = centers[i]
    byId.set(id, { x, y, title })
    shapes.push({ kind: 'circle', cx: r1(x), cy: r1(y), r: R, cls: `s${i % 3}v`, nodeId: id })
    const lx = sets.length === 2 ? (i === 0 ? x - 26 : x + 26) : i === 0 ? x - 28 : i === 1 ? x + 28 : x
    const ly = sets.length === 3 && i === 2 ? y - 24 : y + 4
    const px = shrink(title, 110, 15)
    shapes.push({ kind: 'text', x: r1(lx), y: r1(ly), text: title, cls: 'h2', anchor: 'middle', fontSize: px, nodeId: id })
    return { id, index: i, title, note: s.size != null ? `Size: ${s.size}` : undefined, x: r1(x - R), y: r1(y - R), w: R * 2, h: R * 2, connectedNodeIds: [], connectedEdgeIndices: [] }
  })

  unions.forEach((u, ui) => {
    const members = (Array.isArray(u.sets) ? u.sets : []).map((id) => byId.get(String(id))).filter(Boolean)
    if (members.length < 2) return
    const ux = members.reduce((a, m) => a + m.x, 0) / members.length
    const uy = members.reduce((a, m) => a + m.y, 0) / members.length
    const lbl = String(u.title || u.size || '')
    if (!lbl) return
    const id = `union-${ui + 1}`
    const px = shrink(lbl, 96, 13)
    shapes.push({ kind: 'text', x: r1(ux), y: r1(uy + 4), text: lbl, cls: 'mono', anchor: 'middle', fontSize: px, nodeId: id })
    nodes.push({ id, index: nodes.length, title: lbl, note: `Intersection: ${u.sets.join(' ∩ ')}`, x: r1(ux - 36), y: r1(uy - 12), w: 72, h: 24, connectedNodeIds: [], connectedEdgeIndices: [] })
  })

  finalizeConnections(nodes, [])
  const H = Math.round(sets.length === 2 ? cy + R + PAD + 8 : cy + 44 + R + PAD + 8)
  return { type: 'venn', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
