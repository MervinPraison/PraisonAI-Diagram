/**
 * Mermaid software & structured diagram importers:
 * classDiagram, erDiagram, mindmap, gitGraph, kanban, block-beta,
 * architecture-beta, C4*, requirementDiagram.
 */

import { cleanMermaidLabel } from './mermaidText.js'

const _msUnquote = cleanMermaidLabel

export function parseClassDiagram(lines) {
  const classesMap = new Map()
  const relations = []
  let curClass = null

  const ensureClass = (id, title = undefined) => {
    const clean = id.trim()
    if (!clean) return null
    let c = classesMap.get(clean)
    if (!c) {
      c = { id: clean, title: title || clean, stereotype: '', attributes: [], methods: [] }
      classesMap.set(clean, c)
    } else if (title) {
      c.title = title
    }
    return c
  }

  const addMember = (cls, rawMember) => {
    const m = rawMember.trim()
    if (!m) return
    const stereo = /^<<([^>]+)>>$/.exec(m)
    if (stereo) { cls.stereotype = stereo[1].trim(); return }
    if (m.includes('(')) cls.methods.push(m)
    else cls.attributes.push(m)
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^(?:direction|namespace|note)\b/i.test(line)) continue

    if (curClass) {
      if (line === '}') { curClass = null; continue }
      addMember(curClass, line)
      continue
    }

    const clsOpen = /^class\s+([A-Za-z0-9_.-]+)(?:\s*\["([^"]+)"\])?(?:\s*~[^~]+~)?\s*\{\s*$/.exec(line)
    if (clsOpen) {
      curClass = ensureClass(clsOpen[1], clsOpen[2])
      continue
    }
    const clsSingle = /^class\s+([A-Za-z0-9_.-]+)(?:\s*\["([^"]+)"\])?/.exec(line)
    if (clsSingle) {
      ensureClass(clsSingle[1], clsSingle[2])
      continue
    }

    // Class relation: A <|-- B : label, A *-- B, A --> B, A <--> B, A ..|> B, A -- B, etc.
    const relRe = /^([A-Za-z0-9_.-]+)\s*(?:"[^"]*"\s*)?(<\|--\|>|<\|--|<\|\.\.|--\|>|\.\.\|>|\*--|o--|--\*|--o|<-->|<\.\.>|<--|-->|<\.\.|\.\.>|---?|\.\.)\s*(?:"[^"]*"\s*)?([A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/
    const rm = relRe.exec(line)
    if (rm) {
      const left = rm[1]
      const op = rm[2]
      const right = rm[3]
      const label = rm[4] ? _msUnquote(rm[4]) : ''
      ensureClass(left)
      ensureClass(right)
      const dashed = op.includes('..')
      let relation = ''
      if (op.includes('<|') || op.includes('|>')) relation = dashed ? 'implements' : 'extends'
      else if (op.includes('*')) relation = 'composition'
      else if (op.includes('o')) relation = 'aggregation'
      const leftHead = op.startsWith('<') || op.startsWith('*') || op.startsWith('o')
      const rightHead = op.endsWith('>') || op.endsWith('*') || op.endsWith('o')
      const arrow = leftHead && rightHead ? 'both' : leftHead ? 'reverse' : rightHead ? 'forward' : 'none'
      relations.push({
        from: left,
        to: right,
        relation,
        label,
        dashed,
        arrow,
        ...(arrow === 'both' ? { bidirectional: true } : {}),
        ...(arrow === 'reverse' ? { reverse: true } : {}),
        ...(arrow === 'none' ? { undirected: true } : {}),
      })
      continue
    }

    // Inline member: ClassName : +method()
    const memM = /^([A-Za-z0-9_.-]+)\s*:\s*(.+)$/.exec(line)
    if (memM) {
      const c = ensureClass(memM[1])
      if (c) addMember(c, memM[2])
    }
  }

  const classes = [...classesMap.values()]
  if (classes.length < 1) return null
  return { type: 'class', label: `Class diagram with ${classes.length} classes.`, classes, relations }
}

const ER_OP_RE = /^([A-Za-z0-9_.-]+)\s+([}|o|]{2})(--|\.\.)([{|o|]{2})\s+([A-Za-z0-9_.-]+)\s*:\s*(.*)$/

function erCardLabel(left, right) {
  const side = (s) => (s.includes('{') || s.includes('}') ? 'N' : '1')
  return `${side(left)}:${side(right)}`
}

export function parseErDiagram(lines) {
  const entitiesMap = new Map()
  const relations = []
  let curEnt = null

  const ensureEnt = (id) => {
    const clean = id.trim()
    if (!clean) return null
    let e = entitiesMap.get(clean)
    if (!e) {
      e = { id: clean, title: clean, fields: [] }
      entitiesMap.set(clean, e)
    }
    return e
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^direction\b/i.test(line)) continue

    if (curEnt) {
      if (line === '}') { curEnt = null; continue }
      const fm = /^(\S+)\s+(\S+)(?:\s+(PK|FK|UK(?:,\s*(?:PK|FK|UK))*))?/i.exec(line)
      if (fm) curEnt.fields.push({ type: fm[1], name: fm[2], key: (fm[3] || '').toUpperCase() })
      continue
    }

    const openM = /^(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*\{\s*$/.exec(line)
    if (openM) { curEnt = ensureEnt(openM[1] || openM[2]); continue }

    const rm = /^(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s+([|o}{]{2})(--|\.\.)([|o}{]{2})\s+(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*:\s*(.+)$/.exec(line)
    if (rm) {
      const left = rm[1] || rm[2]
      const right = rm[6] || rm[7]
      ensureEnt(left)
      ensureEnt(right)
      relations.push({
        from: left,
        to: right,
        cardinality: erCardLabel(rm[3], rm[5]),
        dashed: rm[4] === '..',
        label: _msUnquote(rm[8]),
      })
      continue
    }

    // Mermaid v11 natural-language ER syntax: `CAR 1 to zero or more NAMED-DRIVER : allows`
    const wordM = /^(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s+(1|one|only one|zero or one|one or more|zero or more|many|1\+|0\+|0\.\.1|1\.\.1)\s+(to|optionally to)\s+(1|one|only one|zero or one|one or more|zero or more|many|1\+|0\+|0\.\.1|1\.\.1)\s+(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*:\s*(.+)$/i.exec(line)
    if (wordM) {
      const left = wordM[1] || wordM[2]
      const right = wordM[6] || wordM[7]
      const mapWord = (w) => (/more|many|\+/i.test(w) ? 'N' : /zero/i.test(w) ? '0..1' : '1')
      ensureEnt(left)
      ensureEnt(right)
      relations.push({
        from: left,
        to: right,
        cardinality: `${mapWord(wordM[3])} : ${mapWord(wordM[5])}`,
        dashed: /optionally/i.test(wordM[4]),
        label: _msUnquote(wordM[8]),
      })
    }
  }

  const entities = [...entitiesMap.values()]
  if (entities.length < 1) return null
  return { type: 'er', label: `ER diagram with ${entities.length} entities.`, entities, relations }
}

function cleanMindmapLabel(raw) {
  let t = raw.trim()
  // Strip wrapping Mermaid mindmap shape delimiters: root((X)), ((X)), ))X((, )X(, {{X}}, [X], (X)
  const m = /^(?:[A-Za-z0-9_.-]+)?(?:\(\(([\s\S]*?)\)\)|\)\)([\s\S]*?)\(\(|\)([\s\S]*?)\(|\{\{([\s\S]*?)\}\}|\[([\s\S]*?)\]|\(([\s\S]*?)\))$/.exec(t)
  if (m) {
    const inner = m.slice(1).find((x) => x !== undefined)
    if (inner !== undefined) t = inner
  }
  return _msUnquote(t.replace(/<br\s*\/?>/gi, ' ').trim())
}

export function parseMindmap(lines) {
  const stack = []
  let root = null

  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith('%%') || /^::icon\(/.test(trimmed) || /^:::[A-Za-z0-9_-]+$/.test(trimmed)) continue
    const indent = raw.match(/^\s*/)[0].length
    const title = cleanMindmapLabel(trimmed)
    if (!title) continue
    const node = { title, children: [] }

    if (!root) {
      root = node
      stack.push({ indent, node })
      continue
    }
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }
    stack[stack.length - 1].node.children.push(node)
    stack.push({ indent, node })
  }

  if (!root) return null
  return { type: 'mindmap', label: `Mindmap: ${root.title}`, root }
}

export function parseGitGraph(lines) {
  const branches = ['main']
  const branchHead = new Map([['main', null]])
  let curBranch = 'main'
  const commits = []
  let seq = 0

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue

    const brM = /^branch\s+([^\s]+)/i.exec(line)
    if (brM) {
      const name = _msUnquote(brM[1])
      if (!branchHead.has(name)) {
        branches.push(name)
        branchHead.set(name, branchHead.get(curBranch) ?? null)
      }
      curBranch = name
      continue
    }
    const coM = /^(?:checkout|switch)\s+([^\s]+)/i.exec(line)
    if (coM) {
      const name = _msUnquote(coM[1])
      if (!branchHead.has(name)) {
        branches.push(name)
        branchHead.set(name, branchHead.get(curBranch) ?? null)
      }
      curBranch = name
      continue
    }
    const mgM = /^merge\s+([^\s]+)(.*)$/i.exec(line)
    if (mgM) {
      const src = _msUnquote(mgM[1])
      const rest = mgM[2] || ''
      const idM = /id\s*:\s*"([^"]+)"/i.exec(rest)
      const tagM = /tag\s*:\s*"([^"]+)"/i.exec(rest)
      const typeM = /type\s*:\s*(NORMAL|REVERSE|HIGHLIGHT)/i.exec(rest)
      const id = idM ? idM[1] : `m${++seq}`
      const parents = [branchHead.get(curBranch), branchHead.get(src)].filter(Boolean)
      commits.push({ id, branch: curBranch, parents, merge: src, tag: tagM ? tagM[1] : '', type: typeM ? typeM[1] : '' })
      branchHead.set(curBranch, id)
      continue
    }
    const cpM = /^cherry-pick\s+id\s*:\s*"([^"]+)"/i.exec(line)
    if (cpM) {
      const id = `cp-${cpM[1]}`
      const parents = [branchHead.get(curBranch), cpM[1]].filter(Boolean)
      commits.push({ id, branch: curBranch, parents, tag: 'cherry-pick', type: 'HIGHLIGHT' })
      branchHead.set(curBranch, id)
      continue
    }
    if (/^commit\b/i.test(line)) {
      const idM = /id\s*:\s*"([^"]+)"/i.exec(line)
      const tagM = /tag\s*:\s*"([^"]+)"/i.exec(line)
      const typeM = /type\s*:\s*(NORMAL|REVERSE|HIGHLIGHT)/i.exec(line)
      const id = idM ? idM[1] : `c${++seq}`
      const parent = branchHead.get(curBranch)
      commits.push({ id, branch: curBranch, parents: parent ? [parent] : [], tag: tagM ? tagM[1] : '', type: typeM ? typeM[1] : '' })
      branchHead.set(curBranch, id)
    }
  }

  if (commits.length < 1) return null
  return { type: 'gitgraph', label: `Git graph (${branches.length} branches, ${commits.length} commits).`, branches, commits }
}

