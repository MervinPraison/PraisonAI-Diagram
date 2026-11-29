import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Recursive slice-and-dice proportional partitioning for treemaps. */
function partitionRects(items, x, y, w, h, horizontal) {
  const total = items.reduce((acc, it) => acc + it.value, 0) || 1
  const out = []
  let cursor = horizontal ? x : y
  for (const it of items) {
    const frac = it.value / total
    if (horizontal) {
      const rw = w * frac
      out.push({ ...it, x: cursor, y, w: rw, h })
      cursor += rw
    } else {
      const rh = h * frac
      out.push({ ...it, x, y: cursor, w, h: rh })
      cursor += rh
    }
  }
  return out
}

/** Treemap layout: proportional nested rectangles with category headers and values. */
export function compileTreemap(spec) {
  let groups = Array.isArray(spec.groups) ? spec.groups : []
  if (groups.length < 1 && Array.isArray(spec.items) && spec.items.length > 0) {
    const byGrp = new Map()
    for (const it of spec.items) {
      if (!it || typeof it !== 'object') continue
      const gname = String(it.group || spec.title || 'Items')
      if (!byGrp.has(gname)) byGrp.set(gname, { title: gname, children: [] })
      byGrp.get(gname).children.push(it)
    }
    groups = [...byGrp.values()]
  }
  if (groups.length < 1) throw new Error("treemap: 'groups' needs at least 1 section or item")

  const normGroups = groups.map((g, gi) => {
    const children = (Array.isArray(g.children) ? g.children : [])
      .map((c, ci) => ({
        id: String(c.id || `tm-${gi}-${ci}`),
        title: String(c.title || `Item ${ci + 1}`),
        value: Math.max(1, Number(c.value) || 1),
      }))
    const value = children.length ? children.reduce((a, c) => a + c.value, 0) : Math.max(1, Number(g.value) || 1)
    return { id: String(g.id || `grp-${gi + 1}`), title: String(g.title || `Group ${gi + 1}`), value, children }
  })

  const W = clampWidth(spec.width, 760)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 26 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const areaX = PAD
  const areaY = top + titleOff + 10
  const areaW = W - 2 * PAD
  const areaH = 300
  const gap = 6

  const topRects = partitionRects(normGroups, areaX, areaY, areaW, areaH, true)
  const nodes = []

  topRects.forEach((gr, gi) => {
    const gx = gr.x + gap / 2
    const gy = gr.y + gap / 2
    const gw = Math.max(40, gr.w - gap)
    const gh = Math.max(40, gr.h - gap)
    const colorCls = `s${gi % 6}f`

    if (!gr.children.length) {
      shapes.push({ kind: 'rect', x: r1(gx), y: r1(gy), w: r1(gw), h: r1(gh), rx: 8, cls: colorCls, nodeId: gr.id })
      const px = shrink(gr.title, gw - 16, 15)
      shapes.push({ kind: 'text', x: r1(gx + gw / 2), y: r1(gy + gh / 2 - 4), text: gr.title, cls: 'h2', anchor: 'middle', fontSize: px, nodeId: gr.id })
      shapes.push({ kind: 'text', x: r1(gx + gw / 2), y: r1(gy + gh / 2 + 16), text: String(gr.value), cls: 'mono', anchor: 'middle', fontSize: 13, nodeId: gr.id })
      nodes.push({ id: gr.id, index: nodes.length, title: gr.title, note: `Value: ${gr.value}`, x: r1(gx), y: r1(gy), w: r1(gw), h: r1(gh), connectedNodeIds: [], connectedEdgeIndices: [] })
      return
    }

    shapes.push({ kind: 'rect', x: r1(gx), y: r1(gy), w: r1(gw), h: r1(gh), rx: 10, cls: 'soft' })
    const gpx = shrink(gr.title.toUpperCase(), gw - 16, 11.5, true)
    shapes.push({ kind: 'text', x: r1(gx + 10), y: r1(gy + 17), text: gr.title.toUpperCase(), cls: 'eb', fontSize: gpx })

    const innerY = gy + 24
    const innerH = Math.max(24, gh - 28)
    const leaves = partitionRects(gr.children, gx + 4, innerY, gw - 8, innerH, gw > innerH * 1.4)
    leaves.forEach((lf) => {
      const lx = lf.x + 2
      const ly = lf.y + 2
      const lw = Math.max(24, lf.w - 4)
      const lh = Math.max(24, lf.h - 4)
      shapes.push({ kind: 'rect', x: r1(lx), y: r1(ly), w: r1(lw), h: r1(lh), rx: 6, cls: colorCls, nodeId: lf.id })
      if (lw >= 44 && lh >= 28) {
        const px = shrink(lf.title, lw - 12, 14)
        shapes.push({ kind: 'text', x: r1(lx + lw / 2), y: r1(ly + lh / 2 - (lh >= 44 ? 4 : -4)), text: lf.title, cls: 'tx', anchor: 'middle', fontSize: px, nodeId: lf.id })
        if (lh >= 44) {
          shapes.push({ kind: 'text', x: r1(lx + lw / 2), y: r1(ly + lh / 2 + 14), text: String(lf.value), cls: 'mono', anchor: 'middle', fontSize: 12, nodeId: lf.id })
        }
      }
      nodes.push({
        id: lf.id,
        index: nodes.length,
        title: lf.title,
        note: `${gr.title} · ${lf.value}`,
        x: r1(lx),
        y: r1(ly),
        w: r1(lw),
        h: r1(lh),
        connectedNodeIds: [],
        connectedEdgeIndices: [],
      })
    })
  })

  finalizeConnections(nodes, [])
  return { type: 'treemap', width: W, height: Math.round(areaY + areaH + PAD), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
