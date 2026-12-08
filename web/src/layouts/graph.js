import { PAD, addEyebrow, addLines, boxCls, clampWidth, emitNodeBadge, finalizeConnections, fitLines, makeArrowPoints, normItem, normalizeStatus, r1, resolveEdgeStyle, tw } from '../geometry.js'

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

function measureNodeBox(nd, bw, TITLE_PX, TITLE_LH, NOTE_PX, NOTE_LH) {
  const isDiamond = nd.shape === 'diamond'
  const isCylinder = nd.shape === 'cylinder'
  const padW = isDiamond ? 44 : 22
  const t = fitLines(nd.title, Math.max(48, bw - padW), TITLE_PX)
  const n = nd.note ? fitLines(nd.note, Math.max(48, bw - padW), NOTE_PX) : { lines: [], px: NOTE_PX }
  const textH = TITLE_LH * t.lines.length + (n.lines.length ? 4 + NOTE_LH * n.lines.length : 0)
  const extraH = isDiamond ? 38 : isCylinder ? 34 : 26
  const minH = isDiamond ? 68 : isCylinder ? 58 : 52
  const nh = Math.max(minH, Math.round(textH + extraH))
  return { tl: t.lines, tpx: t.px, nl: n.lines, npx: n.px, h: nh, textH }
}

function emitNodeShape(shapes, nd, p, m, TITLE_PX, TITLE_LH, NOTE_PX, NOTE_LH) {
  const cls = boxCls(nd)
  const cx = p.x + p.w / 2
  const cy = p.y + p.h / 2
  if (nd.shape === 'diamond') {
    const pts = `${r1(cx)},${r1(p.y)} ${r1(p.x + p.w)},${r1(cy)} ${r1(cx)},${r1(p.y + p.h)} ${r1(p.x)},${r1(cy)}`
    shapes.push({ kind: 'polygon', points: pts, cls, nodeId: nd.id })
  } else if (nd.shape === 'cylinder') {
    const ry = 8
    const topY = p.y + ry
    const botY = p.y + p.h - ry
    const bodyD = `M${r1(p.x)} ${r1(topY)} A${r1(p.w / 2)} ${ry} 0 0 1 ${r1(p.x + p.w)} ${r1(topY)} L${r1(p.x + p.w)} ${r1(botY)} A${r1(p.w / 2)} ${ry} 0 0 1 ${r1(p.x)} ${r1(botY)} Z`
    const rimD = `M${r1(p.x)} ${r1(topY)} A${r1(p.w / 2)} ${ry} 0 0 0 ${r1(p.x + p.w)} ${r1(topY)}`
    shapes.push({ kind: 'path', d: bodyD, cls, nodeId: nd.id })
    shapes.push({ kind: 'path', d: rimD, cls: 'wire', nodeId: nd.id })
  } else {
    const rx = nd.shape === 'pill' || nd.shape === 'circle' ? r1(Math.min(p.w, p.h) / 2) : 10
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), rx, cls, nodeId: nd.id })
  }
  const cyOffset = nd.shape === 'cylinder' ? 4 : 0
  const y0 = p.y + cyOffset + (p.h - cyOffset - m.textH) / 2 + 15.5
  addLines(shapes, cx, y0, m.tl, 'h2', 'middle', TITLE_LH, m.tpx, TITLE_PX, nd.id)
  if (m.nl.length) addLines(shapes, cx, y0 + TITLE_LH * m.tl.length + 3, m.nl, 'sm', 'middle', NOTE_LH, m.npx, NOTE_PX, nd.id)
  emitNodeBadge(shapes, nd, p)
}