export function parseKanban(lines) {
  const entries = []
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith('%%')) continue
    entries.push({ indent: raw.match(/^\s*/)[0].length, text: trimmed })
  }
  if (!entries.length) return null

  const colIndent = Math.min(...entries.map((e) => e.indent))
  const columns = []
  let curCol = null

  for (const e of entries) {
    // Strip optional @{ ... } metadata
    let text = e.text
    let meta = {}
    const metaM = /@\{\s*([^}]+)\s*\}$/.exec(text)
    if (metaM) {
      text = text.slice(0, metaM.index).trim()
      for (const kv of metaM[1].split(',')) {
        const [k, ...v] = kv.split(':')
        if (k && v.length) meta[k.trim()] = _msUnquote(v.join(':').trim())
      }
    }
    const labelM = /^(?:[A-Za-z0-9_.-]+)?\[(.+)\]$/.exec(text)
    const title = _msUnquote(labelM ? labelM[1] : text)

    if (e.indent === colIndent) {
      curCol = { title, tasks: [] }
      columns.push(curCol)
    } else if (curCol) {
      curCol.tasks.push({ title, ...meta })
    }
  }
  if (!columns.length) return null
  return { type: 'kanban', label: `Kanban board (${columns.length} columns).`, columns }
}

export function parseBlockDiagram(lines) {
  let columns = 3
  const blocks = []
  const edges = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^end$/i.test(line) || /^style\b/i.test(line)) continue
    const colM = /^columns\s+(\d+)$/i.exec(line)
    if (colM) { columns = Math.max(1, Math.min(8, Number(colM[1]))); continue }
    if (/^block:/i.test(line)) continue

    // Edge statement: a --> b, a <-- b, a <--> b, a --- b, a -.-> b
    const edgeM = /^([A-Za-z0-9_.-]+)\s*(<-->|<-+\.+-*>|<--|<-+\.+-+|-->|-+\.+-*>|---|-+\.+-+)\s*([A-Za-z0-9_.-]+)$/.exec(line)
    if (edgeM) {
      const op = edgeM[2]
      const isBi = op.startsWith('<') && op.endsWith('>')
      const isRev = op.startsWith('<') && !op.endsWith('>')
      const isUndir = !op.startsWith('<') && !op.endsWith('>')
      edges.push({
        from: edgeM[1],
        to: edgeM[3],
        ...(op.includes('.') ? { fallback: true } : {}),
        ...(isBi ? { bidirectional: true } : {}),
        ...(isRev ? { reverse: true } : {}),
        ...(isUndir ? { undirected: true } : {}),
      })
      continue
    }

    // Tokenize one line of blocks: `a["Label"]:2 space b("Other")`
    const tokenRe = /space(?::(\d+))?|([A-Za-z0-9_.-]+)(?:\["([^"]+)"\]|\[([^\]]+)\]|\("([^"]+)"\)|\(([^)]+)\))?(?::(\d+))?/g
    let tm
    while ((tm = tokenRe.exec(line)) !== null) {
      if (tm[0].startsWith('space')) {
        blocks.push({ space: true, span: Number(tm[1]) || 1 })
      } else if (tm[2]) {
        const title = tm[3] || tm[4] || tm[5] || tm[6] || tm[2]
        blocks.push({ id: tm[2], title: _msUnquote(title), span: Number(tm[7]) || 1 })
      }
    }
  }
  if (!blocks.some((b) => !b.space)) return null
  return { type: 'block', label: `Block diagram (${columns} columns).`, columns, blocks, edges }
}

