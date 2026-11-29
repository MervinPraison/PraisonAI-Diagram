import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Quadrant Chart layout: 2x2 analysis matrix with labeled axes and interactive plotted points. */
export function compileQuadrant(spec) {
  const points = Array.isArray(spec.points) ? spec.points : []
  const W = clampWidth(spec.width, 660)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 28 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const boxX = PAD + 42
  const boxY = top + titleOff + 14
  const boxW = W - 2 * PAD - 56
  const boxH = 320
  const halfW = boxW / 2
  const halfH = boxH / 2

  // 4 quadrants: Q2 (top-left), Q1 (top-right), Q3 (bottom-left), Q4 (bottom-right)
  const qRects = [
    { x: boxX + halfW, y: boxY, cls: 's2f', label: spec.q1 || 'Quadrant 1' },
    { x: boxX, y: boxY, cls: 's1f', label: spec.q2 || 'Quadrant 2' },
    { x: boxX, y: boxY + halfH, cls: 'soft', label: spec.q3 || 'Quadrant 3' },
    { x: boxX + halfW, y: boxY + halfH, cls: 's0f', label: spec.q4 || 'Quadrant 4' },
  ]
  qRects.forEach((q) => {
    shapes.push({ kind: 'rect', x: r1(q.x), y: r1(q.y), w: r1(halfW), h: r1(halfH), rx: 4, cls: q.cls })
    const qpx = shrink(q.label, halfW - 20, 12.5)
    shapes.push({ kind: 'text', x: r1(q.x + halfW / 2), y: r1(q.y + 20), text: q.label, cls: 'eb', anchor: 'middle', fontSize: qpx })
  })

  // Center crosshairs
  shapes.push({ kind: 'line', x1: r1(boxX + halfW), y1: r1(boxY), x2: r1(boxX + halfW), y2: r1(boxY + boxH), cls: 'axis' })
  shapes.push({ kind: 'line', x1: r1(boxX), y1: r1(boxY + halfH), x2: r1(boxX + boxW), y2: r1(boxY + halfH), cls: 'axis' })

  // Axis captions
  if (spec.xLow) shapes.push({ kind: 'text', x: r1(boxX + 4), y: r1(boxY + boxH + 22), text: String(spec.xLow), cls: 'sm', fontSize: 12.5 })
  if (spec.xHigh) shapes.push({ kind: 'text', x: r1(boxX + boxW - 4), y: r1(boxY + boxH + 22), text: String(spec.xHigh), cls: 'sm', anchor: 'end', fontSize: 12.5 })
  if (spec.yHigh) shapes.push({ kind: 'text', x: r1(boxX - 8), y: r1(boxY + 14), text: String(spec.yHigh), cls: 'sm', anchor: 'end', fontSize: 11.5 })
  if (spec.yLow) shapes.push({ kind: 'text', x: r1(boxX - 8), y: r1(boxY + boxH - 4), text: String(spec.yLow), cls: 'sm', anchor: 'end', fontSize: 11.5 })

  const nodes = points.map((pt, i) => {
    const id = String(pt.id || `pt-${i + 1}`)
    const xv = Math.max(0.02, Math.min(0.98, Number(pt.x) || 0.5))
    const yv = Math.max(0.02, Math.min(0.98, Number(pt.y) || 0.5))
    const px = boxX + xv * boxW
    const py = boxY + (1 - yv) * boxH
    const title = String(pt.title || `Point ${i + 1}`)
    const anchor = xv > 0.82 ? 'end' : xv < 0.18 ? 'start' : 'middle'
    const lx = anchor === 'end' ? px - 10 : anchor === 'start' ? px + 10 : px
    const ly = anchor === 'middle' ? py - 11 : py + 4

    shapes.push({ kind: 'circle', cx: r1(px), cy: r1(py), r: 6.5, cls: `s${i % 6}b`, nodeId: id })
    shapes.push({ kind: 'text', x: r1(lx), y: r1(ly), text: title, cls: 'tx', anchor, fontSize: 13, nodeId: id })

    return {
      id,
      index: i,
      title,
      note: `x=${xv.toFixed(2)}, y=${yv.toFixed(2)}`,
      x: r1(px - 10),
      y: r1(py - 10),
      w: 20,
      h: 20,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    }
  })

  finalizeConnections(nodes, [])
  return { type: 'quadrant', width: W, height: Math.round(boxY + boxH + 42), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
