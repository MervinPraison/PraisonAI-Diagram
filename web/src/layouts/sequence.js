import { PAD, addEyebrow, boxCls, clampWidth, emitNodeBadge, finalizeConnections, fitLines, makeArrowPoints, normItem, r1, resolveEdgeStyle, shrink, tw } from '../geometry.js'

/** Sequence layout: 2-10 actors with lifelines, shaded control frames, animated message arrows, self-calls, and participant notes. */
export function compileSequence(spec) {
  const rawActors = Array.isArray(spec.actors) ? spec.actors : []
  if (rawActors.length < 2 || rawActors.length > 10) throw new Error("sequence: 'actors' needs 2-10 items")
  const n = rawActors.length
  const defaultW = n === 2 ? 580 : n === 3 ? 700 : n === 4 ? 780 : n <= 6 ? 880 : Math.min(1160, n * 140)
  const W = clampWidth(spec.width, defaultW)
  const actors = rawActors.map((a, i) => {
    const it = normItem(a, `actor-${i + 1}`)
    if (typeof a === 'string') it.id = a
    else if (a && typeof a === 'object' && !a.id) it.id = it.title
    return it
  })
  const byId = new Map(actors.map((a, i) => [a.id, i]))
  const rawMsgs = Array.isArray(spec.messages) ? spec.messages : []
  if (rawMsgs.length < 1) throw new Error("sequence: 'messages' needs at least 1 message")
  const msgs = rawMsgs.filter((m) => {
    if (!m || typeof m !== 'object') return false
    if (m.kind === 'note') {
      const list = Array.isArray(m.actors) && m.actors.length ? m.actors.map(String) : [String(m.from || '')]
      return list.length >= 1 && list.every((id) => byId.has(id))
    }
    return byId.has(String(m.from)) && byId.has(String(m.to))
  })
  if (msgs.length < 1) throw new Error("sequence: 'messages' needs at least 1 valid message or note")

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const bw = Math.min(184, (W - 2 * PAD - (n - 1) * 18) / n)
  const span = (W - 2 * PAD - bw) / Math.max(n - 1, 1)
  const xs = actors.map((_, i) => PAD + bw / 2 + i * span)
  const bh = actors.some((a) => a.note) ? 58 : 44
  const msgTop = top + bh + 38

  // Pre-compute row layout so multi-line notes never overlap adjacent rows.
  const rowMetrics = []
  let cursorY = msgTop
  for (const m of msgs) {
    if (m.kind === 'note') {
      const label = String(m.label ?? '')
      const actorList = Array.isArray(m.actors) && m.actors.length ? m.actors.map(String) : [String(m.from)]
      const position = m.position === 'left' || m.position === 'right' ? m.position : 'over'
      const maxNoteW = actorList.length === 2
        ? Math.min(W - 2 * PAD, Math.max(170, Math.abs(xs[byId.get(actorList[1])] - xs[byId.get(actorList[0])]) + 96))
        : Math.min(300, Math.max(160, W - 2 * PAD))
      const fitted = fitLines(label, maxNoteW - 24, 13.5)
      const textW = Math.max(...fitted.lines.map((ln) => tw(ln, fitted.px)), 64)
      const noteW = Math.min(maxNoteW, Math.max(128, Math.round(textW + 26)))
      const noteH = Math.max(34, 16 + fitted.lines.length * 18)
      const y = cursorY
      cursorY += noteH + 24
      rowMetrics.push({ kind: 'note', y, noteW, noteH, fitted, actorList, position })
    } else {
      const y = cursorY
      cursorY += 52
      rowMetrics.push({ kind: 'message', y })
    }
  }
  const bottom = cursorY + 8

  // Optional shaded control frames (`alt`/`opt`/`loop`/`par`/`rect`/`critical`/`break`) drawn behind lifelines & messages
  const rawFrames = Array.isArray(spec.frames) ? spec.frames : []
  for (const fr of rawFrames) {
    if (!fr || typeof fr !== 'object') continue
    const sIdx = Math.max(0, Math.min(msgs.length - 1, Number(fr.start ?? 0)))
    const eIdx = Math.max(sIdx, Math.min(msgs.length - 1, Number(fr.end ?? sIdx)))
    const sRow = rowMetrics[sIdx]
    const eRow = rowMetrics[eIdx]
    if (!sRow || !eRow) continue
    const fy1 = sRow.y - 26
    const fy2 = eRow.kind === 'note' ? eRow.y + eRow.noteH + 10 : eRow.y + 22
    const fx1 = PAD - 8
    const fw = W - 2 * PAD + 16
    shapes.push({ kind: 'rect', x: r1(fx1), y: r1(fy1), w: r1(fw), h: r1(Math.max(44, fy2 - fy1)), rx: 8, cls: 'frameBox' })
    const tabText = `${String(fr.kind || 'BLOCK').toUpperCase()}${fr.label ? `: ${fr.label}` : ''}`
    const tabW = Math.min(fw - 16, Math.max(58, Math.round(tw(tabText, 11.5, true) + 16)))
    shapes.push({ kind: 'rect', x: r1(fx1), y: r1(fy1), w: tabW, h: 20, rx: 6, cls: 'frameTab' })
    shapes.push({ kind: 'text', x: r1(fx1 + 8), y: r1(fy1 + 14), text: tabText, cls: 'ebA', fontSize: 11 })
    if (Array.isArray(fr.dividers)) {
      for (const div of fr.dividers) {
        const dRow = rowMetrics[Math.max(0, Math.min(msgs.length - 1, Number(div.at ?? 0)))]
        if (!dRow) continue
        const dy = dRow.y - 20
        shapes.push({ kind: 'line', x1: r1(fx1), y1: r1(dy), x2: r1(fx1 + fw), y2: r1(dy), cls: 'grid' })
        if (div.label) {
          shapes.push({ kind: 'text', x: r1(fx1 + 10), y: r1(dy + 13), text: `[${div.label}]`, cls: 'sm', fontSize: 11.5 })
        }
      }
    }
  }

  actors.forEach((a, i) => {
    shapes.push({ kind: 'line', x1: r1(xs[i]), y1: top + bh, x2: r1(xs[i]), y2: bottom, cls: 'life', nodeId: a.id })
  })

  const nodes = actors.map((a, i) => {
    const x = xs[i] - bw / 2
    shapes.push({ kind: 'rect', x: r1(x), y: top, w: r1(bw), h: bh, rx: 10, cls: boxCls(a), nodeId: a.id })
    const tpx = shrink(a.title, bw - 16, 16)
    shapes.push({ kind: 'text', x: r1(xs[i]), y: top + (a.note ? 25 : 27.5), text: a.title, cls: 'h2', anchor: 'middle', fontSize: tpx !== 16 ? tpx : undefined, nodeId: a.id })
    if (a.note) {
      const npx = shrink(a.note, bw - 16, 13)
      shapes.push({ kind: 'text', x: r1(xs[i]), y: top + 45, text: a.note, cls: 'sm', anchor: 'middle', fontSize: npx !== 13.5 ? npx : undefined, nodeId: a.id })
    }
    emitNodeBadge(shapes, a, { x, y: top, w: bw, h: bh })
    return { ...a, index: i, x: r1(x), y: top, w: r1(bw), h: bh, connectedNodeIds: [], connectedEdgeIndices: [] }
  })

  const edges = []
  let msgNumber = 0
  msgs.forEach((m, idx) => {
    const rm = rowMetrics[idx]
    if (rm.kind === 'note') {
      const label = m.label != null ? String(m.label) : ''
      const from = rm.actorList[0]
      const to = rm.actorList[rm.actorList.length - 1]
      const ax1 = xs[byId.get(from)]
      const ax2 = xs[byId.get(to)]
      let nx
      if (rm.actorList.length === 2) {
        nx = (ax1 + ax2) / 2 - rm.noteW / 2
      } else if (rm.position === 'left') {
        nx = ax1 - rm.noteW - 12
      } else if (rm.position === 'right') {
        nx = ax1 + 12
      } else {
        nx = ax1 - rm.noteW / 2
      }
      nx = Math.max(PAD, Math.min(W - PAD - rm.noteW, nx))
      const ny = rm.y - 12

      edges.push({
        index: idx,
        kind: 'note',
        position: rm.position,
        actors: rm.actorList,
        from,
        to,
        label,
        fallback: false,
        highlight: false,
        description: `Note ${rm.position === 'over' ? 'over' : `${rm.position} of`} ${rm.actorList.join(', ')}: ${label}`,
      })
      shapes.push({ kind: 'rect', x: r1(nx), y: r1(ny), w: r1(rm.noteW), h: r1(rm.noteH), rx: 8, cls: 'noteBox', edgeIndex: idx, fromId: from, toId: to })
      const baseTextY = ny + (rm.noteH - (rm.fitted.lines.length - 1) * 18) / 2 + 4.5
      rm.fitted.lines.forEach((ln, li) => {
        shapes.push({
          kind: 'text',
          x: r1(nx + rm.noteW / 2),
          y: r1(baseTextY + li * 18),
          text: ln,
          cls: 'noteTx',
          anchor: 'middle',
          fontSize: rm.fitted.px !== 13.5 ? rm.fitted.px : undefined,
          edgeIndex: idx,
          fromId: from,
          toId: to,
        })
      })
      return
    }

    msgNumber++
    const from = String(m.from)
    const to = String(m.to)
    const label = m.label != null ? String(m.label) : ''
    const fi = byId.get(from)
    const ti = byId.get(to)
    const x1 = xs[fi]
    const x2 = xs[ti]
    const y = rm.y
    const st = resolveEdgeStyle({ ...m, animate: m.animate ?? spec.animate }, spec.arrow ?? 'forward')
    const arrCls = st.arrCls
    edges.push({
      index: idx,
      from,
      to,
      label,
      fallback: st.isBack,
      bidirectional: st.arrow === 'both',
      reverse: st.arrow === 'reverse',
      undirected: st.arrow === 'none',
      highlight: Boolean(m.highlight),
      description: m.description != null ? String(m.description) : undefined,
      code: m.code != null ? String(m.code) : undefined,
    })

    if (fi === ti) {
      const loopW = 40
      const leftSide = x1 + loopW + 80 > W - PAD
      const sign = leftSide ? -1 : 1
      const d = `M${r1(x1)} ${y - 8} H${r1(x1 + sign * loopW)} V${y + 12} H${r1(x1 + sign * 6)}`
      shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: idx, fromId: from, toId: to })
      if (st.pathCls !== 'wire') {
        shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex: idx, fromId: from, toId: to })
      }
      if (st.hasEndArrow) {
        shapes.push({ kind: 'polygon', points: `${r1(x1)},${y + 12} ${r1(x1 + sign * 7)},${y + 8} ${r1(x1 + sign * 7)},${y + 16}`, cls: arrCls, arrow: 'end', edgeIndex: idx, fromId: from, toId: to })
      }
      if (st.hasStartArrow) {
        shapes.push({ kind: 'polygon', points: `${r1(x1)},${y - 8} ${r1(x1 + sign * 7)},${y - 12} ${r1(x1 + sign * 7)},${y - 4}`, cls: arrCls, arrow: 'start', edgeIndex: idx, fromId: from, toId: to })
      }
      if (label) {
        const textLbl = spec.numbered ? `${String(msgNumber).padStart(2, '0')} ${label}` : label
        const avail = leftSide ? x1 - loopW - 8 - PAD : W - PAD - (x1 + loopW + 8)
        const lpx = shrink(textLbl, Math.max(avail, 48), 13.5, true)
        shapes.push({ kind: 'text', x: r1(x1 + sign * (loopW + 8)), y: y + 5, text: textLbl, cls: 'mono', anchor: leftSide ? 'end' : 'start', fontSize: lpx !== 13.5 ? lpx : undefined, edgeIndex: idx, fromId: from, toId: to })
      }
    } else {
      const right = x2 > x1
      const startInset = st.hasStartArrow ? 8 : 2
      const endInset = st.hasEndArrow ? 8 : 2
      const sx = x1 + (right ? startInset : -startInset)
      const ex = x2 + (right ? -endInset : endInset)
      const d = `M${r1(sx)} ${y} H${r1(ex)}`
      shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: idx, fromId: from, toId: to })
      if (st.pathCls !== 'wire') {
        shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex: idx, fromId: from, toId: to })
      }
      if (st.hasEndArrow) {
        const tipX = x2 + (right ? -2 : 2)
        shapes.push({ kind: 'polygon', points: makeArrowPoints(tipX, y, right ? 1 : -1, 0, 8, 4.5), cls: arrCls, arrow: 'end', edgeIndex: idx, fromId: from, toId: to })
      }
      if (st.hasStartArrow) {
        const tipX = x1 + (right ? 2 : -2)
        shapes.push({ kind: 'polygon', points: makeArrowPoints(tipX, y, right ? -1 : 1, 0, 8, 4.5), cls: arrCls, arrow: 'start', edgeIndex: idx, fromId: from, toId: to })
      }
      if (label) {
        const textLbl = spec.numbered ? `${String(msgNumber).padStart(2, '0')} ${label}` : label
        const lpx = shrink(textLbl, Math.abs(x2 - x1) - 16, 13.5, true)
        shapes.push({ kind: 'text', x: r1((x1 + x2) / 2), y: y - 10, text: textLbl, cls: 'mono', anchor: 'middle', fontSize: lpx !== 13.5 ? lpx : undefined, edgeIndex: idx, fromId: from, toId: to })
      }
    }
  })

  finalizeConnections(nodes, edges)
  return { type: 'sequence', width: W, height: Math.round(bottom + PAD), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'edges', theme: spec.theme }
}
