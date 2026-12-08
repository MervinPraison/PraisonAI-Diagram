import { PAD, addEyebrow, addLines, boxCls, clampWidth, emitNodeBadge, finalizeConnections, fitLines, makeArrowPoints, normItem, r1, resolveEdgeStyle, tw } from '../geometry.js'

/** Flow layout: ordered steps (LR, RL, TB, TD, BT) with directional arrowheads, animated connectors, and optional return arc. */
export function compileFlow(spec) {
  const rawSteps = Array.isArray(spec.steps) ? spec.steps : []
  if (rawSteps.length < 2) throw new Error("flow: 'steps' needs at least 2 items")
  const steps = rawSteps.map((s, i) => ({
    ...normItem(s, `step-${i + 1}`),
    ...(s && typeof s === 'object'
      ? {
          arrow: s.arrow,
          reverse: s.reverse,
          bidirectional: s.bidirectional,
          undirected: s.undirected,
          dashed: s.dashed,
          animate: s.animate,
          linkLabel: s.linkLabel != null ? String(s.linkLabel) : s.edgeLabel != null ? String(s.edgeLabel) : undefined,
        }
      : {}),
  }))
  const n = steps.length
  const dirUpper = String(spec.direction ?? 'LR').toUpperCase()
  const isVertical = dirUpper === 'TB' || dirUpper === 'TD' || dirUpper === 'BT'
  const isReversed = dirUpper === 'RL' || dirUpper === 'BT'
  const defaultArrow = spec.arrow ?? (spec.bidirectional ? 'both' : spec.reverse ? 'reverse' : spec.undirected ? 'none' : 'forward')
  const defaultAnimate = spec.animate

  const shapes = []
  const TITLE_PX = 16
  const TITLE_LH = 21
  const NOTE_PX = 13.5
  const NOTE_LH = 18

  let W
  let H
  const pos = []
  const titles = []
  const notes = []
  const nodes = []
  const edges = []

  if (!isVertical) {
    const maxLinkLblW = Math.max(0, ...steps.map((s, i) => (i > 0 && s.linkLabel ? tw(s.linkLabel, 12) + 28 : 0)))
    const gap = Math.max(n <= 3 ? 34 : 28, Math.round(maxLinkLblW))
    const defaultW = Math.max(n <= 2 ? 560 : n === 3 ? 680 : n === 4 ? 780 : 880, n * 130 + (n - 1) * gap + 2 * PAD)
    W = clampWidth(spec.width, defaultW)
    const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
    const bw = (W - 2 * PAD - (n - 1) * gap) / n

    steps.forEach((s, i) => {
      const t = `${spec.numbered ? `${String(i + 1).padStart(2, '0')} ` : ''}${s.title}`
      titles.push(fitLines(t, bw - 18, TITLE_PX))
      notes.push(s.note ? fitLines(s.note, bw - 20, NOTE_PX) : { lines: [], px: NOTE_PX })
    })
    const tl = Math.max(...titles.map((t) => t.lines.length), 1)
    const nl = Math.max(...notes.map((x) => x.lines.length), 0)
    const textH = TITLE_LH * tl + (nl ? 5 + NOTE_LH * nl : 0)
    const bh = Math.max(54, textH + 28)

    steps.forEach((_, i) => {
      const col = isReversed ? n - 1 - i : i
      pos.push({ x: PAD + col * (bw + gap), y: top, w: bw, h: bh })
    })
    H = top + bh + PAD
  } else {
    W = clampWidth(spec.width, 520)
    const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
    const bw = Math.min(340, W - 2 * PAD - (spec.back ? 90 : 20))
    const gap = 36
    const x = (W - bw) / 2 - (spec.back ? 24 : 0)

    steps.forEach((s, i) => {
      const t = `${spec.numbered ? `${String(i + 1).padStart(2, '0')} ` : ''}${s.title}`
      titles.push(fitLines(t, bw - 22, TITLE_PX))
      notes.push(s.note ? fitLines(s.note, bw - 22, NOTE_PX) : { lines: [], px: NOTE_PX })
    })
    const heights = steps.map((_, i) => {
      const th = TITLE_LH * titles[i].lines.length + (notes[i].lines.length ? 5 + NOTE_LH * notes[i].lines.length : 0)
      return Math.max(54, Math.round(th + 26))
    })
    const order = isReversed ? [...Array(n).keys()].reverse() : [...Array(n).keys()]
    const placed = new Array(n)
    let y = top
    for (const idx of order) {
      placed[idx] = { x, y, w: bw, h: heights[idx] }
      y += heights[idx] + gap
    }
    placed.forEach((p) => pos.push(p))
    H = y - gap + PAD
  }

  // Step-to-step connectors (direction-aware with matching arrowheads & animation)
  steps.forEach((s, i) => {
    if (i === 0 || s.link === false) return
    const prev = steps[i - 1]
    const a = pos[i - 1]
    const b = pos[i]
    const edgeCfg = {
      arrow: s.arrow,
      reverse: s.reverse,
      bidirectional: s.bidirectional,
      undirected: s.undirected,
      fallback: s.fallback,
      dashed: s.dashed,
      highlight: s.highlight,
      status: s.status,
      animate: s.animate ?? defaultAnimate,
    }
    const st = resolveEdgeStyle(edgeCfg, defaultArrow)
    const edgeIndex = edges.length
    edges.push({
      index: edgeIndex,
      from: prev.id,
      to: s.id,
      ...(s.linkLabel ? { label: s.linkLabel } : {}),
      ...(st.isBack ? { fallback: true } : {}),
      ...(st.status ? { status: st.status } : {}),
      ...(st.arrow === 'both' ? { bidirectional: true } : {}),
      ...(st.arrow === 'reverse' ? { reverse: true } : {}),
      ...(st.arrow === 'none' ? { undirected: true } : {}),
    })

    const startInset = st.hasStartArrow ? 7 : 0
    const endInset = st.hasEndArrow ? 7 : 0
    let d; let mx; let my
    let startTip; let startDir; let endTip; let endDir

    if (!isVertical) {
      const y = a.y + a.h / 2
      if (!isReversed) {
        const sx = a.x + a.w + startInset
        const ex = b.x - endInset
        d = `M${r1(sx)} ${r1(y)} H${r1(ex)}`
        mx = (sx + ex) / 2; my = y
        startTip = [a.x + a.w + 1, y]; startDir = [-1, 0]
        endTip = [b.x - 1, y]; endDir = [1, 0]
      } else {
        const sx = a.x - startInset
        const ex = b.x + b.w + endInset
        d = `M${r1(sx)} ${r1(y)} H${r1(ex)}`
        mx = (sx + ex) / 2; my = y
        startTip = [a.x - 1, y]; startDir = [1, 0]
        endTip = [b.x + b.w + 1, y]; endDir = [-1, 0]
      }
    } else {
      const x = a.x + a.w / 2
      if (!isReversed) {
        const sy = a.y + a.h + startInset
        const ey = b.y - endInset
        d = `M${r1(x)} ${r1(sy)} V${r1(ey)}`
        mx = x; my = (sy + ey) / 2
        startTip = [x, a.y + a.h + 1]; startDir = [0, -1]
        endTip = [x, b.y - 1]; endDir = [0, 1]
      } else {
        const sy = a.y - startInset
        const ey = b.y + b.h + endInset
        d = `M${r1(x)} ${r1(sy)} V${r1(ey)}`
        mx = x; my = (sy + ey) / 2
        startTip = [x, a.y - 1]; startDir = [0, 1]
        endTip = [x, b.y + b.h + 1]; endDir = [0, -1]
      }
    }

    shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex, fromId: prev.id, toId: s.id })
    if (st.pathCls !== 'wire') {
      shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex, fromId: prev.id, toId: s.id })
    }
    if (st.hasEndArrow) {
      shapes.push({ kind: 'polygon', points: makeArrowPoints(endTip[0], endTip[1], endDir[0], endDir[1], 8, 4.2), cls: st.arrCls, arrow: 'end', edgeIndex, fromId: prev.id, toId: s.id })
    }
    if (st.hasStartArrow) {
      shapes.push({ kind: 'polygon', points: makeArrowPoints(startTip[0], startTip[1], startDir[0], startDir[1], 8, 4.2), cls: st.arrCls, arrow: 'start', edgeIndex, fromId: prev.id, toId: s.id })
    }
    if (s.linkLabel) {
      const lw = Math.max(36, tw(s.linkLabel, 12) + 14)
      const tagY = !isVertical ? my - 22 : my - 10
      shapes.push({ kind: 'rect', x: r1(mx - lw / 2), y: r1(tagY), w: r1(lw), h: 20, rx: 10, cls: 'edgeTag', edgeIndex, fromId: prev.id, toId: s.id })
      shapes.push({ kind: 'text', x: r1(mx), y: r1(tagY + 14), text: s.linkLabel, cls: 'sm', anchor: 'middle', fontSize: 12, edgeIndex, fromId: prev.id, toId: s.id })
    }
  })

  // Step cards
  steps.forEach((s, i) => {
    const p = pos[i]
    const id = s.id
    const itemTextH = TITLE_LH * titles[i].lines.length + (notes[i].lines.length ? 5 + NOTE_LH * notes[i].lines.length : 0)
    const y0 = p.y + (p.h - itemTextH) / 2 + 15.5
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), rx: 10, cls: boxCls(s), nodeId: id })
    addLines(shapes, p.x + p.w / 2, y0, titles[i].lines, 'h2', 'middle', TITLE_LH, titles[i].px, TITLE_PX, id)
    if (notes[i].lines.length) {
      addLines(shapes, p.x + p.w / 2, y0 + TITLE_LH * titles[i].lines.length + 3, notes[i].lines, 'sm', 'middle', NOTE_LH, notes[i].px, NOTE_PX, id)
    }
    emitNodeBadge(shapes, s, p)
    nodes.push({ ...s, index: i, x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), connectedNodeIds: [], connectedEdgeIndices: [] })
  })

  // Optional return / rollback arc with matching arrowhead & animation direction
  if (spec.back && typeof spec.back === 'object') {
    const aIdx = Number(spec.back.from) - 1
    const bIdx = Number(spec.back.to) - 1
    if (aIdx >= 0 && aIdx < n && bIdx >= 0 && bIdx < n && aIdx !== bIdx) {
      const pa = pos[aIdx]
      const pb = pos[bIdx]
      const fromId = steps[aIdx].id
      const toId = steps[bIdx].id
      const st = resolveEdgeStyle(spec.back, 'forward', true)
      const edgeIndex = edges.length
      edges.push({
        index: edgeIndex,
        from: fromId,
        to: toId,
        label: spec.back.label,
        fallback: true,
        ...(st.arrow === 'both' ? { bidirectional: true } : {}),
        ...(st.arrow === 'reverse' ? { reverse: true } : {}),
        ...(st.arrow === 'none' ? { undirected: true } : {}),
      })
      const startInset = st.hasStartArrow ? 7 : 0
      const endInset = st.hasEndArrow ? 7 : 0
      let d; let lx; let ly
      let startTip; let startDir; let endTip; let endDir

      if (!isVertical) {
        const xa = pa.x + pa.w / 2
        const xb = pb.x + pb.w / 2
        const yb = pa.y + pa.h
        d = `M${r1(xa)} ${r1(yb + startInset)} C ${r1(xa)} ${yb + 56}, ${r1(xb)} ${yb + 56}, ${r1(xb)} ${r1(yb + endInset)}`
        lx = (xa + xb) / 2; ly = yb + 62
        startTip = [xa, yb + 1]; startDir = [0, -1]
        endTip = [xb, yb + 1]; endDir = [0, -1]
        H = Math.max(H, yb + 76)
      } else {
        const ya = pa.y + pa.h / 2
        const yb = pb.y + pb.h / 2
        const xr = pa.x + pa.w
        const arcX = Math.min(W - PAD - 12, xr + 54)
        d = `M${r1(xr + startInset)} ${r1(ya)} C ${r1(arcX)} ${r1(ya)}, ${r1(arcX)} ${r1(yb)}, ${r1(xr + endInset)} ${r1(yb)}`
        lx = arcX - 6; ly = (ya + yb) / 2
        startTip = [xr + 1, ya]; startDir = [-1, 0]
        endTip = [xr + 1, yb]; endDir = [-1, 0]
      }

      shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex, fromId, toId })
      if (st.pathCls !== 'wire') {
        shapes.push({ kind: 'path', d, cls: st.pathCls, bidirectional: st.bidirectional, edgeIndex, fromId, toId })
      }
      if (st.hasEndArrow) {
        shapes.push({ kind: 'polygon', points: makeArrowPoints(endTip[0], endTip[1], endDir[0], endDir[1], 8.5, 4.4), cls: st.arrCls, arrow: 'end', edgeIndex, fromId, toId })
      }
      if (st.hasStartArrow) {
        shapes.push({ kind: 'polygon', points: makeArrowPoints(startTip[0], startTip[1], startDir[0], startDir[1], 8.5, 4.4), cls: st.arrCls, arrow: 'start', edgeIndex, fromId, toId })
      }
      if (spec.back.label) {
        shapes.push({
          kind: 'text',
          x: r1(lx),
          y: r1(ly),
          text: String(spec.back.label).toUpperCase(),
          cls: 'bt',
          anchor: isVertical ? 'end' : 'middle',
          edgeIndex,
          fromId,
          toId,
        })
      }
    }
  }

  finalizeConnections(nodes, edges)
  return { type: 'flow', width: W, height: Math.round(H), label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
