import { PAD, clampWidth, finalizeConnections, makeArrowPoints, normItem, r1, resolveEdgeStyle, shrink, tw } from '../geometry.js'

/** Map layout: three columns (inputs -> central product -> outputs) + optional dashed footer. */
export function compileMap(spec) {
  const W = Math.max(720, clampWidth(spec.width, 820))
  const center = spec.center && typeof spec.center === 'object' && !Array.isArray(spec.center) ? spec.center : null
  if (!center?.title) throw new Error("map: 'center.title' is required")

  const lw = 166
  const rw = 180
  const cw = W - 2 * PAD - lw - rw - 96
  const lx = PAD
  const cxx = PAD + lw + 48
  const rx = W - PAD - rw
  const top = PAD + 2
  const shapes = []
  const nodes = []
  const edges = []

  if (spec.left_eyebrow) shapes.push({ kind: 'text', x: lx, y: top, text: String(spec.left_eyebrow).toUpperCase(), cls: 'eb' })
  if (spec.center_eyebrow) shapes.push({ kind: 'text', x: cxx, y: top, text: String(spec.center_eyebrow).toUpperCase(), cls: 'eb' })
  if (spec.right_eyebrow) shapes.push({ kind: 'text', x: rx - 10, y: top, text: String(spec.right_eyebrow).toUpperCase(), cls: 'eb' })

  const renderCol = (x, w, groups, side) => {
    let y = top + 14
    const ys = []
    const ids = []
    for (const grp of groups ?? []) {
      if (grp.eyebrow) {
        shapes.push({ kind: 'text', x, y: y + 12, text: String(grp.eyebrow).toUpperCase(), cls: grp.accent ? 'ebA' : 'eb' })
        y += 22
      }
      for (const rawIt of grp.items ?? []) {
        const it = normItem(rawIt, `${side}-${nodes.length + 1}`)
        const id = it.id
        const tpx = shrink(it.title, w - 16, 14.5)
        shapes.push({ kind: 'rect', x, y, w, h: 32, rx: 16, cls: grp.accent || it.highlight ? 'pillHi' : 'pill', nodeId: id })
        shapes.push({ kind: 'text', x: r1(x + w / 2), y: r1(y + 21), text: it.title, cls: 'tx', anchor: 'middle', fontSize: tpx !== 14.5 ? tpx : undefined, nodeId: id })
        nodes.push({ ...it, highlight: Boolean(grp.accent || it.highlight), index: nodes.length, x, y, w, h: 32, connectedNodeIds: [], connectedEdgeIndices: [] })
        ids.push(id)
        ys.push(y + 16)
        y += 40
      }
      y += 8
    }
    return { ys, bottom: y, ids }
  }

  const leftCol = renderCol(lx, lw, spec.left, 'left')
  const rightCol = renderCol(rx, rw, spec.right, 'right')

  const centerId = 'center'
  const cy = top + 16
  let y = cy + 54
  const inner = []
  const tpx = shrink(String(center.title), cw - 44, 22)
  inner.push({ kind: 'text', x: cxx + 22, y: cy + 34, text: String(center.title), cls: 'h1', fontSize: tpx !== 22 ? tpx : undefined, nodeId: centerId })
  if (center.badge) {
    const bx = cxx + 22 + tw(String(center.title), tpx) + 14
    const bw = 14 + String(center.badge).length * 6.4
    inner.push({ kind: 'rect', x: r1(bx), y: cy + 19, w: r1(bw), h: 20, rx: 10, cls: 'okb', nodeId: centerId })
    inner.push({ kind: 'circle', cx: r1(bx + 10), cy: cy + 29, r: 2.6, cls: 'okt', nodeId: centerId })
    inner.push({ kind: 'text', x: r1(bx + 17), y: cy + 33, text: String(center.badge), cls: 'okt', nodeId: centerId })
  }
  for (const p of center.panels ?? []) {
    const bl = p.bullets ?? []
    const ph = 38 + 22 * bl.length
    inner.push({ kind: 'rect', x: cxx + 20, y, w: cw - 40, h: ph, rx: 10, cls: 'soft', nodeId: centerId })
    inner.push({ kind: 'text', x: cxx + 36, y: y + 26, text: String(p.title ?? ''), cls: 'h2', nodeId: centerId })
    if (p.note) inner.push({ kind: 'text', x: r1(cxx + 36 + tw(String(p.title ?? ''), 15) + 10), y: y + 26, text: String(p.note), cls: 'sm', nodeId: centerId })
    bl.forEach((b, bi) => {
      const yy = y + 50 + bi * 22
      inner.push({ kind: 'circle', cx: cxx + 42, cy: yy - 4, r: 2.6, cls: 'dot', nodeId: centerId })
      inner.push({ kind: 'text', x: cxx + 52, y: yy, text: String(b), cls: 'tx', nodeId: centerId })
    })
    y += ph + 12
  }
  const chips = center.chips ?? []
  if (chips.length > 0) {
    const per = Math.min(3, chips.length)
    const chw = (cw - 40 - (per - 1) * 8) / per
    chips.forEach((rawCh, i) => {
      const ch = normItem(rawCh, `chip-${i + 1}`)
      const rr = Math.floor(i / per)
      const kk = i % per
      const x = cxx + 20 + kk * (chw + 8)
      const yy = y + rr * 58
      inner.push({ kind: 'rect', x: r1(x), y: yy, w: r1(chw), h: 50, rx: 9, cls: 'soft', nodeId: ch.id })
      inner.push({ kind: 'text', x: r1(x + 12), y: yy + 22, text: ch.title, cls: 'h2', nodeId: ch.id })
      if (ch.note) inner.push({ kind: 'text', x: r1(x + 12), y: yy + 40, text: ch.note, cls: 'sm', nodeId: ch.id })
      nodes.push({ ...ch, index: nodes.length, x: r1(x), y: yy, w: r1(chw), h: 50, connectedNodeIds: [centerId], connectedEdgeIndices: [] })
    })
    y += Math.ceil(chips.length / per) * 58
  }

  const cb = Math.max(y + 8, leftCol.ys.length ? leftCol.ys[leftCol.ys.length - 1] + 20 : 0)
  shapes.push({ kind: 'rect', x: cxx, y: cy, w: cw, h: cb - cy, rx: 14, cls: 'card', nodeId: centerId })
  shapes.push(...inner)
  nodes.unshift({
    id: centerId,
    index: 0,
    title: String(center.title),
    note: center.badge,
    description: center.description,
    highlight: true,
    x: cxx,
    y: cy,
    w: cw,
    h: cb - cy,
    connectedNodeIds: [],
    connectedEdgeIndices: [],
  })
  nodes.forEach((n, i) => { n.index = i })

  const mid = Math.round((cy + cb) / 2)
  if (leftCol.ys.length) {
    const lSt = resolveEdgeStyle({ arrow: spec.left_direction ?? spec.left_arrow ?? 'forward', animate: spec.animate }, 'forward')
    shapes.push({ kind: 'path', d: `M${lx + lw} ${leftCol.ys[0]} H${lx + lw + 16} V${leftCol.ys[leftCol.ys.length - 1]} H${lx + lw}`, cls: 'wire' })
    for (let i = 1; i < leftCol.ys.length - 1; i++) shapes.push({ kind: 'path', d: `M${lx + lw} ${leftCol.ys[i]} H${lx + lw + 16}`, cls: 'wire' })
    const lsx = lx + lw + 16 + (lSt.hasStartArrow ? 7 : 0)
    const lex = cxx - (lSt.hasEndArrow ? 7 : 0)
    const ld = `M${r1(lsx)} ${mid} H${r1(lex)}`
    shapes.push({ kind: 'path', d: ld, cls: 'wire' })
    if (lSt.pathCls !== 'wire') shapes.push({ kind: 'path', d: ld, cls: lSt.pathCls, bidirectional: lSt.bidirectional })
    if (lSt.hasEndArrow) shapes.push({ kind: 'polygon', points: makeArrowPoints(cxx - 1, mid, 1, 0, 8, 4.2), cls: lSt.arrCls, arrow: 'end' })
    if (lSt.hasStartArrow) shapes.push({ kind: 'polygon', points: makeArrowPoints(lx + lw + 17, mid, -1, 0, 8, 4.2), cls: lSt.arrCls, arrow: 'start' })
    leftCol.ids.forEach((id) => edges.push({ index: edges.length, from: id, to: centerId }))
  }
  if (rightCol.ys.length) {
    const rSt = resolveEdgeStyle({ arrow: spec.right_direction ?? spec.right_arrow ?? 'forward', animate: spec.animate }, 'forward')
    shapes.push({ kind: 'path', d: `M${rx} ${rightCol.ys[0]} H${rx - 14} V${rightCol.ys[rightCol.ys.length - 1]} H${rx}`, cls: 'wire' })
    for (let i = 1; i < rightCol.ys.length - 1; i++) shapes.push({ kind: 'path', d: `M${rx} ${rightCol.ys[i]} H${rx - 14}`, cls: 'wire' })
    const rsx = cxx + cw + (rSt.hasStartArrow ? 7 : 0)
    const rex = rx - 14 - (rSt.hasEndArrow ? 7 : 0)
    const rd = `M${r1(rsx)} ${mid} H${r1(rex)}`
    shapes.push({ kind: 'path', d: rd, cls: 'wire' })
    if (rSt.pathCls !== 'wire') shapes.push({ kind: 'path', d: rd, cls: rSt.pathCls, bidirectional: rSt.bidirectional })
    if (rSt.hasEndArrow) shapes.push({ kind: 'polygon', points: makeArrowPoints(rx - 15, mid, 1, 0, 8, 4.2), cls: rSt.arrCls, arrow: 'end' })
    if (rSt.hasStartArrow) shapes.push({ kind: 'polygon', points: makeArrowPoints(cxx + cw + 1, mid, -1, 0, 8, 4.2), cls: rSt.arrCls, arrow: 'start' })
    rightCol.ids.forEach((id) => edges.push({ index: edges.length, from: centerId, to: id }))
  }

  let H = Math.max(leftCol.bottom, rightCol.bottom, cb) + 8
  if (spec.footer) {
    const fy = H + 28
    shapes.push({ kind: 'path', d: `M${r1(cxx + cw / 2)} ${cb} V${fy}`, cls: 'flow' })
    shapes.push({ kind: 'rect', x: PAD, y: fy, w: W - 2 * PAD, h: 98, rx: 12, cls: 'dash' })
    if (spec.footer.eyebrow) shapes.push({ kind: 'text', x: PAD + 20, y: fy + 26, text: String(spec.footer.eyebrow).toUpperCase(), cls: 'ebA' })
    if (spec.footer.title) shapes.push({ kind: 'text', x: PAD + 20, y: fy + 56, text: String(spec.footer.title), cls: 'h1' })
    if (spec.footer.note) shapes.push({ kind: 'text', x: PAD + 20, y: fy + 82, text: String(spec.footer.note), cls: 'sm' })
    H = fy + 108
  }

  finalizeConnections(nodes, edges)
  return { type: 'map', width: W, height: Math.round(H), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