export function parseArchitecture(lines) {
  const groups = []
  const nodesMap = new Map()
  const edges = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^group\s+([A-Za-z0-9_.-]+)(?:\([^)]*\))?(?:\[([^\]]+)\])?/i.exec(line)
    if (m) {
      groups.push({ id: m[1], title: _msUnquote(m[2] || m[1]) })
      continue
    }
    m = /^service\s+([A-Za-z0-9_.-]+)(?:\(([^)]*)\))?(?:\[([^\]]+)\])?(?:\s+in\s+([A-Za-z0-9_.-]+))?/i.exec(line)
    if (m) {
      nodesMap.set(m[1], {
        id: m[1],
        title: _msUnquote(m[3] || m[1]),
        ...(m[2] ? { note: m[2].trim() } : {}),
        ...(m[4] ? { group: m[4] } : {}),
      })
      continue
    }
    m = /^junction\s+([A-Za-z0-9_.-]+)(?:\s+in\s+([A-Za-z0-9_.-]+))?/i.exec(line)
    if (m) {
      nodesMap.set(m[1], { id: m[1], title: m[1], ...(m[2] ? { group: m[2] } : {}) })
      continue
    }
    m = /^([A-Za-z0-9_.-]+)(?:\s*:\s*[TBLR])?\s*(<--|<-->|-->|--)\s*(?:[TBLR]\s*:\s*)?([A-Za-z0-9_.-]+)/i.exec(line)
    if (m) {
      const from = m[1]
      const op = m[2]
      const to = m[3]
      if (!nodesMap.has(from)) nodesMap.set(from, { id: from, title: from })
      if (!nodesMap.has(to)) nodesMap.set(to, { id: to, title: to })
      edges.push({
        from: op === '<--' ? to : from,
        to: op === '<--' ? from : to,
        ...(op === '<-->' ? { bidirectional: true } : {}),
        ...(op === '--' ? { undirected: true } : {}),
      })
    }
  }
  const nodes = [...nodesMap.values()]
  if (nodes.length < 2) return null
  return { type: 'graph', direction: 'LR', label: `Architecture (${nodes.length} services).`, nodes, edges, ...(groups.length ? { groups } : {}) }
}

