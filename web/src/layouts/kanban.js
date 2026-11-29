import { PAD, addEyebrow, clampWidth, finalizeConnections, fitLines, r1, shrink } from '../geometry.js'

/** Kanban Board layout: workflow columns with stacked task cards and metadata badges. */
export function compileKanban(spec) {
  const columns = Array.isArray(spec.columns) ? spec.columns : []
  if (columns.length < 1) throw new Error("kanban: 'columns' needs at least 1 column")

  const colCount = columns.length
  const colGap = 16
  const colW = colCount <= 3 ? 236 : colCount === 4 ? 196 : 168
  const W = clampWidth(spec.width, Math.max(620, Math.min(1040, PAD * 2 + colCount * colW + (colCount - 1) * colGap)))

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const startX = (W - (colCount * colW + (colCount - 1) * colGap)) / 2
  const boardY = top + 10

  // Measure column heights
  const cardMetrics = columns.map((col) => {
    const tasks = Array.isArray(col.tasks) ? col.tasks : []
    return tasks.map((t) => {
      const title = String(t.title || t)
      const fit = fitLines(title, colW - 28, 14)
      const meta = [t.ticket, t.assigned, t.priority].filter(Boolean).join(' · ')
      const h = Math.max(46, 20 + fit.lines.length * 18 + (meta ? 18 : 0))
      return { raw: t, title, fit, meta, h }
    })
  })
  const colHeights = cardMetrics.map((cards) => 46 + cards.reduce((a, c) => a + c.h + 10, 0) + 10)
  const maxColH = Math.max(...colHeights, 110)

  const nodes = []
  columns.forEach((col, ci) => {
    const cx = startX + ci * (colW + colGap)
    shapes.push({ kind: 'rect', x: r1(cx), y: r1(boardY), w: r1(colW), h: r1(maxColH), rx: 12, cls: 'soft' })
    shapes.push({ kind: 'rect', x: r1(cx), y: r1(boardY), w: r1(colW), h: 34, rx: 12, cls: `s${ci % 6}f` })
    const colTitle = String(col.title || `Column ${ci + 1}`)
    shapes.push({ kind: 'text', x: r1(cx + 12), y: r1(boardY + 21), text: colTitle, cls: 'h2', fontSize: shrink(colTitle, colW - 44, 14.5) })
    shapes.push({ kind: 'text', x: r1(cx + colW - 12), y: r1(boardY + 21), text: String(cardMetrics[ci].length), cls: 'mono', anchor: 'end', fontSize: 12 })

    let cy = boardY + 44
    cardMetrics[ci].forEach((cm, ti) => {
      const id = String(cm.raw.id || `k-${ci}-${ti}`)
      shapes.push({ kind: 'rect', x: r1(cx + 8), y: r1(cy), w: r1(colW - 16), h: r1(cm.h), rx: 8, cls: 'box', nodeId: id })
      cm.fit.lines.forEach((ln, li) => {
        shapes.push({ kind: 'text', x: r1(cx + 16), y: r1(cy + 20 + li * 18), text: ln, cls: 'tx', fontSize: cm.fit.px, nodeId: id })
      })
      if (cm.meta) {
        shapes.push({ kind: 'text', x: r1(cx + 16), y: r1(cy + cm.h - 10), text: cm.meta, cls: 'sm', fontSize: shrink(cm.meta, colW - 32, 11.5), nodeId: id })
      }
      nodes.push({
        id,
        index: nodes.length,
        title: cm.title,
        note: [colTitle, cm.meta].filter(Boolean).join(' · '),
        x: r1(cx + 8),
        y: r1(cy),
        w: r1(colW - 16),
        h: r1(cm.h),
        connectedNodeIds: [],
        connectedEdgeIndices: [],
      })
      cy += cm.h + 10
    })
  })

  finalizeConnections(nodes, [])
  return { type: 'kanban', width: W, height: Math.round(boardY + maxColH + PAD), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
