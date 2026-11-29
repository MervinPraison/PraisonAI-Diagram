import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink, tw } from '../geometry.js'

/** Entity-Relationship (ER) layout: database tables with PK/FK columns and cardinality-labeled relations. */
export function compileEr(spec) {
  const rawEntities = Array.isArray(spec.entities) ? spec.entities : []
  if (rawEntities.length < 1) throw new Error("er: 'entities' needs at least 1 entity")
  const entities = rawEntities.map((e, i) => ({
    id: String(e.id || e.name || `Entity${i + 1}`),
    title: String(e.title || e.name || e.id || `Entity${i + 1}`),
    fields: Array.isArray(e.fields) ? e.fields.map((f) => (typeof f === 'string' ? { name: f, type: '', key: '' } : { type: String(f.type || ''), name: String(f.name || ''), key: String(f.key || '') })) : [],
  }))
  const byId = new Map(entities.map((e) => [e.id, e]))
  const rels = (Array.isArray(spec.relations) ? spec.relations : []).filter((r) => r && byId.has(String(r.from)) && byId.has(String(r.to)))

  const cols = entities.length <= 2 ? entities.length : entities.length <= 4 ? 2 : 3
  const cardW = cols <= 2 ? 240 : 220
  const maxTagW = rels.reduce((mx, r) => {
    const tag = [r.cardinality, r.label].filter(Boolean).join(' · ')
    return tag ? Math.max(mx, tw(tag, 11.5) + 14) : mx
  }, 0)
  const colGap = maxTagW > 0 ? Math.max(108, Math.min(200, Math.round(maxTagW + 32))) : 72
  const rowGap = 64
  const defaultW = Math.max(620, cols * cardW + (cols - 1) * colGap + 2 * PAD)
  const W = Math.max(clampWidth(spec.width, defaultW), Math.ceil(cols * cardW + (cols - 1) * colGap + 2 * PAD))

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const pos = new Map()
  const rows = []
  for (let i = 0; i < entities.length; i += cols) rows.push(entities.slice(i, i + cols))

  const calcH = (e) => (e.fields.length ? 44 + e.fields.length * 20 : 38)
  let y = top + 10
  for (const row of rows) {
    const rowH = Math.max(...row.map(calcH))
    const rowW = row.length * cardW + Math.max(row.length - 1, 0) * colGap
    let x = (W - rowW) / 2
    for (const e of row) {
      pos.set(e.id, { x, y, w: cardW, h: calcH(e) })
      x += cardW + colGap
    }
    y += rowH + rowGap
  }
  const H = Math.round(y - rowGap + PAD + 8)

  const edges = []
  const tagShapes = []
  rels.forEach((r, idx) => {
    const a = pos.get(String(r.from))
    const b = pos.get(String(r.to))
    if (!a || !b) return
    const sameRow = Math.abs(a.y - b.y) < 12
    let sx; let sy; let ex; let ey; let d
    if (sameRow) {
      const right = b.x > a.x
      sx = right ? a.x + a.w : a.x
      sy = a.y + a.h / 2
      ex = right ? b.x : b.x + b.w
      ey = b.y + b.h / 2
      d = `M${r1(sx)} ${r1(sy)} L${r1(ex)} ${r1(ey)}`
    } else {
      const down = b.y > a.y
      sx = a.x + a.w / 2
      sy = down ? a.y + a.h : a.y
      ex = b.x + b.w / 2
      ey = down ? b.y : b.y + b.h
      const dy = Math.max(Math.abs(ey - sy) * 0.45, 18)
      d = `M${r1(sx)} ${r1(sy)} C ${r1(sx)} ${r1(sy + (down ? dy : -dy))}, ${r1(ex)} ${r1(ey + (down ? -dy : dy))}, ${r1(ex)} ${r1(ey)}`
    }
    shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: idx, fromId: r.from, toId: r.to })
    shapes.push({ kind: 'path', d, cls: r.dashed ? 'back' : 'flow', edgeIndex: idx, fromId: r.from, toId: r.to })

    const tag = [r.cardinality, r.label].filter(Boolean).join(' · ')
    if (tag) {
      const mx = (sx + ex) / 2
      const my = (sy + ey) / 2
      const lw = Math.min(190, Math.round(tw(tag, 11.5) + 14))
      tagShapes.push({ kind: 'rect', x: r1(mx - lw / 2), y: r1(my - 10), w: lw, h: 20, rx: 10, cls: 'edgeTag', edgeIndex: idx, fromId: r.from, toId: r.to })
      tagShapes.push({ kind: 'text', x: r1(mx), y: r1(my + 4), text: tag, cls: 'mono', anchor: 'middle', fontSize: 11.5, edgeIndex: idx, fromId: r.from, toId: r.to })
    }
    edges.push({ index: idx, from: String(r.from), to: String(r.to), label: tag || undefined })
  })

  const nodes = entities.map((e, i) => {
    const p = pos.get(e.id)
    const headerH = e.fields.length ? 34 : p.h
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), rx: 10, cls: 'box', nodeId: e.id })
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: headerH, rx: 10, cls: 's0f', nodeId: e.id })
    const tpx = shrink(e.title, p.w - 18, 15)
    shapes.push({ kind: 'text', x: r1(p.x + p.w / 2), y: r1(p.y + (e.fields.length ? 22 : p.h / 2 + 5)), text: e.title, cls: 'h2', anchor: 'middle', fontSize: tpx, nodeId: e.id })
    if (e.fields.length) {
      shapes.push({ kind: 'line', x1: r1(p.x), y1: r1(p.y + 34), x2: r1(p.x + p.w), y2: r1(p.y + 34), cls: 'divider', nodeId: e.id })
      e.fields.forEach((f, fi) => {
        const fy = p.y + 52 + fi * 20
        const leftTxt = f.type ? `${f.name} : ${f.type}` : f.name
        const px = shrink(leftTxt, p.w - (f.key ? 56 : 20), 12.5, true)
        shapes.push({ kind: 'text', x: r1(p.x + 10), y: r1(fy), text: leftTxt, cls: 'mono', fontSize: px, nodeId: e.id })
        if (f.key) {
          shapes.push({ kind: 'text', x: r1(p.x + p.w - 10), y: r1(fy), text: f.key, cls: 'ebA', anchor: 'end', fontSize: 10.5, nodeId: e.id })
        }
      })
    }
    return {
      id: e.id,
      index: i,
      title: e.title,
      note: e.fields.length ? `${e.fields.length} columns` : 'Entity',
      description: e.fields.map((f) => [f.type, f.name, f.key].filter(Boolean).join(' ')).join('\n') || undefined,
      x: r1(p.x),
      y: r1(p.y),
      w: r1(p.w),
      h: r1(p.h),
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    }
  })

  shapes.push(...tagShapes)

  finalizeConnections(nodes, edges)
  return { type: 'er', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
