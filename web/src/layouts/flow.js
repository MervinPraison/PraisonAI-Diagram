import { PAD, addEyebrow, addLines, boxCls, clampWidth, finalizeConnections, fitLines, normItem, r1 } from '../geometry.js'

/** Flow layout: ordered steps with animated connectors and an optional return arc. */
export function compileFlow(spec) {
  const rawSteps = Array.isArray(spec.steps) ? spec.steps : []
  if (rawSteps.length < 2) throw new Error("flow: 'steps' needs at least 2 items")
  const steps = rawSteps.map((s, i) => normItem(s, `step-${i + 1}`))
  const n = steps.length
  const defaultW = n <= 2 ? 560 : n === 3 ? 680 : n === 4 ? 780 : 880
  const W = clampWidth(spec.width, defaultW)

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const gap = n <= 3 ? 28 : 24
  const bw = (W - 2 * PAD - (n - 1) * gap) / n

  const TITLE_PX = 16
  const TITLE_LH = 21
  const NOTE_PX = 13.5
  const NOTE_LH = 18
  const titles = steps.map((s, i) => {
    const t = `${spec.numbered ? `${String(i + 1).padStart(2, '0')} ` : ''}${s.title}`
    return fitLines(t, bw - 18, TITLE_PX)
  })
  const notes = steps.map((s) => (s.note ? fitLines(s.note, bw - 20, NOTE_PX) : { lines: [], px: NOTE_PX }))
  const tl = Math.max(...titles.map((t) => t.lines.length), 1)
  const nl = Math.max(...notes.map((x) => x.lines.length), 0)
  const textH = TITLE_LH * tl + (nl ? 5 + NOTE_LH * nl : 0)
  const bh = Math.max(54, textH + 28)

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
    const itemTextH = TITLE_LH * titles[i].lines.length + (notes[i].lines.length ? 5 + NOTE_LH * notes[i].lines.length : 0)
    const y0 = top + (bh - itemTextH) / 2 + 15.5
    shapes.push({ kind: 'rect', x: r1(x), y: top, w: r1(bw), h: bh, rx: 10, cls: boxCls(s), nodeId: id })
    addLines(shapes, x + bw / 2, y0, titles[i].lines, 'h2', 'middle', TITLE_LH, titles[i].px, TITLE_PX, id)
    if (notes[i].lines.length) {
      addLines(shapes, x + bw / 2, y0 + TITLE_LH * titles[i].lines.length + 3, notes[i].lines, 'sm', 'middle', NOTE_LH, notes[i].px, NOTE_PX, id)
    }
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
