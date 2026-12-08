import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** XY Chart layout: axes, horizontal gridlines, bar series, and line series with interactive points. */
export function compileXyChart(spec) {
  const series = Array.isArray(spec.series) ? spec.series : []
  if (series.length < 1) throw new Error("xychart: 'series' needs at least 1 bar or line series")
  const maxLen = Math.max(...series.map((s) => (Array.isArray(s.values) ? s.values.length : 0)), 0)
  if (maxLen < 1) throw new Error('xychart: series values are empty')

  // Two spellings of each field: the Mermaid importer's (xLabels, yMin/yMax,
  // xTitle/yTitle) and the documented ones (xCategories, yRange, xLabel/yLabel).
  const cats = [spec.xLabels, spec.xCategories].find((v) => Array.isArray(v) && v.length)
  const range = Array.isArray(spec.yRange) ? spec.yRange : []
  const xTitle = spec.xTitle ?? spec.xLabel
  const yTitle = spec.yTitle ?? spec.yLabel
  const xLabels = cats
    ? cats.map(String)
    : Array.from({ length: maxLen }, (_, i) => String(i + 1))
  const n = Math.max(maxLen, xLabels.length)

  const allVals = series.flatMap((s) => (Array.isArray(s.values) ? s.values.map(Number).filter(Number.isFinite) : []))
  const num = (...vs) => vs.map((v) => (v === undefined || v === null || v === '' ? NaN : Number(v))).find(Number.isFinite)
  let yMin = num(spec.yMin, range[0]) ?? Math.min(0, ...allVals)
  let yMax = num(spec.yMax, range[1]) ?? Math.max(...allVals, 1)
  if (yMax <= yMin) yMax = yMin + 10

  const W = clampWidth(spec.width, Math.max(660, Math.min(920, n * 86 + 160)))
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  // Legend: one swatch + name per titled series, when there are two or more.
  const legend = series.map((s, si) => ({ s, si })).filter(({ s }) => s.title)
  const legendOff = legend.length >= 2 ? 24 : 0
  const titleOff = (spec.title ? 28 : 0) + legendOff
  if (spec.title) {
    shapes.push({ kind: 'text', x: r1(W / 2), y: r1(top + 16), text: String(spec.title), cls: 'h2', anchor: 'middle' })
  }

  if (legendOff) {
    const items = legend.map(({ s, si }) => ({ text: String(s.title), si, bar: s.kind === 'bar' }))
    const widths = items.map((it) => 22 + it.text.length * 7.2)
    let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + 18 * (items.length - 1)) / 2
    const ly = top + (spec.title ? 28 : 0) + 12
    items.forEach((it, k) => {
      const c = it.si % 6
      if (it.bar) shapes.push({ kind: 'rect', x: r1(x), y: r1(ly - 6), w: 12, h: 12, rx: 3, cls: `s${c}f` })
      else shapes.push({ kind: 'line', x1: r1(x), y1: r1(ly), x2: r1(x + 12), y2: r1(ly), cls: `s${c}` })
      shapes.push({ kind: 'text', x: r1(x + 18), y: r1(ly + 4), text: it.text, cls: 'sm', fontSize: 12 })
      x += widths[k] + 18
    })
  }

  const plotL = PAD + 66
  const plotR = W - PAD - 16
  const plotT = top + titleOff + 18
  const plotH = 220
  const plotB = plotT + plotH
  const plotW = plotR - plotL

  const yToPx = (v) => plotB - ((v - yMin) / (yMax - yMin)) * plotH

  // Gridlines & Y ticks
  const ticks = 4
  for (let i = 0; i <= ticks; i++) {
    const val = yMin + ((yMax - yMin) * i) / ticks
    const y = yToPx(val)
    shapes.push({ kind: 'line', x1: r1(plotL), y1: r1(y), x2: r1(plotR), y2: r1(y), cls: i === 0 ? 'axis' : 'grid' })
    const lbl = Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(Math.round(val * 10) / 10)
    shapes.push({ kind: 'text', x: r1(plotL - 10), y: r1(y + 4), text: lbl, cls: 'sm', anchor: 'end', fontSize: 12 })
  }
  shapes.push({ kind: 'line', x1: r1(plotL), y1: r1(plotT), x2: r1(plotL), y2: r1(plotB), cls: 'axis' })

  if (yTitle) {
    shapes.push({ kind: 'text', x: r1(plotL), y: r1(plotT - 6), text: String(yTitle), cls: 'eb', fontSize: 11 })
  }

  const slotW = plotW / n
  const barSeries = series.filter((s) => s.kind === 'bar')
  const barCount = Math.max(barSeries.length, 1)
  const groupW = Math.min(slotW * 0.64, 56 * barCount)
  const bw = Math.max(12, (groupW - (barCount - 1) * 4) / barCount)

  const nodes = []
  let barSeriesIdx = 0

  series.forEach((s, si) => {
    const vals = Array.isArray(s.values) ? s.values.map(Number) : []
    const colorIdx = si % 6
    if (s.kind === 'bar') {
      const bIdx = barSeriesIdx++
      vals.forEach((v, i) => {
        if (!Number.isFinite(v)) return
        const id = `bar-${si}-${i}`
        const cx = plotL + slotW * (i + 0.5)
        const gx = cx - groupW / 2 + bIdx * (bw + 4)
        const y0 = yToPx(Math.max(yMin, 0))
        const yv = yToPx(v)
        const ry = Math.min(y0, yv)
        const rh = Math.max(3, Math.abs(y0 - yv))
        shapes.push({ kind: 'rect', x: r1(gx), y: r1(ry), w: r1(bw), h: r1(rh), rx: 4, cls: `s${colorIdx}f`, nodeId: id })
        shapes.push({ kind: 'text', x: r1(gx + bw / 2), y: r1(ry - 5), text: String(v), cls: 'mono', anchor: 'middle', fontSize: 11.5, nodeId: id })
        nodes.push({
          id,
          index: nodes.length,
          title: `${xLabels[i] ?? i + 1}: ${v}`,
          note: s.title || 'Bar series',
          x: r1(gx),
          y: r1(ry),
          w: r1(bw),
          h: r1(rh),
          connectedNodeIds: [],
          connectedEdgeIndices: [],
        })
      })
    } else {
      const pts = []
      vals.forEach((v, i) => {
        if (!Number.isFinite(v)) return
        const cx = plotL + slotW * (i + 0.5)
        const cy = yToPx(v)
        pts.push({ i, v, cx, cy })
      })
      if (pts.length >= 2) {
        const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${r1(p.cx)} ${r1(p.cy)}`).join(' ')
        shapes.push({ kind: 'path', d, cls: `s${colorIdx}` })
      }
      pts.forEach((p) => {
        const id = `pt-${si}-${p.i}`
        shapes.push({ kind: 'circle', cx: r1(p.cx), cy: r1(p.cy), r: 5, cls: `s${colorIdx}b`, nodeId: id })
        nodes.push({
          id,
          index: nodes.length,
          title: `${xLabels[p.i] ?? p.i + 1}: ${p.v}`,
          note: s.title || 'Line series',
          x: r1(p.cx - 8),
          y: r1(p.cy - 8),
          w: 16,
          h: 16,
          connectedNodeIds: [],
          connectedEdgeIndices: [],
        })
      })
    }
  })

  // X-axis category labels
  xLabels.forEach((lbl, i) => {
    const cx = plotL + slotW * (i + 0.5)
    const px = shrink(lbl, Math.max(36, slotW - 8), 13)
    shapes.push({ kind: 'text', x: r1(cx), y: r1(plotB + 20), text: lbl, cls: 'sm', anchor: 'middle', fontSize: px !== 13 ? px : undefined })
  })

  if (xTitle) {
    shapes.push({ kind: 'text', x: r1(plotL + plotW / 2), y: r1(plotB + 42), text: String(xTitle), cls: 'eb', anchor: 'middle', fontSize: 11 })
  }

  finalizeConnections(nodes, [])
  const H = Math.round(plotB + (xTitle ? 58 : 38))
  return { type: 'xychart', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges: [], stepMode: 'nodes', theme: spec.theme }
}
