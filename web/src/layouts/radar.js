import { PAD, addEyebrow, clampWidth, finalizeConnections, r1 } from '../geometry.js'

/** Radar Chart layout: multi-axis spider web with translucent curve polygons and series legend. */
export function compileRadar(spec) {
  const axes = Array.isArray(spec.axes) ? spec.axes : []
  const curves = Array.isArray(spec.curves) ? spec.curves : []
  if (axes.length < 3) throw new Error("radar: 'axes' needs at least 3 axes")
  if (curves.length < 1) throw new Error("radar: 'curves' needs at least 1 data curve")

  const allVals = curves.flatMap((c) => (Array.isArray(c.values) ? c.values.map(Number).filter(Number.isFinite) : []))
  const maxVal = Number.isFinite(Number(spec.max)) ? Number(spec.max) : Math.max(...allVals, 100)
  const minVal = Number.isFinite(Number(spec.min)) ? Number(spec.min) : 0
  const span = Math.max(maxVal - minVal, 1)

  const W = clampWidth(spec.width, 660)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 26 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const R = 116
  const cx = PAD + R + 76
  const cy = top + titleOff + R + 34
  const k = axes.length

  const polar = (idx, radius) => {
    const ang = -Math.PI / 2 + (idx * Math.PI * 2) / k
    return [cx + radius * Math.cos(ang), cy + radius * Math.sin(ang)]
  }

  // Concentric spider rings
  const rings = 4
  for (let r = 1; r <= rings; r++) {
    const rad = (R * r) / rings
    const pts = axes.map((_, i) => polar(i, rad).map(r1).join(',')).join(' ')
    shapes.push({ kind: 'polygon', points: pts, cls: r === rings ? 'axis' : 'grid' })
  }

  // Spokes & axis labels
  axes.forEach((ax, i) => {
    const [ex, ey] = polar(i, R)
    shapes.push({ kind: 'line', x1: r1(cx), y1: r1(cy), x2: r1(ex), y2: r1(ey), cls: 'grid' })
    const [lx, ly] = polar(i, R + 20)
    const anc = lx < cx - 10 ? 'end' : lx > cx + 10 ? 'start' : 'middle'
    shapes.push({ kind: 'text', x: r1(lx), y: r1(ly + 4), text: String(ax.title || ax.id || ax), cls: 'tx', anchor: anc, fontSize: 13 })
  })

  // Curves & legend
  const legendX = cx + R + 74
  const nodes = []
  curves.forEach((c, ci) => {
    const id = String(c.id || `curve-${ci + 1}`)
    const title = String(c.title || id)
    const vals = Array.isArray(c.values) ? c.values.map(Number) : []
    const pts = axes.map((_, i) => {
      const v = Number.isFinite(vals[i]) ? vals[i] : minVal
      const ratio = Math.max(0.04, Math.min(1, (v - minVal) / span))
      return polar(i, R * ratio)
    })
    shapes.push({ kind: 'polygon', points: pts.map((p) => p.map(r1).join(',')).join(' '), cls: `s${ci % 3}v`, nodeId: id })
    pts.forEach(([px, py]) => {
      shapes.push({ kind: 'circle', cx: r1(px), cy: r1(py), r: 4, cls: `s${ci % 6}b`, nodeId: id })
    })

    const ly = top + titleOff + 48 + ci * 30
    shapes.push({ kind: 'rect', x: r1(legendX), y: r1(ly - 10), w: 14, h: 14, rx: 4, cls: `s${ci % 6}b`, nodeId: id })
    shapes.push({ kind: 'text', x: r1(legendX + 22), y: r1(ly + 2), text: title, cls: 'tx', fontSize: 14, nodeId: id })

    nodes.push({
      id,
      index: ci,
      title,
      note: axes.map((a, i) => `${a.title || a}: ${vals[i] ?? 0}`).join(' · '),
      x: r1(legendX),
      y: r1(ly - 12),
      w: Math.max(80, W - legendX - PAD),
      h: 22,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    })
  })

  finalizeConnections(nodes, [])
  return { type: 'radar', width: W, height: Math.round(cy + R + 44), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
