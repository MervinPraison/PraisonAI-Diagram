import { PAD, addEyebrow, clampWidth, finalizeConnections, r1, shrink } from '../geometry.js'

/** Mindmap layout: balanced left/right hierarchical tree expanding from a central root node. */
export function compileMindmap(spec) {
  const root = spec.root
  if (!root || typeof root !== 'object') throw new Error("mindmap: 'root' tree node is required")

  const norm = (n, idx = 'r', depth = 0, branch = 0) => ({
    id: String(n.id || `mm-${idx}`),
    title: String(n.title || n.label || 'Node'),
    depth,
    branch,
    children: (Array.isArray(n.children) ? n.children : []).map((c, ci) =>
      norm(c, `${idx}-${ci}`, depth + 1, depth === 0 ? ci : branch),
    ),
  })
  const tree = norm(root)

  const W = clampWidth(spec.width, 860)
  const shapes = []
  const top = addEyebrow(shapes, spec, W) + (spec.eyebrow ? 8 : 0)

  const leftBranches = []
  const rightBranches = []
  tree.children.forEach((ch, i) => {
    if (i % 2 === 0) rightBranches.push(ch)
    else leftBranches.push(ch)
  })

  const countLeaves = (n) => (n.children.length ? n.children.reduce((a, c) => a + countLeaves(c), 0) : 1)
  const rowH = 42
  const leftLeaves = Math.max(1, leftBranches.reduce((a, c) => a + countLeaves(c), 0))
  const rightLeaves = Math.max(1, rightBranches.reduce((a, c) => a + countLeaves(c), 0))
  const totalRows = Math.max(leftLeaves, rightLeaves, 2)
  const treeH = totalRows * rowH
  const H = Math.round(top + treeH + PAD * 2)

  const rootW = 148
  const rootH = 48
  const cx = W / 2
  const cy = top + PAD + treeH / 2

  const nodes = []
  const edges = []

  const placeSubtree = (node, side, yStart, ySpan, parentPos) => {
    const bw = node.depth === 1 ? 136 : 126
    const bh = 32
    const stepX = 162
    const x = side > 0 ? cx + rootW / 2 + (node.depth - 1) * stepX + 34 : cx - rootW / 2 - (node.depth - 1) * stepX - 34 - bw
    const clampedX = Math.max(PAD, Math.min(W - PAD - bw, x))
    const y = yStart + ySpan / 2 - bh / 2
    const p = { x: clampedX, y, w: bw, h: bh }

    // Curved edge from parent
    const sx = side > 0 ? parentPos.x + parentPos.w : parentPos.x
    const sy = parentPos.y + parentPos.h / 2
    const ex = side > 0 ? p.x : p.x + p.w
    const ey = p.y + p.h / 2
    const mx = (sx + ex) / 2
    const d = `M${r1(sx)} ${r1(sy)} C ${r1(mx)} ${r1(sy)}, ${r1(mx)} ${r1(ey)}, ${r1(ex)} ${r1(ey)}`
    const eIdx = edges.length
    edges.push({ index: eIdx, from: parentPos.id, to: node.id })
    shapes.push({ kind: 'path', d, cls: `s${node.branch % 6}`, edgeIndex: eIdx, fromId: parentPos.id, toId: node.id })

    const cls = node.depth === 1 ? `s${node.branch % 6}f` : 'pill'
    shapes.push({ kind: 'rect', x: r1(p.x), y: r1(p.y), w: r1(p.w), h: bh, rx: 16, cls, nodeId: node.id })
    const tpx = shrink(node.title, p.w - 16, 13.5)
    shapes.push({ kind: 'text', x: r1(p.x + p.w / 2), y: r1(p.y + 20.5), text: node.title, cls: 'tx', anchor: 'middle', fontSize: tpx, nodeId: node.id })
    nodes.push({ id: node.id, index: nodes.length, title: node.title, note: `Depth ${node.depth}`, x: r1(p.x), y: r1(p.y), w: r1(p.w), h: bh, connectedNodeIds: [], connectedEdgeIndices: [] })

    if (node.children.length) {
      const total = countLeaves(node)
      let cur = yStart
      for (const ch of node.children) {
        const frac = countLeaves(ch) / total
        placeSubtree(ch, side, cur, ySpan * frac, { ...p, id: node.id })
        cur += ySpan * frac
      }
    }
  }

  const rootPos = { id: tree.id, x: cx - rootW / 2, y: cy - rootH / 2, w: rootW, h: rootH }
  // Place children first so root pill draws cleanly on top
  let curR = top + PAD
  for (const ch of rightBranches) {
    const sp = (countLeaves(ch) / rightLeaves) * treeH
    placeSubtree(ch, 1, curR, sp, rootPos)
    curR += sp
  }
  let curL = top + PAD
  for (const ch of leftBranches) {
    const sp = (countLeaves(ch) / leftLeaves) * treeH
    placeSubtree(ch, -1, curL, sp, rootPos)
    curL += sp
  }

  shapes.push({ kind: 'rect', x: r1(rootPos.x), y: r1(rootPos.y), w: rootW, h: rootH, rx: 24, cls: 'boxHi', nodeId: tree.id })
  const rpx = shrink(tree.title, rootW - 20, 16)
  shapes.push({ kind: 'text', x: r1(cx), y: r1(cy + 5.5), text: tree.title, cls: 'h2', anchor: 'middle', fontSize: rpx, nodeId: tree.id })
  nodes.unshift({ id: tree.id, index: 0, title: tree.title, note: 'Root topic', x: r1(rootPos.x), y: r1(rootPos.y), w: rootW, h: rootH, connectedNodeIds: [], connectedEdgeIndices: [] })
  nodes.forEach((n, i) => { n.index = i })

  finalizeConnections(nodes, edges)
  return { type: 'mindmap', width: W, height: H, label: spec.label, eyebrow: spec.eyebrow, shapes, nodes, edges, stepMode: 'nodes', theme: spec.theme }
}