function splitArgs(raw) {
  const out = []
  let cur = ''
  let q = null
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (q) {
      if (ch === q) q = null
      else cur += ch
      continue
    }
    if (ch === '"' || ch === "'") { q = ch; continue }
    if (ch === ',') { out.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

export function parseC4(lines, kind) {
  const nodesMap = new Map()
  const edges = []
  const groups = []
  const groupStack = []
  let title = ''

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^Update(?:Layout|Element|Rel)/i.test(line)) continue
    const tm = /^title\s+(.+)$/i.exec(line)
    if (tm) { title = _msUnquote(tm[1]); continue }
    if (line === '}') { if (groupStack.length) groupStack.pop(); continue }

    const bM = /^(?:Boundary|System_Boundary|Container_Boundary|Enterprise_Boundary|Deployment_Node|Node)\s*\(([^)]+)\)\s*\{?$/i.exec(line)
    if (bM) {
      const args = splitArgs(bM[1])
      const grp = { id: args[0] || `b-${groups.length + 1}`, title: args[1] || args[0] || 'Boundary' }
      groups.push(grp)
      groupStack.push(grp)
      continue
    }

    const elemM = /^(Person(?:_Ext)?|System(?:Db|Queue)?(?:_Ext)?|Container(?:Db|Queue)?(?:_Ext)?|Component(?:Db|Queue)?(?:_Ext)?)\s*\(([^)]+)\)$/i.exec(line)
    if (elemM) {
      const args = splitArgs(elemM[2])
      if (args[0]) {
        const isExt = /_Ext$/i.test(elemM[1])
        nodesMap.set(args[0], {
          id: args[0],
          title: args[1] || args[0],
          note: args[2] || elemM[1],
          ...(isExt ? { fallback: true } : {}),
          ...(groupStack.length ? { group: groupStack[groupStack.length - 1].id } : {}),
        })
      }
      continue
    }

    const relM = /^(Bi)?Rel(?:_[UDLR]|_Back)?\s*\(([^)]+)\)$/i.exec(line)
    if (relM) {
      const args = splitArgs(relM[2])
      if (args[0] && args[1]) {
        edges.push({
          from: args[0],
          to: args[1],
          ...(args[2] ? { label: args[2] } : {}),
          ...(relM[1] ? { bidirectional: true } : {}),
        })
      }
    }
  }
  const nodes = [...nodesMap.values()]
  if (nodes.length < 2) return null
  return { type: 'graph', direction: 'TB', label: title || `${kind} (${nodes.length} elements).`, ...(title ? { eyebrow: title } : {}), nodes, edges, ...(groups.length ? { groups } : {}) }
}