/** Graph layout: arbitrary directed/bidirectional/undirected graph (LR/RL/TB/BT) with compound subgraphs, per-subgraph direction, cycle handling, and animated Bezier flows. */
export function compileGraph(spec) {
  const rawNodes = Array.isArray(spec.nodes) ? spec.nodes : []
  if (rawNodes.length < 2) throw new Error("graph: 'nodes' needs at least 2 items")
  const items = rawNodes.map((n, i) => normItem(n, `n${i + 1}`))
  const ids = items.map((n) => n.id)
  const idSet = new Set(ids)

  const nodeGroup = new Map()
  items.forEach((nd, i) => {
    const raw = rawNodes[i]
    const gid = raw && typeof raw === 'object' && raw.group != null ? String(raw.group) : undefined
    if (gid) nodeGroup.set(nd.id, gid)
  })

  const rawGroups = Array.isArray(spec.groups) ? spec.groups : []
  const groupById = new Map()
  const normGroups = []
  for (const g of rawGroups) {
    if (!g || typeof g !== 'object' || !g.id) continue
    const ng = {
      id: String(g.id),
      title: g.title != null ? String(g.title).trim() : '',
      parent: g.parent != null ? String(g.parent) : null,
      direction: g.direction != null ? String(g.direction).trim().toUpperCase() : undefined,
      transparent: Boolean(g.transparent),
    }
    groupById.set(ng.id, ng)
    normGroups.push(ng)
  }
  // Drop dangling parent pointers and keep only groups with at least one descendant node
  for (const g of normGroups) {
    if (g.parent && (!groupById.has(g.parent) || g.parent === g.id)) g.parent = null
  }
  const hasDescendant = (gid) => {
    for (const nd of items) {
      let cur = nodeGroup.get(nd.id)
      const seen = new Set()
      while (cur && !seen.has(cur)) {
        if (cur === gid) return true
        seen.add(cur)
        cur = groupById.get(cur)?.parent
      }
    }
    return false
  }
  const activeGroups = normGroups.filter((g) => !idSet.has(g.id) && hasDescendant(g.id))
  const activeGroupIds = new Set(activeGroups.map((g) => g.id))
  const hasGroups = activeGroups.length > 0

  // Map every node to its nearest active group
  for (const [nid, gid] of [...nodeGroup.entries()]) {
    let cur = gid
    const seen = new Set()
    while (cur && !activeGroupIds.has(cur) && !seen.has(cur)) {
      seen.add(cur)
      cur = groupById.get(cur)?.parent
    }
    if (cur && activeGroupIds.has(cur)) nodeGroup.set(nid, cur)
    else nodeGroup.delete(nid)
  }

  const entityIdSet = new Set([...ids, ...activeGroupIds])
  const rawEdges = Array.isArray(spec.edges) ? spec.edges : []
  const validEdges = rawEdges
    .filter((e) => e && typeof e === 'object' && entityIdSet.has(String(e.from)) && entityIdSet.has(String(e.to)))
    .map((e) => ({
      from: String(e.from),
      to: String(e.to),
      label: e.label != null ? String(e.label) : undefined,
      arrow: e.arrow,
      highlight: Boolean(e.highlight),
      thick: Boolean(e.thick),
      fallback: Boolean(e.fallback),
      dashed: Boolean(e.dashed),
      status: normalizeStatus(e.status),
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

  // Pre-compute edge label statistics so spacing breathes cleanly around edge pills
  const edgePairLookup = new Set(validEdges.filter((e) => !e.invisible).map((e) => `${e.from}->${e.to}`))
  const labeledEdges = validEdges.filter((e) => !e.invisible && e.label)
  const hasAnyLabel = labeledEdges.length > 0
  const maxGlobalLabelW = labeledEdges.reduce((m, e) => Math.max(m, Math.max(40, tw(e.label, 13.5) + 16)), 0)
  const hasAnyPairedLabel = labeledEdges.some((e) => edgePairLookup.has(`${e.to}->${e.from}`))

  const shapes = []
  const pos = new Map()
  const groupRects = new Map()
  const metrics = new Map()
  const TITLE_PX = 16
  const TITLE_LH = 21
  const NOTE_PX = 13.5
  const NOTE_LH = 18
  let W
  let H
  let ranks

  if (!hasGroups) {
    // Fast flat-graph layout (preserves crisp existing geometry when no subgraphs are present)
    ranks = assignRanks(ids, validEdges)
    const maxRank = Math.max(...ranks.values(), 0)
    const layers = Array.from({ length: maxRank + 1 }, () => [])
    items.forEach((it) => layers[ranks.get(it.id) ?? 0].push(it))

    const hasReturnArc = validEdges.some((e) => !e.invisible && (ranks.get(e.to) ?? 0) <= (ranks.get(e.from) ?? 0))
    let defaultW
    if (direction === 'LR') {
      const cols = layers.length
      const baseGap = cols <= 2 ? 64 : cols === 3 ? 48 : cols === 4 ? 44 : 36
      const labelGap = hasAnyLabel ? Math.max(baseGap, Math.min(112, Math.round(maxGlobalLabelW + 16))) : baseGap
      const extraGapW = Math.max(0, (labelGap - baseGap) * Math.max(cols - 1, 0))
      const baseW = cols <= 2 ? 540 : cols === 3 ? 680 : cols === 4 ? 780 : cols <= 6 ? 880 : Math.min(1120, cols * 155)
      defaultW = Math.min(1360, baseW + extraGapW)
    } else {
      const maxPerRow = Math.max(...layers.map((l) => l.length), 1)
      const idealBw = maxPerRow === 1 ? 260 : maxPerRow === 2 ? 220 : maxPerRow <= 4 ? 190 : 168
      const tbSkipCount = validEdges.filter((e) => !e.invisible && (ranks.get(e.to) ?? 0) - (ranks.get(e.from) ?? 0) >= 2).length
      const skipSideRoom = tbSkipCount > 0 ? Math.min(240, 48 + tbSkipCount * 48) : 0
      const sideRoom = Math.max(
        hasAnyPairedLabel ? Math.max(140, Math.round(maxGlobalLabelW * 1.4)) : hasReturnArc ? 96 : 48,
        skipSideRoom,
      )
      defaultW = Math.max(420, Math.min(1200, maxPerRow * idealBw + (maxPerRow - 1) * 24 + 2 * PAD + sideRoom))
    }
    W = clampWidth(spec.width, defaultW)
    const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)

    if (direction === 'LR') {
      const cols = layers.length
      const baseGap = cols <= 2 ? 64 : cols === 3 ? 48 : cols === 4 ? 44 : 36
      const colGap = hasAnyLabel ? Math.max(baseGap, Math.min(112, Math.round(maxGlobalLabelW + 16))) : baseGap
      const bw = Math.max(108, (W - 2 * PAD - (cols - 1) * colGap) / cols)
      // Ensure wide LR graphs with many columns or wide edge labels never clip past the right edge
      const neededW = Math.ceil(2 * PAD + cols * bw + Math.max(cols - 1, 0) * colGap)
      if (neededW > W) W = neededW
      const rowGap = hasAnyPairedLabel ? 26 : 18
      for (const nd of items) {
        metrics.set(nd.id, measureNodeBox(nd, bw, TITLE_PX, TITLE_LH, NOTE_PX, NOTE_LH))
      }
      const colHeights = layers.map(
        (layer) => layer.reduce((acc, nd) => acc + metrics.get(nd.id).h, 0) + rowGap * Math.max(layer.length - 1, 0),
      )
      const maxH = Math.max(...colHeights, 52)
      layers.forEach((layer, ci) => {
        const visualCol = isReversed ? cols - 1 - ci : ci
        const x = PAD + visualCol * (bw + colGap)
        let y = top + (maxH - colHeights[ci]) / 2
        for (const nd of layer) {
          const nh = metrics.get(nd.id).h
          pos.set(nd.id, { x, y, w: bw, h: nh })
          y += nh + rowGap
        }
      })
      H = Math.round(top + maxH + PAD)
    } else {
      const maxPerRow = Math.max(...layers.map((l) => l.length), 1)
      const colGap = hasAnyLabel ? 34 : 24
      const rowGap = hasAnyPairedLabel ? 72 : hasAnyLabel ? 62 : 48
      const tbSkipCount = validEdges.filter((e) => !e.invisible && (ranks.get(e.to) ?? 0) - (ranks.get(e.from) ?? 0) >= 2).length
      const skipLeftPad = tbSkipCount > 0 ? Math.min(220, 48 + tbSkipCount * 46) : 0
      const bw = Math.max(120, Math.min(260, (W - 2 * PAD - skipLeftPad - (maxPerRow - 1) * colGap) / maxPerRow))
      const neededW = Math.ceil(2 * PAD + skipLeftPad + maxPerRow * bw + Math.max(maxPerRow - 1, 0) * colGap)
      if (neededW > W) W = neededW
      for (const nd of items) {
        metrics.set(nd.id, measureNodeBox(nd, bw, TITLE_PX, TITLE_LH, NOTE_PX, NOTE_LH))
      }
      const orderedLayers = isReversed ? [...layers].reverse() : layers
      let y = top
      for (const layer of orderedLayers) {
        const rowH = Math.max(...layer.map((nd) => metrics.get(nd.id).h))
        const rowW = layer.length * bw + Math.max(layer.length - 1, 0) * colGap
        let x = skipLeftPad + (W - skipLeftPad - rowW) / 2
        for (const nd of layer) {
          const nh = metrics.get(nd.id).h
          pos.set(nd.id, { x, y: y + (rowH - nh) / 2, w: bw, h: nh })
          x += bw + colGap
        }
        y += rowH + rowGap
      }
      H = Math.round(y - rowGap + PAD)
    }
  } else {
    // Recursive compound-graph layout: every subgraph is laid out in its own bounding box
    // with its own direction, then placed as an atomic super-node in its parent scope.
    // This guarantees zero overlapping sibling subgraphs, zero foreign nodes inside a group,
    // faithful nested subgraphs, and direct edges to/from subgraph boundaries.
    const leafW = items.length <= 6 ? 174 : items.length <= 14 ? 158 : 144
    const nodeIndex = new Map(items.map((nd, i) => [nd.id, i]))
    for (const nd of items) {
      metrics.set(nd.id, measureNodeBox(nd, leafW, TITLE_PX, TITLE_LH, NOTE_PX, NOTE_LH))
    }

    const parentOf = (eid) => (activeGroupIds.has(eid) ? (groupById.get(eid)?.parent ?? null) : (nodeGroup.get(eid) ?? null))
    const isStrictlyInside = (eid, gid) => {
      if (eid === gid) return false
      let cur = parentOf(eid)
      const seen = new Set()
      while (cur && !seen.has(cur)) {
        if (cur === gid) return true
        seen.add(cur)
        cur = groupById.get(cur)?.parent ?? null
      }
      return false
    }
    const ownerInScope = (eid, scopeId) => {
      let cur = eid
      const seen = new Set()
      while (cur && !seen.has(cur)) {
        const p = parentOf(cur)
        if (p === scopeId) return cur
        seen.add(cur)
        cur = p
      }
      return null
    }
    const firstOrder = (eid) => {
      if (nodeIndex.has(eid)) return nodeIndex.get(eid)
      let min = Infinity
      for (const nd of items) {
        if (isStrictlyInside(nd.id, eid)) min = Math.min(min, nodeIndex.get(nd.id))
      }
      return min
    }

    // Match Mermaid Dagre's subgraph direction rule:
    // 1. Explicit `direction TB|LR|RL|BT` on the subgraph always wins.
    // 2. Otherwise, if the subgraph has internal edges and NO external edges directly
    //    touching its member nodes (only edges targeting the subgraph ID, or standalone),
    //    Mermaid defaults the nested sub-layout to TB.
    // 3. Otherwise inherit the parent scope's direction.
    const resolveGroupDir = (gid, parentDir) => {
      const grp = groupById.get(gid)
      if (grp?.direction) return grp.direction
      let hasInternalEdge = false
      let hasExternalMemberEdge = false
      for (const e of validEdges) {
        const fromIn = isStrictlyInside(e.from, gid)
        const toIn = isStrictlyInside(e.to, gid)
        if (fromIn && toIn) hasInternalEdge = true
        else if ((fromIn && !toIn && e.to !== gid) || (toIn && !fromIn && e.from !== gid)) {
          hasExternalMemberEdge = true
        }
      }
      if (hasInternalEdge && !hasExternalMemberEdge) return 'TB'
      return parentDir
    }

    const layoutScope = (scopeId, parentDir) => {
      const scopeDirUpper = scopeId === null ? dirUpper : resolveGroupDir(scopeId, parentDir)
      const scopeVert = scopeDirUpper === 'TB' || scopeDirUpper === 'TD' || scopeDirUpper === 'BT'
      const scopeRev = scopeDirUpper === 'RL' || scopeDirUpper === 'BT'

      const directNodes = items.filter((nd) => (nodeGroup.get(nd.id) ?? null) === scopeId)
      const directGroups = activeGroups.filter((g) => (g.parent ?? null) === scopeId)
      const childLayouts = new Map()
      for (const g of directGroups) {
        childLayouts.set(g.id, layoutScope(g.id, scopeDirUpper))
      }

      const entities = [
        ...directNodes.map((nd) => ({
          id: nd.id,
          isGroup: false,
          w: leafW,
          h: metrics.get(nd.id).h,
          order: firstOrder(nd.id),
        })),
        ...directGroups.map((g) => {
          const inner = childLayouts.get(g.id)
          const padX = g.transparent ? 0 : 14
          const padTop = g.transparent ? 0 : g.title ? 30 : 14
          const padBot = g.transparent ? 0 : 14
          // `.eb` renders at 12px monospace with 0.1em letter-spacing (~8.8px/char + 28px padding)
          const titleMinW = !g.transparent && g.title
            ? Math.ceil(Math.max(tw(g.title.toUpperCase(), 12, true) + g.title.length * 1.4, g.title.length * 8.8) + 28)
            : 0
          const boxW = Math.max(inner.w + 2 * padX, titleMinW)
          const boxH = inner.h + padTop + padBot
          return {
            id: g.id,
            isGroup: true,
            group: g,
            inner,
            padX,
            padTop,
            padBot,
            w: boxW,
            h: boxH,
            order: firstOrder(g.id),
          }
        }),
      ].sort((a, b) => a.order - b.order)

      const entIds = entities.map((e) => e.id)
      const liftedEdges = []
      const seenLift = new Set()
      for (const e of validEdges) {
        const u = ownerInScope(e.from, scopeId)
        const v = ownerInScope(e.to, scopeId)
        if (!u || !v || u === v) continue
        const key = `${u}->${v}:${e.fallback ? 1 : 0}`
        if (seenLift.has(key)) continue
        seenLift.add(key)
        liftedEdges.push({ from: u, to: v, fallback: e.fallback })
      }

      const scopeRanks = assignRanks(entIds, liftedEdges)
      const maxR = Math.max(...scopeRanks.values(), 0)
      let layers = Array.from({ length: maxR + 1 }, () => [])
      entities.forEach((ent) => layers[scopeRanks.get(ent.id) ?? 0].push(ent))

      // When an edgeless subgraph explicitly specifies `direction LR` (or `RL`),
      // the author means lay out its items horizontally left-to-right (not stacked vertically).
      const explicitDir = scopeId !== null ? groupById.get(scopeId)?.direction : undefined
      let layoutVert = scopeVert
      if (liftedEdges.length === 0 && layers.length === 1 && explicitDir) {
        if (explicitDir === 'LR' || explicitDir === 'RL') layoutVert = true
      }

      // Wrap very wide edgeless groups (e.g. 6+ sibling items in TB) cleanly into rows of 4
      if (liftedEdges.length === 0 && layers.length === 1 && layers[0].length >= 6 && layoutVert) {
        const chunk = 4
        const wrapped = []
        for (let i = 0; i < layers[0].length; i += chunk) wrapped.push(layers[0].slice(i, i + chunk))
        layers = wrapped
      }

      const isRoot = scopeId === null
      // Compute label requirements for edges inside this scope so pills never crowd nodes
      let scopeMaxLabelW = 0
      let scopeHasLabel = false
      let scopeHasPairedLabel = false
      const liftPairSet = new Set(liftedEdges.map((le) => `${le.from}->${le.to}`))
      for (const e of validEdges) {
        if (e.invisible || !e.label) continue
        const u = ownerInScope(e.from, scopeId)
        const v = ownerInScope(e.to, scopeId)
        if (!u || !v || u === v) continue
        scopeHasLabel = true
        const lw = Math.max(40, tw(e.label, 13.5) + 16)
        scopeMaxLabelW = Math.max(scopeMaxLabelW, lw)
        if (liftPairSet.has(`${v}->${u}`)) scopeHasPairedLabel = true
      }
      const baseMainGap = layoutVert ? (isRoot ? 52 : 42) : isRoot ? 56 : 44
      const mainGap = layoutVert
        ? scopeHasPairedLabel
          ? Math.max(baseMainGap, 70)
          : scopeHasLabel
            ? Math.max(baseMainGap, 60)
            : baseMainGap
        : scopeHasLabel
          ? Math.max(baseMainGap, Math.min(112, Math.round(scopeMaxLabelW + 18)))
          : baseMainGap
      const crossGap = layoutVert ? (isRoot ? 26 : 18) : isRoot ? 22 : 16
      const placed = new Map()
      let totalW = 0
      let totalH = 0

      if (!layoutVert) {
        const cols = scopeRev ? [...layers].reverse() : layers
        const colWidths = cols.map((col) => Math.max(...col.map((e) => e.w), 0))
        const colHeights = cols.map((col) => col.reduce((s, e) => s + e.h, 0) + crossGap * Math.max(col.length - 1, 0))
        totalH = Math.max(...colHeights, 0)
        let x = 0
        cols.forEach((col, ci) => {
          const cw = colWidths[ci]
          let y = (totalH - colHeights[ci]) / 2
          for (const ent of col) {
            placed.set(ent.id, { ent, x: x + (cw - ent.w) / 2, y, w: ent.w, h: ent.h })
            y += ent.h + crossGap
          }
          x += cw + mainGap
        })
        totalW = Math.max(0, x - mainGap)
      } else {
        const rows = scopeRev ? [...layers].reverse() : layers
        const rowHeights = rows.map((row) => Math.max(...row.map((e) => e.h), 0))
        const rowWidths = rows.map((row) => row.reduce((s, e) => s + e.w, 0) + crossGap * Math.max(row.length - 1, 0))
        totalW = Math.max(...rowWidths, 0)
        let y = 0
        rows.forEach((row, ri) => {
          const rh = rowHeights[ri]
          let x = (totalW - rowWidths[ri]) / 2
          for (const ent of row) {
            placed.set(ent.id, { ent, x, y: y + (rh - ent.h) / 2, w: ent.w, h: ent.h })
            x += ent.w + crossGap
          }
          y += rh + mainGap
        })
        totalH = Math.max(0, y - mainGap)
      }

      // Reserve side margin in a vertical scope for multi-step forward skip-lanes, return arcs, or paired bowed edge labels
      let extraLeft = 0
      let extraRight = 0
      if (layoutVert && liftedEdges.length > 0) {
        const forwardSkipCount = liftedEdges.filter((le) => (scopeRanks.get(le.to) ?? 0) - (scopeRanks.get(le.from) ?? 0) >= 2).length
        if (forwardSkipCount > 0) {
          extraLeft = Math.max(extraLeft, Math.min(240, 48 + forwardSkipCount * 46))
        }
        if (scopeId !== null) {
          const hasInternalBackArc = liftedEdges.some((le) => (scopeRanks.get(le.to) ?? 0) < (scopeRanks.get(le.from) ?? 0) - 1)
          if (hasInternalBackArc) extraRight = Math.max(extraRight, 88)
          if (scopeHasPairedLabel) {
            const sidePad = Math.max(46, Math.round(scopeMaxLabelW * 0.52))
            extraLeft = Math.max(extraLeft, sidePad)
            extraRight = Math.max(extraRight, sidePad)
          }
        }
      }
      if (extraLeft > 0) {
        for (const p of placed.values()) p.x += extraLeft
      }

      return { w: totalW + extraLeft + extraRight, h: totalH, placed, scopeRanks, dirUpper: scopeDirUpper, extraLeft, extraRight }
    }

    const rootLayout = layoutScope(null, dirUpper)
    ranks = rootLayout.scopeRanks
    const naturalW = Math.ceil(rootLayout.w + 2 * PAD)
    W = Math.max(clampWidth(spec.width, Math.min(1400, Math.max(540, naturalW))), naturalW)
    const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
    const rootOffsetX = (W - rootLayout.w) / 2
    const rootOffsetY = top

    const groupDrawOrder = []
    const scopeDirById = new Map([[null, dirUpper]])
    const flatten = (layout, ox, oy) => {
      for (const { ent, x, y, w, h } of layout.placed.values()) {
        const absX = ox + x
        const absY = oy + y
        if (ent.isGroup) {
          scopeDirById.set(ent.id, ent.inner.dirUpper)
          groupRects.set(ent.id, { x: absX, y: absY, w, h, group: ent.group })
          groupDrawOrder.push({ x: absX, y: absY, w, h, group: ent.group })
          const innerOx = absX + ent.padX + (w - 2 * ent.padX - ent.inner.w) / 2
          const innerOy = absY + ent.padTop
          flatten(ent.inner, innerOx, innerOy)
        } else {
          pos.set(ent.id, { x: absX, y: absY, w, h })
        }
      }
    }
    flatten(rootLayout, rootOffsetX, rootOffsetY)
    // Expose scope direction resolver for edge routing below
    spec._scopeDirById = scopeDirById

    // Draw visible group frames in outer-to-inner order so nested child frames sit cleanly on top
    for (const gRect of groupDrawOrder) {
      if (gRect.group.transparent) continue
      shapes.push({ kind: 'rect', x: r1(gRect.x), y: r1(gRect.y), w: r1(gRect.w), h: r1(gRect.h), rx: 12, cls: 'soft' })
      if (gRect.group.title) {
        shapes.push({
          kind: 'text',
          x: r1(gRect.x + 12),
          y: r1(gRect.y + 18),
          text: gRect.group.title.toUpperCase(),
          cls: 'eb',
        })
      }
    }
    H = Math.round(top + rootLayout.h + PAD)
  }

  // Compute global content bounds AFTER all nodes and groups are placed so outer return arcs never cut through boxes
  const rectOf = (id) => pos.get(id) ?? groupRects.get(id)
  const allRects = [...pos.values(), ...[...groupRects.values()].filter((g) => !g.group.transparent)]
  const maxBottom = allRects.length ? Math.max(...allRects.map((r) => r.y + r.h)) : H - PAD
  const maxRight = allRects.length ? Math.max(...allRects.map((r) => r.x + r.w)) : W - PAD

  // Detect direct opposite-direction edge pairs (e.g. `Agent1 --> Process` + `Process -.-> Agent1`)
  const visibleEdges = validEdges.filter((e) => !e.invisible && rectOf(e.from) && rectOf(e.to))
  const hasEdgeKey = new Set(visibleEdges.map((e) => `${e.from}->${e.to}`))

  // Helper: check if any non-endpoint node blocks the straight corridor between rects a and b
  const hasBlockerBetween = (a, b, fromId, toId) => {
    const minX = Math.min(a.x + a.w, b.x + b.w)
    const maxX = Math.max(a.x, b.x)
    const minY = Math.min(a.y, b.y)
    const maxY = Math.max(a.y + a.h, b.y + b.h)
    const minYVert = Math.min(a.y + a.h, b.y + b.h)
    const maxYVert = Math.max(a.y, b.y)
    const minXVert = Math.min(a.x, b.x)
    const maxXVert = Math.max(a.x + a.w, b.x + b.w)
    const horizSeparated = maxX >= minX - 2
    const vertSeparated = maxYVert >= minYVert - 2
    for (const [nid, nr] of pos.entries()) {
      if (nid === fromId || nid === toId) continue
      // Ignore member nodes inside the source/target compound group itself
      if (groupRects.has(fromId)) {
        const g = groupRects.get(fromId)
        if (nr.x >= g.x - 1 && nr.x + nr.w <= g.x + g.w + 1 && nr.y >= g.y - 1 && nr.y + nr.h <= g.y + g.h + 1) continue
      }
      if (groupRects.has(toId)) {
        const g = groupRects.get(toId)
        if (nr.x >= g.x - 1 && nr.x + nr.w <= g.x + g.w + 1 && nr.y >= g.y - 1 && nr.y + nr.h <= g.y + g.h + 1) continue
      }
      if (horizSeparated) {
        if (nr.x + nr.w > minX + 4 && nr.x < maxX - 4 && nr.y + nr.h > minY + 4 && nr.y < maxY - 4) return true
      } else if (vertSeparated) {
        if (nr.y + nr.h > minYVert + 4 && nr.y < maxYVert - 4 && nr.x + nr.w > minXVert + 4 && nr.x < maxXVert - 4) return true
      }
    }
    return false
  }

  // Helper: find the lowest common ancestor scope of two entity IDs and its layout direction
  const scopeDirMap = spec._scopeDirById
  if (spec._scopeDirById) delete spec._scopeDirById
  const ancestorChain = (eid) => {
    const chain = []
    let cur = activeGroupIds.has(eid) ? (groupById.get(eid)?.parent ?? null) : (nodeGroup.get(eid) ?? null)
    const seen = new Set()
    while (cur !== null && !seen.has(cur)) {
      chain.push(cur)
      seen.add(cur)
      cur = groupById.get(cur)?.parent ?? null
    }
    chain.push(null)
    return chain
  }
  const commonScopeOf = (aId, bId) => {
    if (!hasGroups) return null
    const setA = new Set(ancestorChain(aId))
    for (const s of ancestorChain(bId)) {
      if (setA.has(s)) return s
    }
    return null
  }

  // Map unordered endpoint pairs to their widest label so paired opposite-direction edges bow symmetrically
  const pairLabelW = new Map()
  for (const e of visibleEdges) {
    if (!e.label) continue
    const pairKey = e.from < e.to ? `${e.from}|${e.to}` : `${e.to}|${e.from}`
    const lw = Math.max(40, tw(e.label, 13.5) + 16)
    pairLabelW.set(pairKey, Math.max(pairLabelW.get(pairKey) ?? 0, lw))
  }

  const evalCubic = (c, t) => {
    const mt = 1 - t
    const x = mt * mt * mt * c.sx + 3 * mt * mt * t * c.c1x + 3 * mt * t * t * c.c2x + t * t * t * c.ex
    const y = mt * mt * mt * c.sy + 3 * mt * mt * t * c.c1y + 3 * mt * t * t * c.c2y + t * t * t * c.ey
    const tx = 3 * mt * mt * (c.c1x - c.sx) + 6 * mt * t * (c.c2x - c.c1x) + 3 * t * t * (c.ex - c.c2x)
    const ty = 3 * mt * mt * (c.c1y - c.sy) + 6 * mt * t * (c.c2y - c.c1y) + 3 * t * t * (c.ey - c.c2y)
    const len = Math.hypot(tx, ty) || 1
    return { x, y, nx: -ty / len, ny: tx / len }
  }

  // Pre-assign nested outer lanes for forward TB skip-edges whose direct path cuts through intermediate nodes
  // (e.g. C1/C2/C3 -->|Yes| DONE). Sorted by ascending vertical span so shorter skips take inner lanes
  // and longer skips take outer lanes (zero crossings).
  const tbSkipPlan = new Map()
  {
    const hitsDirectVerticalPath = (a, b, fromId, toId) => {
      const x1 = a.x + a.w / 2
      const y1 = a.y + a.h
      const x2 = b.x + b.w / 2
      const y2 = b.y
      if (y2 <= y1 + 4) return false
      for (const [nid, nr] of pos.entries()) {
        if (nid === fromId || nid === toId) continue
        if (groupRects.has(fromId)) {
          const g = groupRects.get(fromId)
          if (nr.x >= g.x - 1 && nr.x + nr.w <= g.x + g.w + 1 && nr.y >= g.y - 1 && nr.y + nr.h <= g.y + g.h + 1) continue
        }
        if (groupRects.has(toId)) {
          const g = groupRects.get(toId)
          if (nr.x >= g.x - 1 && nr.x + nr.w <= g.x + g.w + 1 && nr.y >= g.y - 1 && nr.y + nr.h <= g.y + g.h + 1) continue
        }
        if (nr.y + nr.h <= y1 + 4 || nr.y >= y2 - 4) continue
        const midY = nr.y + nr.h / 2
        const t = Math.max(0, Math.min(1, (midY - y1) / (y2 - y1)))
        const lineX = x1 + (x2 - x1) * t
        if (lineX >= nr.x - 6 && lineX <= nr.x + nr.w + 6) return true
      }
      return false
    }

    const tbSkips = []
    visibleEdges.forEach((e, idx) => {
      const a = rectOf(e.from)
      const b = rectOf(e.to)
      const isPaired = hasEdgeKey.has(`${e.to}->${e.from}`)
      const blocked = hasBlockerBetween(a, b, e.from, e.to)
      if (isPaired && !blocked) return
      const lcaScope = commonScopeOf(e.from, e.to)
      const edgeDirUpper = scopeDirMap?.get(lcaScope) ?? dirUpper
      const edgeVert = edgeDirUpper === 'TB' || edgeDirUpper === 'TD' || edgeDirUpper === 'BT'
      const edgeRev = edgeDirUpper === 'RL' || edgeDirUpper === 'BT'
      if (!edgeVert || !blocked) return
      const vertDown = b.y >= a.y + a.h - 2
      const vertUp = a.y >= b.y + b.h - 2
      const isForward = (!edgeRev && vertDown) || (edgeRev && vertUp)
      if (!isForward) return
      const topR = vertDown ? a : b
      const botR = vertDown ? b : a
      if (!hitsDirectVerticalPath(topR, botR, vertDown ? e.from : e.to, vertDown ? e.to : e.from)) return
      const span = Math.abs(b.y - a.y)
      const halfLw = e.label ? Math.ceil(Math.max(40, tw(e.label, 13.5) + 16) / 2) : 14
      tbSkips.push({ idx, e, a, b, span, halfLw, lcaScope })
    })
    tbSkips.sort((u, v) => u.span - v.span)
    // Track how many skip-edges enter the same target on each side so arrowheads stagger cleanly
    const byTargetSide = new Map()
    let leftLaneCount = 0
    let rightLaneCount = 0
    const tentative = tbSkips.map((sk) => {
      const yMin = Math.min(sk.a.y, sk.b.y) - 4
      const yMax = Math.max(sk.a.y + sk.a.h, sk.b.y + sk.b.h) + 4
      let minLeft = Math.min(sk.a.x, sk.b.x)
      let maxR = Math.max(sk.a.x + sk.a.w, sk.b.x + sk.b.w)
      for (const r of allRects) {
        if (r.y + r.h > yMin && r.y < yMax) {
          minLeft = Math.min(minLeft, r.x)
          maxR = Math.max(maxR, r.x + r.w)
        }
      }
      const leftX = minLeft - 42 - leftLaneCount * 46
      let side = 'left'
      let laneX = leftX
      if (leftX - sk.halfLw >= 10) {
        leftLaneCount++
      } else {
        side = 'right'
        laneX = maxR + 42 + rightLaneCount * 46
        rightLaneCount++
      }
      const key = `${sk.e.to}:${side}`
      if (!byTargetSide.has(key)) byTargetSide.set(key, [])
      byTargetSide.get(key).push(sk.idx)
      return { sk, side, laneX }
    })
    for (const { sk, side, laneX } of tentative) {
      const siblings = byTargetSide.get(`${sk.e.to}:${side}`) || [sk.idx]
      const slot = siblings.indexOf(sk.idx)
      const frac = siblings.length === 1 ? 0.5 : 0.25 + (slot / (siblings.length - 1)) * 0.5
      tbSkipPlan.set(sk.idx, { side, laneX, targetFrac: frac, halfLw: sk.halfLw })
    }
  }

  const edges = []
  const pendingLabels = []
  let backIdx = 0
  const defaultArrow = spec.arrow ?? 'forward'

  visibleEdges.forEach((e, idx) => {
    const a = rectOf(e.from)
    const b = rectOf(e.to)
    const isPaired = hasEdgeKey.has(`${e.to}->${e.from}`)
    const pairKey = e.from < e.to ? `${e.from}|${e.to}` : `${e.to}|${e.from}`
    const pairMaxW = isPaired ? (pairLabelW.get(pairKey) ?? 0) : 0
    const horizRight = b.x >= a.x + a.w - 2
    const horizLeft = a.x >= b.x + b.w - 2
    const vertDown = b.y >= a.y + a.h - 2
    const vertUp = a.y >= b.y + b.h - 2
    const blocked = hasBlockerBetween(a, b, e.from, e.to)
    const adjacentPair = isPaired && !blocked

    // Determine effective flow direction for this edge's lowest common scope
    const lcaScope = commonScopeOf(e.from, e.to)
    const edgeDirUpper = scopeDirMap?.get(lcaScope) ?? dirUpper
    const edgeVert = edgeDirUpper === 'TB' || edgeDirUpper === 'TD' || edgeDirUpper === 'BT'
    const edgeRev = edgeDirUpper === 'RL' || edgeDirUpper === 'BT'
    const edgeAxis = edgeVert ? 'TB' : 'LR'

    // Determine whether this edge should take an outer/side return arc (cycle back-edge across non-adjacent layers)
    let isLongReturnArc = false
    if (!adjacentPair) {
      if (!hasGroups) {
        isLongReturnArc = (ranks.get(e.to) ?? 0) <= (ranks.get(e.from) ?? 0)
      } else {
        const sameSpanBackLR = edgeAxis === 'LR' && ((!edgeRev && horizLeft) || (edgeRev && horizRight)) && blocked
        const sameSpanBackTB = edgeAxis === 'TB' && ((!edgeRev && vertUp) || (edgeRev && vertDown)) && blocked
        const selfSame = !horizRight && !horizLeft && !vertDown && !vertUp
        isLongReturnArc = sameSpanBackLR || sameSpanBackTB || selfSame
      }
    }

    const skipLane = !isLongReturnArc ? tbSkipPlan.get(idx) : null

    const isBackVisual = isLongReturnArc || Boolean(e.fallback)
    const st = resolveEdgeStyle({ ...e, animate: e.animate ?? spec.animate }, defaultArrow, isBackVisual)
    const hasEndArrow = st.hasEndArrow
    const hasStartArrow = st.hasStartArrow
    const arrCls = st.arrCls

    let d; let curve
    let startTip; let startDir; let endTip; let endDir
    const startInset = hasStartArrow ? 7 : 0
    const endInset = hasEndArrow ? 7 : 0

    if (skipLane) {
      const isLeft = skipLane.side === 'left'
      const sx = isLeft ? a.x - startInset : a.x + a.w + startInset
      const sy = a.y + a.h / 2
      const ex = isLeft ? b.x - endInset : b.x + b.w + endInset
      const ey = b.y + b.h * skipLane.targetFrac
      const lx = skipLane.laneX
      const dirY = ey >= sy ? 1 : -1
      const clearX = isLeft ? Math.min(sx, ex) - lx - 2 : lx - Math.max(sx, ex) - 2
      const rad = Math.max(8, Math.min(26, Math.abs(ey - sy) * 0.22, Math.max(8, clearX)))
      const cornerX = isLeft ? lx + rad : lx - rad
      d = `M${r1(sx)} ${r1(sy)} H${r1(cornerX)} Q${r1(lx)} ${r1(sy)} ${r1(lx)} ${r1(sy + dirY * rad)} V${r1(ey - dirY * rad)} Q${r1(lx)} ${r1(ey)} ${r1(cornerX)} ${r1(ey)} H${r1(ex)}`
      // Represent vertical lane segment as a straight line curve so edge labels sit cleanly along `x = lx`
      curve = { sx: lx, sy: sy + dirY * rad, c1x: lx, c1y: (sy + ey) / 2, c2x: lx, c2y: (sy + ey) / 2, ex: lx, ey: ey - dirY * rad }
      startTip = [isLeft ? a.x - 1 : a.x + a.w + 1, sy]
      startDir = [isLeft ? 1 : -1, 0]
      endTip = [isLeft ? b.x - 1 : b.x + b.w + 1, ey]
      endDir = [isLeft ? 1 : -1, 0]
      if (!isLeft) W = Math.max(W, Math.ceil(lx + skipLane.halfLw + 16))
    } else if (isLongReturnArc && edgeAxis === 'LR') {
      const sx = a.x + a.w / 2
      const sy = a.y + a.h + startInset
      const ex = b.x + b.w / 2
      const ey = b.y + b.h + endInset
      const scopeBox = lcaScope ? groupRects.get(lcaScope) : null
      const baseBot = scopeBox ? scopeBox.y + scopeBox.h : maxBottom
      const arcY = baseBot + 30 + backIdx * 26
      backIdx++
      curve = { sx, sy, c1x: sx, c1y: arcY, c2x: ex, c2y: arcY, ex, ey }
      d = `M${r1(sx)} ${r1(sy)} C ${r1(sx)} ${r1(arcY)}, ${r1(ex)} ${r1(arcY)}, ${r1(ex)} ${r1(ey)}`
      startTip = [sx, a.y + a.h + 1]
      startDir = [0, -1]
      endTip = [ex, b.y + b.h + 1]
      endDir = [0, -1]
      H = Math.max(H, Math.round(arcY + 20))
    } else if (isLongReturnArc && edgeAxis === 'TB') {
      const sx = a.x + a.w + startInset
      const sy = a.y + a.h / 2
      const ex = b.x + b.w + endInset
      const ey = b.y + b.h / 2
      const scopeBox = lcaScope ? groupRects.get(lcaScope) : null
      const arcX = scopeBox
        ? Math.min(scopeBox.x + scopeBox.w - 36, Math.max(sx, ex) + 56)
        : Math.max(maxRight + 32, Math.max(sx, ex) + 42) + backIdx * 24
      backIdx++
      curve = { sx, sy, c1x: arcX, c1y: sy, c2x: arcX, c2y: ey, ex, ey }
      d = `M${r1(sx)} ${r1(sy)} C ${r1(arcX)} ${r1(sy)}, ${r1(arcX)} ${r1(ey)}, ${r1(ex)} ${r1(ey)}`
      startTip = [a.x + a.w + 1, sy]
      startDir = [-1, 0]
      endTip = [b.x + b.w + 1, ey]
      endDir = [-1, 0]
      W = Math.max(W, Math.round(arcX + 24))
    } else {
      // Scope-aware geometric routing: follow the common scope's primary flow axis whenever
      // endpoints are separated along it, and bow paired opposite-direction edges outward so
      // labels sit cleanly side-by-side without overlapping.
      const acx = a.x + a.w / 2
      const acy = a.y + a.h / 2
      const bcx = b.x + b.w / 2
      const bcy = b.y + b.h / 2
      const preferVert = edgeVert
        ? vertDown || vertUp
        : (vertDown || vertUp) && !(horizRight || horizLeft)

      if (preferVert && vertDown) {
        const anchorOff = adjacentPair ? (pairMaxW > 0 ? -Math.min(a.w * 0.22, 28) : -14) : 0
        const bowX = adjacentPair && pairMaxW > 0 ? -Math.max(44, Math.min(82, Math.round(pairMaxW * 0.42 + 18))) : 0
        const sx = acx + anchorOff
        const sy = a.y + a.h + startInset
        const ex = bcx + anchorOff
        const ey = b.y - endInset
        const dy = Math.max(Math.abs(ey - sy) * 0.42, 18)
        curve = { sx, sy, c1x: sx + bowX, c1y: sy + dy, c2x: ex + bowX, c2y: ey - dy, ex, ey }
        d = `M${r1(sx)} ${r1(sy)} C ${r1(curve.c1x)} ${r1(curve.c1y)}, ${r1(curve.c2x)} ${r1(curve.c2y)}, ${r1(ex)} ${r1(ey)}`
        startTip = [sx, a.y + a.h + 1]
        startDir = [0, -1]
        endTip = [ex, b.y - 1]
        endDir = [0, 1]
      } else if (preferVert && vertUp) {
        const anchorOff = adjacentPair ? (pairMaxW > 0 ? Math.min(a.w * 0.22, 28) : 14) : 0
        const bowX = adjacentPair && pairMaxW > 0 ? Math.max(44, Math.min(82, Math.round(pairMaxW * 0.42 + 18))) : 0
        const sx = acx + anchorOff
        const sy = a.y - startInset
        const ex = bcx + anchorOff
        const ey = b.y + b.h + endInset
        const dy = Math.max(Math.abs(ey - sy) * 0.42, 18)
        curve = { sx, sy, c1x: sx + bowX, c1y: sy - dy, c2x: ex + bowX, c2y: ey + dy, ex, ey }
        d = `M${r1(sx)} ${r1(sy)} C ${r1(curve.c1x)} ${r1(curve.c1y)}, ${r1(curve.c2x)} ${r1(curve.c2y)}, ${r1(ex)} ${r1(ey)}`
        startTip = [sx, a.y - 1]
        startDir = [0, 1]
        endTip = [ex, b.y + b.h + 1]
        endDir = [0, -1]
      } else if (horizLeft) {
        const yOff = adjacentPair ? (pairMaxW > 0 ? 15 : 11) : 0
        const bowY = adjacentPair && pairMaxW > 0 ? 14 : 0
        const sx = a.x - startInset
        const sy = acy + yOff
        const ex = b.x + b.w + endInset
        const ey = bcy + yOff
        const dx = Math.max(Math.abs(ex - sx) * 0.48, 22)
        curve = { sx, sy, c1x: sx - dx, c1y: sy + bowY, c2x: ex + dx, c2y: ey + bowY, ex, ey }
        d = `M${r1(sx)} ${r1(sy)} C ${r1(curve.c1x)} ${r1(curve.c1y)}, ${r1(curve.c2x)} ${r1(curve.c2y)}, ${r1(ex)} ${r1(ey)}`
        startTip = [a.x - 1, sy]
        startDir = [1, 0]
        endTip = [b.x + b.w + 1, ey]
        endDir = [-1, 0]
      } else {
        const yOff = adjacentPair ? (pairMaxW > 0 ? -15 : -11) : 0
        const bowY = adjacentPair && pairMaxW > 0 ? -14 : 0
        const sx = a.x + a.w + startInset
        const sy = acy + yOff
        const ex = b.x - endInset
        const ey = bcy + yOff
        const dx = Math.max(Math.abs(ex - sx) * 0.48, 22)
        curve = { sx, sy, c1x: sx + dx, c1y: sy + bowY, c2x: ex - dx, c2y: ey + bowY, ex, ey }
        d = `M${r1(sx)} ${r1(sy)} C ${r1(curve.c1x)} ${r1(curve.c1y)}, ${r1(curve.c2x)} ${r1(curve.c2y)}, ${r1(ex)} ${r1(ey)}`
        startTip = [a.x + a.w + 1, sy]
        startDir = [-1, 0]
        endTip = [b.x - 1, ey]
        endDir = [1, 0]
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
      const alignY =
        adjacentPair && (vertDown || vertUp)
          ? vertDown
            ? (a.y + a.h + b.y) / 2
            : (b.y + b.h + a.y) / 2
          : null
      pendingLabels.push({ idx, e, curve, lw: Math.max(40, tw(e.label, 13.5) + 16), lh: 24, alignY })
    }
  })

  const nodes = items.map((nd, idx) => {
    const p = pos.get(nd.id)
    const m = metrics.get(nd.id)
    emitNodeShape(shapes, nd, p, m, TITLE_PX, TITLE_LH, NOTE_PX, NOTE_LH)
    return { ...nd, index: idx, x: r1(p.x), y: r1(p.y), w: r1(p.w), h: r1(p.h), connectedNodeIds: [], connectedEdgeIndices: [] }
  })

  // Collision-free edge label placement along each edge's actual cubic Bezier curve
  if (pendingLabels.length > 0) {
    const nodeBoxes = [...pos.values()]
    const placedTags = []
    const overlapArea = (r, boxes, pad = 2) => {
      let area = 0
      for (const b of boxes) {
        const ix = Math.min(r.x + r.w, b.x + b.w + pad) - Math.max(r.x, b.x - pad)
        const iy = Math.min(r.y + r.h, b.y + b.h + pad) - Math.max(r.y, b.y - pad)
        if (ix > 0 && iy > 0) area += ix * iy
      }
      return area
    }
    const tSteps = [0.5, 0.36, 0.64, 0.28, 0.72, 0.42, 0.58]
    const nOffs = [0, 18, -18, 34, -34]
    for (const pl of pendingLabels) {
      let best = null
      for (const off of nOffs) {
        for (const t of tSteps) {
          const pt = evalCubic(pl.curve, t)
          const cx = pt.x + pt.nx * off
          const cy = pt.y + pt.ny * off
          const rect = { x: cx - pl.lw / 2, y: cy - pl.lh / 2, w: pl.lw, h: pl.lh }
          const outPenalty = (rect.x < 4 ? (4 - rect.x) * 800 : 0) + (rect.y < 4 ? (4 - rect.y) * 800 : 0)
          const nodePen = overlapArea(rect, nodeBoxes, 3) * 4
          const tagPen = overlapArea(rect, placedTags, 3) * 3
          const distPen = Math.abs(t - 0.5) * 20 + Math.abs(off) * 0.5
          const score = outPenalty + nodePen + tagPen + distPen
          if (!best || score < best.score) best = { cx, cy, rect, score }
          if (outPenalty === 0 && nodePen === 0 && tagPen === 0 && off === 0 && t === 0.5) break
        }
        if (best && best.score < 1) break
      }
      const { cx, cy: rawCy, rect } = best
      // Keep symmetrically bowed vertical paired labels aligned on the same horizontal baseline
      const cy = pl.alignY != null && best.score < 1 ? pl.alignY : rawCy
      const alignedRect = { ...rect, y: cy - pl.lh / 2 }
      placedTags.push(alignedRect)
      W = Math.max(W, Math.ceil(alignedRect.x + alignedRect.w + 8))
      H = Math.max(H, Math.ceil(alignedRect.y + alignedRect.h + 8))
      shapes.push({
        kind: 'rect',
        x: r1(alignedRect.x),
        y: r1(alignedRect.y),
        w: r1(pl.lw),
        h: pl.lh,
        rx: 12,
        cls: 'edgeTag',
        edgeIndex: pl.idx,
        fromId: pl.e.from,
        toId: pl.e.to,
      })
      shapes.push({
        kind: 'text',
        x: r1(cx),
        y: r1(cy + 4.5),
        text: pl.e.label,
        cls: 'sm',
        anchor: 'middle',
        edgeIndex: pl.idx,
        fromId: pl.e.from,
        toId: pl.e.to,
      })
    }
  }

  finalizeConnections(nodes, edges)
  // Also connect group-endpoint edges to each group's member nodes for interactive hover/step highlight
  if (hasGroups) {
    const descendantsOf = (gid) =>
      nodes.filter((nd) => {
        let cur = nodeGroup.get(nd.id)
        const seen = new Set()
        while (cur && !seen.has(cur)) {
          if (cur === gid) return true
          seen.add(cur)
          cur = groupById.get(cur)?.parent
        }
        return false
      })
    for (const e of edges) {
      if (activeGroupIds.has(e.from)) {
        for (const nd of descendantsOf(e.from)) {
          if (!nd.connectedEdgeIndices.includes(e.index)) nd.connectedEdgeIndices.push(e.index)
        }
      }
      if (activeGroupIds.has(e.to)) {
        for (const nd of descendantsOf(e.to)) {
          if (!nd.connectedEdgeIndices.includes(e.index)) nd.connectedEdgeIndices.push(e.index)
        }
      }
    }
  }
  return { type: 'graph', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
