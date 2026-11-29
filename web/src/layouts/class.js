import { PAD, addEyebrow, clampWidth, finalizeConnections, makeArrowPoints, r1, resolveEdgeStyle, shrink, tw } from '../geometry.js'

function _classArrowPoints(tx, ty, ux, uy, len = 9, halfW = 4.6) {
  const bx = tx - ux * len
  const by = ty - uy * len
  return `${r1(tx)},${r1(ty)} ${r1(bx - uy * halfW)},${r1(by + ux * halfW)} ${r1(bx + uy * halfW)},${r1(by - ux * halfW)}`
}

/** UML Class Diagram layout: class cards with stereotype, attributes, methods, and typed relationships. */
export function compileClass(spec) {
  const rawClasses = Array.isArray(spec.classes) ? spec.classes : []
  if (rawClasses.length < 1) throw new Error("class: 'classes' needs at least 1 class")
  const classes = rawClasses.map((c, i) => ({
    id: String(c.id || c.name || `Class${i + 1}`),
    title: String(c.title || c.name || c.id || `Class${i + 1}`),
    stereotype: c.stereotype ? String(c.stereotype) : '',
    attributes: Array.isArray(c.attributes) ? c.attributes.map(String) : [],
    methods: Array.isArray(c.methods) ? c.methods.map(String) : [],
  }))
  const byId = new Map(classes.map((c) => [c.id, c]))
  const rawRels = Array.isArray(spec.relations) ? spec.relations : []
  const rels = rawRels.filter((r) => r && byId.has(String(r.from)) && byId.has(String(r.to)))

  // Rank classes top-down using directed relations (parent above child for inheritance)
  const rank = new Map(classes.map((c) => [c.id, 0]))
  for (let pass = 0; pass < classes.length; pass++) {
    for (const r of rels) {
      if (r.from === r.to) continue
      const next = (rank.get(r.from) ?? 0) + 1
      if (next > (rank.get(r.to) ?? 0) && next < classes.length) rank.set(r.to, next)
    }
  }
  const maxR = Math.max(...rank.values(), 0)
  const layers = Array.from({ length: maxR + 1 }, () => [])
  classes.forEach((c) => layers[rank.get(c.id) ?? 0].push(c))

  const maxPerRow = Math.max(...layers.map((l) => l.length), 1)
  const cardW = maxPerRow <= 2 ? 250 : maxPerRow === 3 ? 225 : 200
  const colGap = 32
  const rowGap = 54
  const defaultW = Math.max(540, Math.min(980, maxPerRow * cardW + (maxPerRow - 1) * colGap + 2 * PAD))
  const W = clampWidth(spec.width, defaultW)

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const pos = new Map()

  const calcHeight = (c) => {
    const headH = c.stereotype ? 48 : 34
    const attrH = c.attributes.length ? 10 + c.attributes.length * 18 : 0
    const methH = c.methods.length ? 10 + c.methods.length * 18 : 0
    return Math.max(46, headH + attrH + methH + 8)
  }

  let y = top + 10
  for (const layer of layers) {
    const rowH = Math.max(...layer.map(calcHeight))
    const rowW = layer.length * cardW + Math.max(layer.length - 1, 0) * colGap
    let x = (W - rowW) / 2
    for (const c of layer) {
      const h = calcHeight(c)
      pos.set(c.id, { x, y, w: cardW, h })
      x += cardW + colGap
    }
    y += rowH + rowGap
  }
  const H = Math.round(y - rowGap + PAD + 8)

  // Edges behind cards
  const edges = []
  rels.forEach((r, idx) => {
    const a = pos.get(String(r.from))
    const b = pos.get(String(r.to))
    if (!a || !b) return
    const st = resolveEdgeStyle(r, 'forward')
    const sameRow = Math.abs(a.y - b.y) < 10
    const startInset = st.hasStartArrow ? 8 : 0
    const endInset = st.hasEndArrow ? 8 : 0
    let sx; let sy; let ex; let ey; let d
    let startTip; let startDir; let endTip; let endDir
    if (sameRow) {
      const goRight = b.x > a.x
      const sign = goRight ? 1 : -1
      sx = (goRight ? a.x + a.w : a.x) + sign * startInset
      sy = a.y + a.h / 2
      ex = (goRight ? b.x : b.x + b.w) - sign * endInset
      ey = b.y + b.h / 2
      d = `M${r1(sx)} ${r1(sy)} L${r1(ex)} ${r1(ey)}`
      startTip = [goRight ? a.x + a.w + 1 : a.x - 1, sy]; startDir = [-sign, 0]
      endTip = [goRight ? b.x - 1 : b.x + b.w + 1, ey]; endDir = [sign, 0]
    } else {
      const goDown = b.y > a.y
      const sign = goDown ? 1 : -1
      sx = a.x + a.w / 2
      sy = (goDown ? a.y + a.h : a.y) + sign * startInset
      ex = b.x + b.w / 2
      ey = (goDown ? b.y : b.y + b.h) - sign * endInset
      const dy = Math.max(Math.abs(ey - sy) * 0.45, 18)
      d = `M${r1(sx)} ${r1(sy)} C ${r1(sx)} ${r1(sy + sign * dy)}, ${r1(ex)} ${r1(ey - sign * dy)}, ${r1(ex)} ${r1(ey)}`
      startTip = [sx, goDown ? a.y + a.h + 1 : a.y - 1]; startDir = [0, -sign]
      endTip = [ex, goDown ? b.y - 1 : b.y + b.h + 1]; endDir = [0, sign]
    }
    shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: idx, fromId: r.from, toId: r.to })
    if (st.pathCls !== 'wire') {
      shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex: idx, fromId: r.from, toId: r.to })
    }
    if (st.hasEndArrow) {
      shapes.push({ kind: 'polygon', points: makeArrowPoints(endTip[0], endTip[1], endDir[0], endDir[1]), cls: st.arrCls, arrow: 'end', edgeIndex: idx, fromId: r.from, toId: r.to })
    }
    if (st.hasStartArrow) {
      shapes.push({ kind: 'polygon', points: makeArrowPoints(startTip[0], startTip[1], startDir[0], startDir[1]), cls: st.arrCls, arrow: 'start', edgeIndex: idx, fromId: r.from, toId: r.to })
    }
    const lbl = [r.relation, r.label].filter(Boolean).join(' · ')
    if (lbl) {
      const mx = (sx + ex) / 2
      const my = (sy + ey) / 2
      const lw = Math.min(180, Math.round(tw(lbl, 11.5) + 14))
      shapes.push({ kind: 'rect', x: r1(mx - lw / 2), y: r1(my - 10), w: lw, h: 20, rx: 10, cls: 'edgeTag', edgeIndex: idx, fromId: r.from, toId: r.to })
      shapes.push({ kind: 'text', x: r1(mx), y: r1(my + 4), text: lbl, cls: 'sm', anchor: 'middle', fontSize: 11.5, edgeIndex: idx, fromId: r.from, toId: r.to })
    }
    edges.push({ index: idx, from: String(r.from), to: String(r.to), label: lbl || undefined })
  })

  // Render class cards
  const nodes = classes.map((c, i) => {
    const p = pos.get(c.id)
    const headH = c.stereotype ? 48 : 34
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), rx: 10, cls: 'box', nodeId: c.id })
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: headH, rx: 10, cls: 's1f', nodeId: c.id })
    if (c.stereotype) {
      shapes.push({ kind: 'text', x: r1(p.x + p.w / 2), y: r1(p.y + 15), text: `«${c.stereotype}»`, cls: 'eb', anchor: 'middle', fontSize: 10.5, nodeId: c.id })
    }
    const tpx = shrink(c.title, p.w - 18, 15.5)
    shapes.push({ kind: 'text', x: r1(p.x + p.w / 2), y: r1(p.y + (c.stereotype ? 35 : 22)), text: c.title, cls: 'h2', anchor: 'middle', fontSize: tpx, nodeId: c.id })

    let cy = p.y + headH
    if (c.attributes.length) {
      shapes.push({ kind: 'line', x1: r1(p.x), y1: r1(cy), x2: r1(p.x + p.w), y2: r1(cy), cls: 'divider', nodeId: c.id })
      cy += 16
      for (const a of c.attributes) {
        const px = shrink(a, p.w - 18, 12.5, true)
        shapes.push({ kind: 'text', x: r1(p.x + 10), y: r1(cy), text: a, cls: 'mono', fontSize: px, nodeId: c.id })
        cy += 18
      }
      cy -= 6
    }
    if (c.methods.length) {
      shapes.push({ kind: 'line', x1: r1(p.x), y1: r1(cy), x2: r1(p.x + p.w), y2: r1(cy), cls: 'divider', nodeId: c.id })
      cy += 16
      for (const m of c.methods) {
        const px = shrink(m, p.w - 18, 12.5, true)
        shapes.push({ kind: 'text', x: r1(p.x + 10), y: r1(cy), text: m, cls: 'mono', fontSize: px, nodeId: c.id })
        cy += 18
      }
    }

    return {
      id: c.id,
      index: i,
      title: c.title,
      note: `${c.attributes.length} fields · ${c.methods.length} methods`,
      description: [...c.attributes, ...c.methods].join('\n') || undefined,
      x: r1(p.x),
      y: r1(p.y),
      w: r1(p.w),
      h: r1(p.h),
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    }
  })

  finalizeConnections(nodes, edges)
  return { type: 'class', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
