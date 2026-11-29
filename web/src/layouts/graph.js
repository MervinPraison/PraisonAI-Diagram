import { PAD, addEyebrow, addLines, boxCls, clampWidth, finalizeConnections, fitLines, makeArrowPoints, normItem, r1, resolveEdgeStyle, tw } from '../geometry.js'

function assignRanks(nodeIds, edges) {
  // Prefer solid edges first, then allow non-cycling dashed/fallback edges so
  // forward dashed branches stay downstream while cycle back-edges arc cleanly.
  const idSet = new Set(nodeIds)
  const adjAll = new Map(nodeIds.map((id) => [id, []]))
  const sorted = [...edges].sort((a, b) => Number(Boolean(a.fallback)) - Number(Boolean(b.fallback)))
  for (const e of sorted) {
    if (!idSet.has(e.from) || !idSet.has(e.to) || e.from === e.to) continue
    adjAll.get(e.from).push(e)
  }
  const forwardEdges = []
  const state = new Map() // 0/undef = unvisited, 1 = visiting, 2 = done
  const dfs = (u) => {
    state.set(u, 1)
    for (const e of adjAll.get(u) ?? []) {
      const st = state.get(e.to) ?? 0
      if (st === 1) continue // cycle back-edge
      forwardEdges.push(e)
      if (st === 0) dfs(e.to)
    }
    state.set(u, 2)
  }
  for (const id of nodeIds) {
    if ((state.get(id) ?? 0) === 0) dfs(id)
  }

  const indeg = new Map(nodeIds.map((id) => [id, 0]))
  const adj = new Map(nodeIds.map((id) => [id, []]))
  for (const e of forwardEdges) {
    adj.get(e.from).push(e.to)
    indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1)
  }
  const rank = new Map(nodeIds.map((id) => [id, 0]))
  const q = nodeIds.filter((id) => (indeg.get(id) ?? 0) === 0)
  while (q.length > 0) {
    const u = q.shift()
    for (const v of adj.get(u) ?? []) {
      if ((rank.get(v) ?? 0) < (rank.get(u) ?? 0) + 1) rank.set(v, (rank.get(u) ?? 0) + 1)
      const next = (indeg.get(v) ?? 1) - 1
      indeg.set(v, next)
      if (next === 0) q.push(v)
    }
  }
  return rank
}

/** Build an arrowhead triangle pointing in unit direction (ux, uy) with tip at (tx, ty). */
function arrowPoints(tx, ty, ux, uy, len = 9, halfW = 4.6) {
  const bx = tx - ux * len
  const by = ty - uy * len
  const px = -uy * halfW
  const py = ux * halfW
  return `${r1(tx)},${r1(ty)} ${r1(bx + px)},${r1(by + py)} ${r1(bx - px)},${r1(by - py)}`
}

