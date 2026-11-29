import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Pie / Donut layout: proportional slices with interactive legend and click-to-inspect percentages. */
export function compilePie(spec) {
  const raw = Array.isArray(spec.slices) ? spec.slices : []
  const slices = raw
    .map((s, i) => ({
      id: String(s.id || `slice-${i + 1}`),
      title: String(s.title || s.label || `Slice ${i + 1}`),
      value: Math.max(0, Number(s.value) || 0),
    }))
    .filter((s) => s.value > 0)
  if (slices.length < 1) throw new Error("pie: 'slices' needs at least 1 positive item")

  const total = slices.reduce((acc, s) => acc + s.value, 0)
  const W = clampWidth(spec.width, 680)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOffset = spec.title ? 28 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const R = 104
  const rInner = 46
  const cx = PAD + R + 24
  const cy = top + titleOffset + R + 18
  const legendX = cx + R + 44
  const legendW = W - legendX - PAD
  const rowH = 30
  const legendStartY = Math.max(top + titleOffset + 20, cy - (slices.length * rowH) / 2 + 6)

  const nodes = []
  let angle = -Math.PI / 2

  slices.forEach((s, i) => {
    const frac = s.value / total
    const pct = Math.round(frac * 1000) / 10
    const sweep = frac * Math.PI * 2
    const end = angle + sweep
    const cls = `s${i % 6}b`

    if (slices.length === 1) {
      shapes.push({ kind: 'circle', cx: r1(cx), cy: r1(cy), r: R, cls, nodeId: s.id })
      shapes.push({ kind: 'circle', cx: r1(cx), cy: r1(cy), r: rInner, cls: 'card', nodeId: s.id })
    } else {
      const x1 = cx + R * Math.cos(angle)
      const y1 = cy + R * Math.sin(angle)
      const x2 = cx + R * Math.cos(end)
      const y2 = cy + R * Math.sin(end)
      const xi1 = cx + rInner * Math.cos(end)
      const yi1 = cy + rInner * Math.sin(end)
      const xi2 = cx + rInner * Math.cos(angle)
      const yi2 = cy + rInner * Math.sin(angle)
      const large = sweep > Math.PI ? 1 : 0
      const d = `M${r1(x1)} ${r1(y1)} A${R} ${R} 0 ${large} 1 ${r1(x2)} ${r1(y2)} L${r1(xi1)} ${r1(yi1)} A${rInner} ${rInner} 0 ${large} 0 ${r1(xi2)} ${r1(yi2)} Z`
      shapes.push({ kind: 'path', d, cls, nodeId: s.id })
    }

    const mid = angle + sweep / 2
    if (frac >= 0.08) {
      const lx = cx + ((R + rInner) / 2) * Math.cos(mid)
      const ly = cy + ((R + rInner) / 2) * Math.sin(mid)
      shapes.push({ kind: 'text', x: r1(lx), y: r1(ly + 4), text: `${Math.round(pct)}%`, cls: 'mono', anchor: 'middle', fontSize: 12, nodeId: s.id })
    }

    const ly = legendStartY + i * rowH
    shapes.push({ kind: 'rect', x: r1(legendX), y: r1(ly - 10), w: 14, h: 14, rx: 4, cls, nodeId: s.id })
    const valStr = spec.showData ? `${s.value} (${pct}%)` : `${pct}%`
    const labelAvail = Math.max(80, legendW - 100)
    const tpx = shrink(s.title, labelAvail, 14)
    shapes.push({ kind: 'text', x: r1(legendX + 22), y: r1(ly + 2), text: s.title, cls: 'tx', fontSize: tpx !== 14 ? tpx : undefined, nodeId: s.id })
    shapes.push({ kind: 'text', x: r1(W - PAD), y: r1(ly + 2), text: valStr, cls: 'mono', anchor: 'end', fontSize: 13, nodeId: s.id })

    nodes.push({
      id: s.id,
      index: i,
      title: s.title,
      note: `${s.value} (${pct}%)`,
      description: `${s.title}: ${s.value} out of ${total} (${pct}%).`,
      x: r1(legendX),
      y: r1(ly - 12),
      w: r1(legendW),
      h: 22,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    })
    angle = end
  })

  // Center total label
  shapes.push({ kind: 'text', x: r1(cx), y: r1(cy - 2), text: String(Math.round(total * 100) / 100), cls: 'h2', anchor: 'middle' })
  shapes.push({ kind: 'text', x: r1(cx), y: r1(cy + 15), text: 'TOTAL', cls: 'eb', anchor: 'middle', fontSize: 10.5 })

  finalizeConnections(nodes, [])
  const H = Math.round(Math.max(cy + R + PAD + 10, legendStartY + slices.length * rowH + PAD))
  return { type: 'pie', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
