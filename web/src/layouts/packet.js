import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Network Packet layout: 32-bit row grid with bit ruler and proportional field spans. */
export function compilePacket(spec) {
  const fields = Array.isArray(spec.fields) ? spec.fields : []
  if (fields.length < 1) throw new Error("packet: 'fields' needs at least 1 bit field")

  const bitsPerRow = 32
  const W = clampWidth(spec.width, 780)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 26 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const gridX = PAD
  const gridW = W - 2 * PAD
  const bitW = gridW / bitsPerRow
  const rulerY = top + titleOff + 18
  const rowH = 44

  // Bit ruler (0, 8, 16, 24, 31)
  for (const b of [0, 7, 8, 15, 16, 23, 24, 31]) {
    const bx = gridX + (b + 0.5) * bitW
    shapes.push({ kind: 'text', x: r1(bx), y: r1(rulerY), text: String(b), cls: 'mono', anchor: 'middle', fontSize: 10.5 })
  }

  const startY = rulerY + 10
  const nodes = []
  let maxRow = 0

  fields.forEach((f, idx) => {
    const id = `pkt-${idx + 1}`
    const sBit = Math.max(0, Number(f.start) || 0)
    const eBit = Math.max(sBit, Number(f.end) || sBit)
    const title = String(f.title || `Bits ${sBit}-${eBit}`)
    const cls = `s${idx % 6}f`

    // Split fields that wrap across 32-bit row boundaries
    let cur = sBit
    let firstBox = null
    while (cur <= eBit) {
      const row = Math.floor(cur / bitsPerRow)
      maxRow = Math.max(maxRow, row)
      const colStart = cur % bitsPerRow
      const rowEnd = Math.min(eBit, (row + 1) * bitsPerRow - 1)
      const span = rowEnd - cur + 1
      const rx = gridX + colStart * bitW
      const ry = startY + row * (rowH + 6)
      const rw = span * bitW
      if (!firstBox) firstBox = { x: rx, y: ry, w: rw, h: rowH }

      shapes.push({ kind: 'rect', x: r1(rx + 1), y: r1(ry), w: r1(Math.max(8, rw - 2)), h: rowH, rx: 5, cls, nodeId: id })
      if (rw >= 28) {
        const px = shrink(title, rw - 10, 13)
        shapes.push({ kind: 'text', x: r1(rx + rw / 2), y: r1(ry + 21), text: title, cls: 'tx', anchor: 'middle', fontSize: px, nodeId: id })
        if (rw >= 52) {
          shapes.push({ kind: 'text', x: r1(rx + rw / 2), y: r1(ry + 36), text: sBit === eBit ? `bit ${sBit}` : `${sBit}–${eBit}`, cls: 'sm', anchor: 'middle', fontSize: 10.5, nodeId: id })
        }
      }
      cur = rowEnd + 1
    }

    nodes.push({
      id,
      index: idx,
      title,
      note: sBit === eBit ? `Bit ${sBit} (1 bit)` : `Bits ${sBit}–${eBit} (${eBit - sBit + 1} bits)`,
      x: r1(firstBox.x),
      y: r1(firstBox.y),
      w: r1(firstBox.w),
      h: rowH,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    })
  })

  finalizeConnections(nodes, [])
  const H = Math.round(startY + (maxRow + 1) * (rowH + 6) + PAD)
  return { type: 'packet', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
