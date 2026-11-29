import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink, tw } from '../geometry.js'

/** GitGraph layout: horizontal branch rails, commit dots, curved branch-off and merge paths, and tags. */
export function compileGitGraph(spec) {
  const branches = Array.isArray(spec.branches) && spec.branches.length ? spec.branches.map(String) : ['main']
  const commits = Array.isArray(spec.commits) ? spec.commits : []
  if (commits.length < 1) throw new Error("gitgraph: 'commits' needs at least 1 commit")

  const branchIdx = new Map(branches.map((b, i) => [b, i]))
  const laneH = 56
  const labelW = 108
  const stepX = Math.max(66, Math.min(112, 620 / Math.max(commits.length, 1)))
  const W = clampWidth(spec.width, Math.max(620, Math.min(1040, PAD * 2 + labelW + commits.length * stepX + 36)))

  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)
  const startY = top + 34
  const startX = PAD + labelW + 24

  // Branch rails & labels
  branches.forEach((b, bi) => {
    const y = startY + bi * laneH
    const bx = PAD
    const bw = Math.min(labelW - 12, Math.max(54, Math.round(tw(b, 12.5, true) + 18)))
    shapes.push({ kind: 'rect', x: r1(bx), y: r1(y - 12), w: bw, h: 24, rx: 12, cls: `s${bi % 6}f` })
    shapes.push({ kind: 'text', x: r1(bx + bw / 2), y: r1(y + 4), text: b, cls: 'mono', anchor: 'middle', fontSize: shrink(b, bw - 10, 12, true) })
    shapes.push({ kind: 'line', x1: r1(PAD + labelW), y1: r1(y), x2: r1(W - PAD), y2: r1(y), cls: 'grid' })
  })

  const pos = new Map()
  commits.forEach((c, i) => {
    const bi = branchIdx.get(String(c.branch || 'main')) ?? 0
    pos.set(String(c.id), { x: startX + i * stepX, y: startY + bi * laneH, bi })
  })

  // Edges (parent & merge curves)
  const edges = []
  commits.forEach((c) => {
    const cur = pos.get(String(c.id))
    const parents = Array.isArray(c.parents) ? c.parents : []
    parents.forEach((pid, pi) => {
      const par = pos.get(String(pid))
      if (!par || !cur) return
      const mx = (par.x + cur.x) / 2
      const d = par.y === cur.y
        ? `M${r1(par.x)} ${r1(par.y)} L${r1(cur.x)} ${r1(cur.y)}`
        : `M${r1(par.x)} ${r1(par.y)} C ${r1(mx)} ${r1(par.y)}, ${r1(mx)} ${r1(cur.y)}, ${r1(cur.x)} ${r1(cur.y)}`
      const eIdx = edges.length
      edges.push({ index: eIdx, from: String(pid), to: String(c.id), label: pi > 0 ? 'merge' : undefined })
      shapes.push({ kind: 'path', d, cls: pi > 0 ? 'back' : `s${cur.bi % 6}`, edgeIndex: eIdx, fromId: String(pid), toId: String(c.id) })
    })
  })

  // Commit dots, labels & tags
  const nodes = commits.map((c, i) => {
    const id = String(c.id)
    const p = pos.get(id)
    const isHi = String(c.type || '').toUpperCase() === 'HIGHLIGHT'
    const isRev = String(c.type || '').toUpperCase() === 'REVERSE'
    const cls = isHi ? 'boxHi' : isRev ? 'boxBack' : `s${p.bi % 6}b`
    shapes.push({ kind: 'circle', cx: r1(p.x), cy: r1(p.y), r: isHi ? 10 : 8, cls, nodeId: id })
    if (c.merge) {
      shapes.push({ kind: 'circle', cx: r1(p.x), cy: r1(p.y), r: 3.5, cls: 'card', nodeId: id })
    }
    shapes.push({ kind: 'text', x: r1(p.x), y: r1(p.y + 23), text: id, cls: 'mono', anchor: 'middle', fontSize: 11, nodeId: id })
    if (c.tag) {
      const tagTxt = String(c.tag)
      const twPx = Math.max(38, Math.round(tw(tagTxt, 11, true) + 12))
      shapes.push({ kind: 'rect', x: r1(p.x - twPx / 2), y: r1(p.y - 31), w: twPx, h: 18, rx: 6, cls: 'frameTab', nodeId: id })
      shapes.push({ kind: 'text', x: r1(p.x), y: r1(p.y - 19), text: tagTxt, cls: 'ebA', anchor: 'middle', fontSize: 10.5, nodeId: id })
    }
    return {
      id,
      index: i,
      title: c.tag ? `${id} (${c.tag})` : id,
      note: `Branch: ${c.branch || 'main'}${c.merge ? ` · merge ${c.merge}` : ''}`,
      x: r1(p.x - 12),
      y: r1(p.y - 12),
      w: 24,
      h: 24,
      connectedNodeIds: [],
      connectedEdgeIndices: [],
    }
  })

  finalizeConnections(nodes, edges)
  const H = Math.round(startY + Math.max(branches.length - 1, 0) * laneH + 46)
  return { type: 'gitgraph', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
