import { PAD, addEyebrow, clampWidth, finalizeConnections, fitLines, makeArrowPoints, r1, resolveEdgeStyle } from '../geometry.js'

function _blockArrowPoints(tx, ty, ux, uy, len = 8, halfW = 4.2) {
  const bx = tx - ux * len
  const by = ty - uy * len
  return `${r1(tx)},${r1(ty)} ${r1(bx - uy * halfW)},${r1(by + ux * halfW)} ${r1(bx + uy * halfW)},${r1(by - ux * halfW)}`
}

/** Block Diagram layout: explicit column grid with spanning blocks, spaces, and connecting arrows. */
export function compileBlock(spec) {
  const cols = Math.max(1, Math.min(8, Number(spec.columns) || 3))
  const items = Array.isArray(spec.blocks) ? spec.blocks : []
  if (items.length < 1) throw new Error("block: 'blocks' needs at least 1 block")

  const gap = 16
  const cellH = 56
  const W = clampWidth(spec.width, Math.max(580, Math.min(920, cols * 185 + PAD * 2)))
  const cellW = (W - 2 * PAD - (cols - 1) * gap) / cols

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const startY = top + 12

  const pos = new Map()
  const nodes = []
  let row = 0
  let col = 0

  items.forEach((b, i) => {
    const span = Math.max(1, Math.min(cols, Number(b.span) || 1))
    if (col + span > cols) {
      row++
      col = 0
    }
    if (!b.space) {
      const id = String(b.id || `blk-${i + 1}`)
      const title = String(b.title || id)
      const x = PAD + col * (cellW + gap)
      const y = startY + row * (cellH + gap)
      const w = span * cellW + (span - 1) * gap
      pos.set(id, { x, y, w, h: cellH })
      shapes.push({ kind: 'rect', x: r1(x), y: r1(y), w: r1(w), h: cellH, rx: 10, cls: b.highlight ? 'boxHi' : `s${i % 6}f`, nodeId: id })
      const fit = fitLines(title, w - 18, 15)
      const baseY = y + (cellH - (fit.lines.length - 1) * 19) / 2 + 5
      fit.lines.forEach((ln, li) => {
        shapes.push({ kind: 'text', x: r1(x + w / 2), y: r1(baseY + li * 19), text: ln, cls: 'h2', anchor: 'middle', fontSize: fit.px, nodeId: id })
      })
      nodes.push({ id, index: nodes.length, title, note: span > 1 ? `Span ${span}/${cols}` : undefined, x: r1(x), y: r1(y), w: r1(w), h: cellH, connectedNodeIds: [], connectedEdgeIndices: [] })
    }
    col += span
    if (col >= cols) {
      row++
      col = 0
    }
  })

  const edges = []
  const rawEdges = Array.isArray(spec.edges) ? spec.edges : []
  rawEdges.forEach((e, idx) => {
    const a = pos.get(String(e.from))
    const b = pos.get(String(e.to))
    if (!a || !b) return
    const st = resolveEdgeStyle({ ...e, animate: e.animate ?? spec.animate }, spec.arrow ?? 'forward')
    const startInset = st.hasStartArrow ? 7 : 0
    const endInset = st.hasEndArrow ? 7 : 0
    const acx = a.x + a.w / 2
    const acy = a.y + a.h / 2
    const bcx = b.x + b.w / 2
    const bcy = b.y + b.h / 2
    let sx; let sy; let ex; let ey; let ux; let uy
    let startTip; let endTip
    if (Math.abs(bcx - acx) >= Math.abs(bcy - acy)) {
      const right = bcx >= acx
      ux = right ? 1 : -1; uy = 0
      sx = (right ? a.x + a.w : a.x) + ux * startInset
      sy = acy
      ex = (right ? b.x : b.x + b.w) - ux * endInset
      ey = bcy
      startTip = [right ? a.x + a.w + 1 : a.x - 1, sy]
      endTip = [right ? b.x - 1 : b.x + b.w + 1, ey]
    } else {
      const down = bcy >= acy
      ux = 0; uy = down ? 1 : -1
      sx = acx
      sy = (down ? a.y + a.h : a.y) + uy * startInset
      ex = bcx
      ey = (down ? b.y : b.y + b.h) - uy * endInset
      startTip = [sx, down ? a.y + a.h + 1 : a.y - 1]
      endTip = [ex, down ? b.y - 1 : b.y + b.h + 1]
    }
    const d = `M${r1(sx)} ${r1(sy)} L${r1(ex)} ${r1(ey)}`
    edges.push({ index: idx, from: String(e.from), to: String(e.to), label: e.label })
    shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: idx, fromId: e.from, toId: e.to })
    if (st.pathCls !== 'wire') {
      shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex: idx, fromId: e.from, toId: e.to })
    }
    if (st.hasEndArrow) {
      shapes.push({ kind: 'polygon', points: makeArrowPoints(endTip[0], endTip[1], ux, uy, 8, 4.2), cls: st.arrCls, arrow: 'end', edgeIndex: idx, fromId: e.from, toId: e.to })
    }
    if (st.hasStartArrow) {
      shapes.push({ kind: 'polygon', points: makeArrowPoints(startTip[0], startTip[1], -ux, -uy, 8, 4.2), cls: st.arrCls, arrow: 'start', edgeIndex: idx, fromId: e.from, toId: e.to })
    }
  })

  const totalRows = col > 0 ? row + 1 : Math.max(row, 1)
  const H = Math.round(startY + totalRows * cellH + Math.max(totalRows - 1, 0) * gap + PAD)
  finalizeConnections(nodes, edges)
  return { type: 'block', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
