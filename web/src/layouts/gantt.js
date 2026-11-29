import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Gantt Chart layout: section-grouped schedule rows with proportional bars and milestone diamonds. */
export function compileGantt(spec) {
  const rawTasks = Array.isArray(spec.tasks) ? spec.tasks : []
  if (rawTasks.length < 1) throw new Error("gantt: 'tasks' needs at least 1 task")

  const tasks = rawTasks.map((t, i) => ({
    id: String(t.id || `task-${i + 1}`),
    title: String(t.title || `Task ${i + 1}`),
    section: t.section ? String(t.section) : '',
    start: Number.isFinite(Number(t.start)) ? Number(t.start) : i * 2,
    duration: Math.max(0, Number.isFinite(Number(t.duration)) ? Number(t.duration) : 3),
    status: String(t.status || ''),
    milestone: Boolean(t.milestone),
    dateLabel: t.dateLabel ? String(t.dateLabel) : '',
  }))

  const minT = Math.min(...tasks.map((t) => t.start))
  const maxT = Math.max(...tasks.map((t) => t.start + Math.max(t.duration, 1)), minT + 1)
  const totalSpan = Math.max(maxT - minT, 1)

  const W = clampWidth(spec.width, 820)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const titleOff = spec.title ? 28 : 0
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  const labelW = 196
  const chartX = PAD + labelW
  const chartW = W - chartX - PAD
  const headerY = top + titleOff + 22
  const rowH = 34
  const sectionH = 26

  // Build rows with optional section headers
  const rows = []
  let curSec = null
  tasks.forEach((t, idx) => {
    if (t.section && t.section !== curSec) {
      curSec = t.section
      rows.push({ kind: 'section', title: curSec })
    }
    rows.push({ kind: 'task', task: t, idx })
  })

  let y = headerY + 12
  const rowY = []
  for (const r of rows) {
    rowY.push(y)
    y += r.kind === 'section' ? sectionH : rowH
  }
  const bottom = y + 8

  // Vertical time gridlines
  const ticks = 5
  for (let i = 0; i <= ticks; i++) {
    const gx = chartX + (chartW * i) / ticks
    shapes.push({ kind: 'line', x1: r1(gx), y1: r1(headerY), x2: r1(gx), y2: r1(bottom), cls: 'grid' })
    const dayOffset = Math.round((totalSpan * i) / ticks)
    const tickLbl = spec.startDateLabel && i === 0 ? String(spec.startDateLabel) : `Day ${dayOffset}`
    shapes.push({ kind: 'text', x: r1(gx), y: r1(headerY - 6), text: tickLbl, cls: 'sm', anchor: i === ticks ? 'end' : 'start', fontSize: 11 })
  }

  const nodes = []
  const secColors = new Map()
  let secIdx = 0

  rows.forEach((r, ri) => {
    const ry = rowY[ri]
    if (r.kind === 'section') {
      if (!secColors.has(r.title)) secColors.set(r.title, secIdx++)
      shapes.push({ kind: 'rect', x: r1(PAD), y: r1(ry), w: r1(W - 2 * PAD), h: sectionH - 4, rx: 5, cls: 'soft' })
      shapes.push({ kind: 'text', x: r1(PAD + 10), y: r1(ry + 15), text: r.title.toUpperCase(), cls: 'eb', fontSize: 11 })
      return
    }
    const t = r.task
    const cIdx = secColors.has(t.section) ? secColors.get(t.section) : r.idx
    const bx = chartX + ((t.start - minT) / totalSpan) * chartW
    const bw = Math.max(14, (t.duration / totalSpan) * chartW)
    const tpx = shrink(t.title, labelW - 14, 13.5)
    shapes.push({ kind: 'text', x: r1(PAD + 6), y: r1(ry + 20), text: t.title, cls: 'tx', fontSize: tpx, nodeId: t.id })

    if (t.milestone) {
      const mx = bx
      const my = ry + 15
      const pts = `${r1(mx)},${r1(my - 9)} ${r1(mx + 9)},${r1(my)} ${r1(mx)},${r1(my + 9)} ${r1(mx - 9)},${r1(my)}`
      shapes.push({ kind: 'polygon', points: pts, cls: 's0b', nodeId: t.id })
    } else {
      const barCls = t.status === 'crit' ? 's3f' : t.status === 'done' ? 's2f' : t.status === 'active' ? 'boxHi' : `s${cIdx % 6}f`
      shapes.push({ kind: 'rect', x: r1(bx), y: r1(ry + 5), w: r1(bw), h: 22, rx: 6, cls: barCls, nodeId: t.id })
      if (bw >= 38) {
        const durLbl = t.dateLabel || `${t.duration}d`
        shapes.push({ kind: 'text', x: r1(bx + bw / 2), y: r1(ry + 20), text: durLbl, cls: 'mono', anchor: 'middle', fontSize: 11.5, nodeId: t.id })
      }
    }

    nodes.push({
      id: t.id,
      index: nodes.length,
      title: t.title,
      note: [t.section, t.milestone ? 'Milestone' : `${t.duration}d`, t.status].filter(Boolean).join(' · '),
      x: r1(bx),
      y: r1(ry + 4),
      w: r1(t.milestone ? 18 : bw),
      h: 24,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    })
  })

  finalizeConnections(nodes, [])
  return { type: 'gantt', width: W, height: Math.round(bottom + PAD), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
