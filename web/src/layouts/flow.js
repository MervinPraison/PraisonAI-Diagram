import { PAD, addEyebrow, addLines, boxCls, clampWidth, finalizeConnections, fitLines, normItem, r1 } from '../geometry.js'

/** Flow layout: ordered steps with animated connectors and an optional return arc. */
export function compileFlow(spec) {
  const W = clampWidth(spec.width)
  const rawSteps = Array.isArray(spec.steps) ? spec.steps : []
  if (rawSteps.length < 2) throw new Error("flow: 'steps' needs at least 2 items")
  const steps = rawSteps.map((s, i) => normItem(s, `step-${i + 1}`))

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + 8
  const n = steps.length
  const gap = 28
  const bw = (W - 2 * PAD - (n - 1) * gap) / n

  const titles = steps.map((s, i) => {
    const t = `${spec.numbered ? `${String(i + 1).padStart(2, '0')} ` : ''}${s.title}`
    return fitLines(t, bw - 16, 15)
  })
  const notes = steps.map((s) => (s.note ? fitLines(s.note, bw - 20, 12) : { lines: [], px: 12 }))
  const tl = Math.max(...titles.map((t) => t.lines.length), 1)
  const nl = Math.max(...notes.map((x) => x.lines.length), 0)
  const bh = 26 + 18 * tl + 16 * nl + 8

  const nodes = []
  const edges = []

  steps.forEach((s, i) => {
    const x = PAD + i * (bw + gap)
    const id = s.id
    if (i > 0 && s.link !== false) {
      const prevId = steps[i - 1].id
      const edgeIndex = edges.length
      edges.push({ index: edgeIndex, from: prevId, to: id })
      shapes.push({
        kind: 'path',
        d: `M${r1(x - gap + 2)} ${r1(top + bh / 2)} H${r1(x - 2)}`,
        cls: 'flow',
        edgeIndex,
        fromId: prevId,
        toId: id,
      })
    }
    shapes.push({ kind: 'rect', x: r1(x), y: top, w: r1(bw), h: bh, rx: 10, cls: boxCls(s), nodeId: id })
    addLines(shapes, x + bw / 2, top + 26, titles[i].lines, 'h2', 'middle', 18, titles[i].px, 15, id)
    addLines(shapes, x + bw / 2, top + 26 + 18 * tl + 4, notes[i].lines, 'sm', 'middle', 16, notes[i].px, 12, id)
    nodes.push({
      ...s,
      index: i,
      x: r1(x),
      y: top,
      w: r1(bw),
      h: bh,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    })
  })

  let H = top + bh + PAD
  if (spec.back && typeof spec.back === 'object') {
    const a = Number(spec.back.from) - 1
    const b = Number(spec.back.to) - 1
    if (a >= 0 && a < n && b >= 0 && b < n && a !== b) {
      const xa = PAD + a * (bw + gap) + bw / 2
      const xb = PAD + b * (bw + gap) + bw / 2
      const yb = top + bh
      const fromId = steps[a].id
      const toId = steps[b].id
      const edgeIndex = edges.length
      edges.push({ index: edgeIndex, from: fromId, to: toId, label: spec.back.label, fallback: true })
      shapes.push({
        kind: 'path',
        d: `M${r1(xa)} ${yb} C ${r1(xa)} ${yb + 56}, ${r1(xb)} ${yb + 56}, ${r1(xb)} ${yb}`,
        cls: 'back',
        edgeIndex,
        fromId,
        toId,
      })
      if (spec.back.label) {
        shapes.push({
          kind: 'text',
          x: r1((xa + xb) / 2),
          y: yb + 62,
          text: String(spec.back.label).toUpperCase(),
          cls: 'bt',
          anchor: 'middle',
          edgeIndex,
          fromId,
          toId,
        })
      }
      H = yb + 76
    }
  }

  finalizeConnections(nodes, edges)
  return { type: 'flow', width: W, height: Math.round(H), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