export function parseRequirement(lines) {
  const nodesMap = new Map()
  const edges = []
  let cur = null

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    if (cur) {
      if (line === '}') { cur = null; continue }
      const kv = /^([a-zA-Z]+)\s*:\s*(.+)$/.exec(line)
      if (kv) {
        const k = kv[1].toLowerCase()
        const v = _msUnquote(kv[2])
        if (k === 'text' || k === 'docref') cur.note = v
        else if (k === 'risk' && /high/i.test(v)) cur.highlight = true
      }
      continue
    }
    const blkM = /^(requirement|functionalRequirement|interfaceRequirement|performanceRequirement|physicalRequirement|designConstraint|element)\s+(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*\{$/i.exec(line)
    if (blkM) {
      const name = blkM[2] || blkM[3]
      cur = { id: name, title: name, note: blkM[1] }
      nodesMap.set(cur.id, cur)
      continue
    }
    const relM = /^(?:(?:functionalRequirement|interfaceRequirement|performanceRequirement|physicalRequirement|designConstraint|requirement|element)\s+)?(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*-\s*([a-zA-Z]+)\s*->\s*(?:(?:functionalRequirement|interfaceRequirement|performanceRequirement|physicalRequirement|designConstraint|requirement|element)\s+)?(?:"([^"]+)"|([A-Za-z0-9_.-]+))$/i.exec(line)
    if (relM) {
      const from = relM[1] || relM[2]
      const to = relM[4] || relM[5]
      if (!nodesMap.has(from)) nodesMap.set(from, { id: from, title: from })
      if (!nodesMap.has(to)) nodesMap.set(to, { id: to, title: to })
      edges.push({ from, to, label: relM[3] })
    }
  }
  const nodes = [...nodesMap.values()]
  if (nodes.length < 2) return null
  return { type: 'graph', direction: 'LR', label: `Requirement diagram (${nodes.length} items).`, nodes, edges }
}