/** Graph layout: arbitrary directed/bidirectional/undirected graph (LR or TB) with cycle handling and animated Bezier flows. */
export function compileGraph(spec) {
  const rawNodes = Array.isArray(spec.nodes) ? spec.nodes : []
  if (rawNodes.length < 2) throw new Error("graph: 'nodes' needs at least 2 items")
  const items = rawNodes.map((n, i) => normItem(n, `n${i + 1}`))
  const ids = items.map((n) => n.id)
  const idSet = new Set(ids)
  const rawEdges = Array.isArray(spec.edges) ? spec.edges : []
  const validEdges = rawEdges
    .filter((e) => e && typeof e === 'object' && idSet.has(String(e.from)) && idSet.has(String(e.to)))
    .map((e) => ({
      from: String(e.from),
      to: String(e.to),
      label: e.label != null ? String(e.label) : undefined,
      arrow: e.arrow,
      highlight: Boolean(e.highlight),
      thick: Boolean(e.thick),
      fallback: Boolean(e.fallback),
      dashed: Boolean(e.dashed),
      bidirectional: Boolean(e.bidirectional),
      reverse: Boolean(e.reverse),
      undirected: Boolean(e.undirected),
      animate: e.animate,
      invisible: Boolean(e.invisible),
      description: e.description != null ? String(e.description) : undefined,
      code: e.code != null ? String(e.code) : undefined,
    }))

  const dirUpper = String(spec.direction ?? 'LR').toUpperCase()
  const isVertical = dirUpper === 'TB' || dirUpper === 'TD' || dirUpper === 'BT'
  const isReversed = dirUpper === 'RL' || dirUpper === 'BT'
  const direction = isVertical ? 'TB' : 'LR'
  const hasGroups = Array.isArray(spec.groups) && spec.groups.length > 0
  const ranks = assignRanks(ids, validEdges)
  if (validEdges.length === 0 && hasGroups) {
    const groupOrder = new Map(spec.groups.map((g, gi) => [g.id, gi]))
    if (spec.groups.length > 1) {
      items.forEach((it, idx) => {
        const raw = rawNodes[idx]
        const gid = raw && typeof raw === 'object' ? raw.group : undefined
        ranks.set(it.id, gid && groupOrder.has(gid) ? groupOrder.get(gid) : spec.groups.length)
      })
    } else if (items.length > 4) {
      const cols = Math.min(3, Math.ceil(items.length / 3))
      items.forEach((it, idx) => ranks.set(it.id, idx % cols))
    }
  }
  const maxRank = Math.max(...ranks.values(), 0)
  const layers = Array.from({ length: maxRank + 1 }, () => [])
  items.forEach((it) => layers[ranks.get(it.id) ?? 0].push(it))

  const hasReturnArc = validEdges.some((e) => !e.invisible && (ranks.get(e.to) ?? 0) <= (ranks.get(e.from) ?? 0))

  // Content-driven default width keeps SVG scale near 1.0x in docs columns so text matches Mermaid 16px legibility.
  let defaultW
  if (direction === 'LR') {
    const cols = layers.length
    defaultW = cols <= 2 ? 540 : cols === 3 ? 680 : cols === 4 ? 780 : cols <= 6 ? 880 : Math.min(1120, cols * 155)
  } else {
    const maxPerRow = Math.max(...layers.map((l) => l.length), 1)
    const idealBw = maxPerRow === 1 ? 260 : maxPerRow === 2 ? 220 : maxPerRow <= 4 ? 190 : 168
    defaultW = Math.max(420, Math.min(1040, maxPerRow * idealBw + (maxPerRow - 1) * 24 + 2 * PAD + (hasReturnArc ? 96 : 48)))
  }
  const W = clampWidth(spec.width, defaultW)

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const groupPadTop = hasGroups ? 28 : 0
  const pos = new Map()
  const metrics = new Map()
  const TITLE_PX = 16
  const TITLE_LH = 21
  const NOTE_PX = 13.5
  const NOTE_LH = 18

  let H
  if (direction === 'LR') {
    const cols = layers.length
    const colGap = cols <= 2 ? 64 : cols === 3 ? 48 : cols === 4 ? 44 : 36
    const bw = Math.max(108, (W - 2 * PAD - (cols - 1) * colGap) / cols)
    const rowGap = hasGroups ? 26 : 18
    for (const nd of items) {
      const t = fitLines(nd.title, bw - 20, TITLE_PX)
      const n = nd.note ? fitLines(nd.note, bw - 20, NOTE_PX) : { lines: [], px: NOTE_PX }
      const textH = TITLE_LH * t.lines.length + (n.lines.length ? 4 + NOTE_LH * n.lines.length : 0)
      const nh = Math.max(52, Math.round(textH + 26))
      metrics.set(nd.id, { tl: t.lines, tpx: t.px, nl: n.lines, npx: n.px, h: nh, textH })
    }
    const colHeights = layers.map(
      (layer) => layer.reduce((acc, nd) => acc + metrics.get(nd.id).h, 0) + rowGap * Math.max(layer.length - 1, 0),
    )
    const maxH = Math.max(...colHeights, 52)
    layers.forEach((layer, ci) => {
      const visualCol = isReversed ? cols - 1 - ci : ci
      const x = PAD + visualCol * (bw + colGap)
      let y = top + groupPadTop + (maxH - colHeights[ci]) / 2
      for (const nd of layer) {
        const nh = metrics.get(nd.id).h
        pos.set(nd.id, { x, y, w: bw, h: nh })
        y += nh + rowGap
      }
    })
    H = Math.round(top + groupPadTop + maxH + PAD + (hasGroups ? 14 : 0))
  } else {
    const maxPerRow = Math.max(...layers.map((l) => l.length), 1)
    const colGap = 24
    const rowGap = hasGroups ? 56 : 48
    const bw = Math.max(120, Math.min(260, (W - 2 * PAD - (maxPerRow - 1) * colGap) / maxPerRow))
    for (const nd of items) {
      const t = fitLines(nd.title, bw - 22, TITLE_PX)
      const n = nd.note ? fitLines(nd.note, bw - 22, NOTE_PX) : { lines: [], px: NOTE_PX }
      const textH = TITLE_LH * t.lines.length + (n.lines.length ? 4 + NOTE_LH * n.lines.length : 0)
      const nh = Math.max(52, Math.round(textH + 26))
      metrics.set(nd.id, { tl: t.lines, tpx: t.px, nl: n.lines, npx: n.px, h: nh, textH })
    }
    const orderedLayers = isReversed ? [...layers].reverse() : layers
    let y = top + groupPadTop
    for (const layer of orderedLayers) {
      const rowH = Math.max(...layer.map((nd) => metrics.get(nd.id).h))
      const rowW = layer.length * bw + Math.max(layer.length - 1, 0) * colGap
      let x = (W - rowW) / 2
      for (const nd of layer) {
        const nh = metrics.get(nd.id).h
        pos.set(nd.id, { x, y: y + (rowH - nh) / 2, w: bw, h: nh })
        x += bw + colGap
      }
      y += rowH + rowGap
    }
    H = Math.round(y - rowGap + PAD + (hasGroups ? 14 : 0))
  }

  // Optional group frames (e.g. from Mermaid `subgraph`) drawn behind edges and nodes
  if (hasGroups) {
    const groupNodes = new Map()
    items.forEach((nd, i) => {
      const raw = rawNodes[i]
      const gid = raw && typeof raw === 'object' ? raw.group : undefined
      if (!gid) return
      if (!groupNodes.has(gid)) groupNodes.set(gid, [])
      groupNodes.get(gid).push(nd.id)
    })
    for (const grp of spec.groups) {
      const members = (groupNodes.get(grp.id) ?? []).map((id) => pos.get(id)).filter(Boolean)
      if (!members.length) continue
      const padX = 12
      const padTop = 24
      const padBot = 12
      const gx = Math.max(8, Math.min(...members.map((m) => m.x)) - padX)
      const gy = Math.max(top, Math.min(...members.map((m) => m.y)) - padTop)
      const gx2 = Math.min(W - 8, Math.max(...members.map((m) => m.x + m.w)) + padX)
      const gy2 = Math.max(...members.map((m) => m.y + m.h)) + padBot
      shapes.push({ kind: 'rect', x: r1(gx), y: r1(gy), w: r1(gx2 - gx), h: r1(gy2 - gy), rx: 12, cls: 'soft' })
      if (grp.title) {
        shapes.push({ kind: 'text', x: r1(gx + 12), y: r1(gy + 16), text: String(grp.title).toUpperCase(), cls: 'eb' })
      }
      H = Math.max(H, Math.round(gy2 + PAD))
    }
  }

  const edges = []
  const maxBottom = H - PAD
  let backIdx = 0
  const defaultArrow = spec.arrow ?? 'forward'
  const visibleEdges = validEdges.filter((e) => !e.invisible)
  visibleEdges.forEach((e, idx) => {
    const a = pos.get(e.from)
    const b = pos.get(e.to)
    const isReturnArc = (ranks.get(e.to) ?? 0) <= (ranks.get(e.from) ?? 0)
    const st = resolveEdgeStyle({ ...e, animate: e.animate ?? spec.animate }, defaultArrow, isReturnArc)
    const hasEndArrow = st.hasEndArrow
    const hasStartArrow = st.hasStartArrow
    const arrCls = st.arrCls

    let d; let mx; let my
    let startTip; let startDir; let endTip; let endDir
    const startInset = hasStartArrow ? 7 : 0
    const endInset = hasEndArrow ? 7 : 0

    if (direction === 'LR') {
      if (isReturnArc) {
        const sx = a.x + a.w / 2
        const sy = a.y + a.h + startInset
        const ex = b.x + b.w / 2
        const ey = b.y + b.h + endInset
        const arcY = maxBottom + 36 + backIdx * 28
        backIdx++
        d = `M${r1(sx)} ${r1(sy)} C ${r1(sx)} ${r1(arcY)}, ${r1(ex)} ${r1(arcY)}, ${r1(ex)} ${r1(ey)}`
        mx = (sx + ex) / 2
        my = arcY - 6
        startTip = [sx, a.y + a.h + 1]
        startDir = [0, -1]
        endTip = [ex, b.y + b.h + 1]
        endDir = [0, -1]
        H = Math.max(H, Math.round(arcY + 18))
      } else if (isReversed) {
        const sx = a.x - startInset
        const sy = a.y + a.h / 2
        const ex = b.x + b.w + endInset
        const ey = b.y + b.h / 2
        const dx = Math.max(Math.abs(ex - sx) * 0.48, 24)
        d = `M${r1(sx)} ${r1(sy)} C ${r1(sx - dx)} ${r1(sy)}, ${r1(ex + dx)} ${r1(ey)}, ${r1(ex)} ${r1(ey)}`
        mx = (sx + ex) / 2
        my = (sy + ey) / 2
        startTip = [a.x - 1, sy]
        startDir = [1, 0]
        endTip = [b.x + b.w + 1, ey]
        endDir = [-1, 0]
      } else {
        const sx = a.x + a.w + startInset
        const sy = a.y + a.h / 2
        const ex = b.x - endInset
        const ey = b.y + b.h / 2
        const dx = Math.max(Math.abs(ex - sx) * 0.48, 24)
        d = `M${r1(sx)} ${r1(sy)} C ${r1(sx + dx)} ${r1(sy)}, ${r1(ex - dx)} ${r1(ey)}, ${r1(ex)} ${r1(ey)}`
        mx = (sx + ex) / 2
        my = (sy + ey) / 2
        startTip = [a.x + a.w + 1, sy]
        startDir = [-1, 0]
        endTip = [b.x - 1, ey]
        endDir = [1, 0]
      }
    } else {
      if (isReturnArc) {
        const sx = a.x + a.w + startInset
        const sy = a.y + a.h / 2
        const ex = b.x + b.w + endInset
        const ey = b.y + b.h / 2
        const arcX = Math.min(W - PAD - 12, Math.max(sx, ex) + 46 + backIdx * 24)
        backIdx++
        d = `M${r1(sx)} ${r1(sy)} C ${r1(arcX)} ${r1(sy)}, ${r1(arcX)} ${r1(ey)}, ${r1(ex)} ${r1(ey)}`
        mx = arcX - 8
        my = (sy + ey) / 2
        startTip = [a.x + a.w + 1, sy]
        startDir = [-1, 0]
        endTip = [b.x + b.w + 1, ey]
        endDir = [-1, 0]
      } else if (isReversed) {
        const sx = a.x + a.w / 2
        const sy = a.y - startInset
        const ex = b.x + b.w / 2
        const ey = b.y + b.h + endInset
        const dy = Math.max(Math.abs(ey - sy) * 0.48, 20)
        d = `M${r1(sx)} ${r1(sy)} C ${r1(sx)} ${r1(sy - dy)}, ${r1(ex)} ${r1(ey + dy)}, ${r1(ex)} ${r1(ey)}`
        mx = (sx + ex) / 2
        my = (sy + ey) / 2
        startTip = [sx, a.y - 1]
        startDir = [0, 1]
        endTip = [ex, b.y + b.h + 1]
        endDir = [0, -1]
      } else {
        const sx = a.x + a.w / 2
        const sy = a.y + a.h + startInset
        const ex = b.x + b.w / 2
        const ey = b.y - endInset
        const dy = Math.max(Math.abs(ey - sy) * 0.48, 20)
        d = `M${r1(sx)} ${r1(sy)} C ${r1(sx)} ${r1(sy + dy)}, ${r1(ex)} ${r1(ey - dy)}, ${r1(ex)} ${r1(ey)}`
        mx = (sx + ex) / 2
        my = (sy + ey) / 2
        startTip = [sx, a.y + a.h + 1]
        startDir = [0, -1]
        endTip = [ex, b.y - 1]
        endDir = [0, 1]
      }
    }

    edges.push({
      index: idx,
      ...e,
      fallback: st.isBack,
      bidirectional: st.arrow === 'both',
      reverse: st.arrow === 'reverse',
      undirected: st.arrow === 'none',
    })
    shapes.push({ kind: 'path', d, cls: 'wire', edgeIndex: idx, fromId: e.from, toId: e.to })
    if (st.pathCls !== 'wire') {
      shapes.push({
        kind: 'path',
        d,
        cls: st.pathCls,
        bidirectional: st.bidirectional,
        edgeIndex: idx,
        fromId: e.from,
        toId: e.to,
      })
    }
    if (hasEndArrow) {
      shapes.push({
        kind: 'polygon',
        points: makeArrowPoints(endTip[0], endTip[1], endDir[0], endDir[1]),
        cls: arrCls,
        arrow: 'end',
        edgeIndex: idx,
        fromId: e.from,
        toId: e.to,
      })
    }
    if (hasStartArrow) {
      shapes.push({
        kind: 'polygon',
        points: makeArrowPoints(startTip[0], startTip[1], startDir[0], startDir[1]),
        cls: arrCls,
        arrow: 'start',
        edgeIndex: idx,
        fromId: e.from,
        toId: e.to,
      })
    }
    if (e.label) {
      const lw = Math.max(40, tw(e.label, 13.5) + 16)
      shapes.push({ kind: 'rect', x: r1(mx - lw / 2), y: r1(my - 12), w: r1(lw), h: 24, rx: 12, cls: 'edgeTag', edgeIndex: idx, fromId: e.from, toId: e.to })
      shapes.push({ kind: 'text', x: r1(mx), y: r1(my + 4.5), text: e.label, cls: 'sm', anchor: 'middle', edgeIndex: idx, fromId: e.from, toId: e.to })
    }
  })

  const nodes = items.map((nd, idx) => {
    const p = pos.get(nd.id)
    const m = metrics.get(nd.id)
    const y0 = p.y + (p.h - m.textH) / 2 + 15.5
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), rx: 10, cls: boxCls(nd), nodeId: nd.id })
    addLines(shapes, p.x + p.w / 2, y0, m.tl, 'h2', 'middle', TITLE_LH, m.tpx, TITLE_PX, nd.id)
    if (m.nl.length) addLines(shapes, p.x + p.w / 2, y0 + TITLE_LH * m.tl.length + 3, m.nl, 'sm', 'middle', NOTE_LH, m.npx, NOTE_PX, nd.id)
    return { ...nd, index: idx, x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), connectedNodeIds: [], connectedEdgeIndices: [] }
  })

  finalizeConnections(nodes, edges)
  return { type: 'graph', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
