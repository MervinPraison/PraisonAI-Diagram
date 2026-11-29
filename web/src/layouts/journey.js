import { PAD, addEyebrow, clampWidth, finalizeConnections, fitLines, r1, shrink } from '../geometry.js'

/** User Journey layout: section groups with satisfaction-scored (1-5) steps and actor tags. */
export function compileJourney(spec) {
  const steps = Array.isArray(spec.steps) ? spec.steps : []
  if (steps.length < 1) throw new Error("journey: 'steps' needs at least 1 step")

  const n = steps.length
  const cardW = n <= 4 ? 172 : n <= 6 ? 142 : 124
  const gap = 16
  const W = clampWidth(spec.width, Math.max(660, Math.min(1060, PAD * 2 + n * cardW + (n - 1) * gap)))

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 28 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const startX = (W - (n * cardW + (n - 1) * gap)) / 2
  const secY = top + titleOff + 10
  const laneTop = secY + 34
  const laneH = 156

  // Score horizontal guide rails (5=great top, 1=frustrated bottom)
  for (let sc = 1; sc <= 5; sc++) {
    const gy = laneTop + ((5 - sc) / 4) * (laneH - 54) + 27
    shapes.push({ kind: 'line', x1: r1(PAD), y1: r1(gy), x2: r1(W - PAD), y2: r1(gy), cls: 'grid' })
  }

  // Group contiguous sections
  const sections = []
  steps.forEach((s, i) => {
    const sec = String(s.section || 'Journey')
    const prev = sections[sections.length - 1]
    if (prev && prev.title === sec) prev.end = i
    else sections.push({ title: sec, start: i, end: i })
  })
  sections.forEach((sec, si) => {
    const sx = startX + sec.start * (cardW + gap)
    const sw = (sec.end - sec.start + 1) * cardW + (sec.end - sec.start) * gap
    shapes.push({ kind: 'rect', x: r1(sx), y: r1(secY), w: r1(sw), h: 24, rx: 6, cls: `s${si % 6}f` })
    shapes.push({ kind: 'text', x: r1(sx + sw / 2), y: r1(secY + 16), text: sec.title, cls: 'eb', anchor: 'middle', fontSize: shrink(sec.title, sw - 12, 11.5, true) })
  })

  // Journey flow line connecting step centers
  const centers = steps.map((s, i) => {
    const sc = Math.max(1, Math.min(5, Number(s.score) || 3))
    return {
      x: startX + i * (cardW + gap) + cardW / 2,
      y: laneTop + ((5 - sc) / 4) * (laneH - 54) + 27,
      sc,
    }
  })
  const edges = []
  for (let i = 0; i < centers.length - 1; i++) {
    const a = centers[i]
    const b = centers[i + 1]
    const d = `M${r1(a.x)} ${r1(a.y)} L${r1(b.x)} ${r1(b.y)}`
    edges.push({ index: i, from: `step-${i + 1}`, to: `step-${i + 2}` })
    shapes.push({ kind: 'path', d, cls: 'flow', edgeIndex: i, fromId: `step-${i + 1}`, toId: `step-${i + 2}` })
  }

  const nodes = steps.map((s, i) => {
    const id = `step-${i + 1}`
    const c = centers[i]
    const x = startX + i * (cardW + gap)
    const ch = 54
    const y = c.y - ch / 2
    const cls = c.sc >= 4 ? 's2f' : c.sc <= 2 ? 's3f' : 's0f'
    shapes.push({ kind: 'rect', x: r1(x), y: r1(y), w: r1(cardW), h: ch, rx: 10, cls, nodeId: id })
    const fit = fitLines(String(s.title || `Step ${i + 1}`), cardW - 14, 13.5)
    fit.lines.slice(0, 2).forEach((ln, li) => {
      shapes.push({ kind: 'text', x: r1(c.x), y: r1(y + 20 + li * 16), text: ln, cls: 'tx', anchor: 'middle', fontSize: fit.px, nodeId: id })
    })
    const scoreLbl = `${c.sc}/5${Array.isArray(s.actors) && s.actors.length ? ` · ${s.actors.join(', ')}` : ''}`
    shapes.push({ kind: 'text', x: r1(c.x), y: r1(laneTop + laneH + 18), text: scoreLbl, cls: 'sm', anchor: 'middle', fontSize: shrink(scoreLbl, cardW, 11.5), nodeId: id })
    return {
      id,
      index: i,
      title: String(s.title || `Step ${i + 1}`),
      note: `Score ${c.sc}/5${s.section ? ` · ${s.section}` : ''}`,
      description: Array.isArray(s.actors) && s.actors.length ? `Actors: ${s.actors.join(', ')}` : undefined,
      x: r1(x),
      y: r1(y),
      w: r1(cardW),
      h: ch,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    }
  })

  finalizeConnections(nodes, edges)
  return { type: 'journey', width: W, height: Math.round(laneTop + laneH + 38), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
