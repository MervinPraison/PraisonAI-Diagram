/**
 * Mermaid chart & schedule importers:
 * pie, xychart-beta, gantt, journey, quadrantChart, packet-beta, radar-beta,
 * treemap-beta, sankey-beta, venn-beta.
 */

import { cleanMermaidLabel } from './mermaidText.js'

const _mcUnquote = cleanMermaidLabel

export function parsePie(lines, headerRest) {
  let showData = /\bshowData\b/i.test(headerRest)
  let title = ''
  const titleInHeader = /\btitle\s+(.+)$/i.exec(headerRest)
  if (titleInHeader) title = _mcUnquote(titleInHeader[1])

  const slices = []
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    if (/^showData$/i.test(line)) { showData = true; continue }
    const tm = /^title\s+(.+)$/i.exec(line)
    if (tm) { title = _mcUnquote(tm[1]); continue }
    const sm = /^"([^"]+)"\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*$/.exec(line) || /^([^:]+)\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*$/.exec(line)
    if (sm) {
      const val = Number(sm[2])
      if (Number.isFinite(val) && val > 0) slices.push({ title: _mcUnquote(sm[1]), value: val })
    }
  }
  if (slices.length < 1) return null
  return { type: 'pie', label: title || `Pie chart with ${slices.length} slices.`, ...(title ? { title } : {}), showData, slices }
}

function parseNumberList(raw) {
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n))
}

function parseLabelList(raw) {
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
    if (ch === ',') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

export function parseXyChart(lines) {
  let title = ''
  let xTitle = ''
  let yTitle = ''
  let xLabels = []
  let yMin
  let yMax
  const series = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }

    m = /^x-axis\s+(?:"([^"]+)"\s+)?\[([^\]]+)\]/i.exec(line)
    if (m) {
      if (m[1]) xTitle = m[1]
      xLabels = parseLabelList(m[2])
      continue
    }
    m = /^x-axis\s+(?:"([^"]+)"\s+)?([+-]?\d+(?:\.\d+)?)\s*-->\s*([+-]?\d+(?:\.\d+)?)/i.exec(line)
    if (m) {
      if (m[1]) xTitle = m[1]
      continue
    }
    m = /^y-axis\s+(?:"([^"]+)"\s+)?([+-]?\d+(?:\.\d+)?)\s*-->\s*([+-]?\d+(?:\.\d+)?)/i.exec(line)
    if (m) {
      if (m[1]) yTitle = m[1]
      yMin = Number(m[2])
      yMax = Number(m[3])
      continue
    }
    m = /^y-axis\s+"([^"]+)"$/i.exec(line)
    if (m) { yTitle = m[1]; continue }

    m = /^(bar|line)\s+(?:"([^"]+)"\s+)?\[([^\]]+)\]/i.exec(line)
    if (m) {
      const vals = parseNumberList(m[3])
      if (vals.length) series.push({ kind: m[1].toLowerCase(), title: m[2] || '', values: vals })
    }
  }
  if (series.length < 1) return null
  return {
    type: 'xychart',
    label: title || 'XY Chart',
    ...(title ? { title } : {}),
    ...(xTitle ? { xTitle } : {}),
    ...(yTitle ? { yTitle } : {}),
    ...(xLabels.length ? { xLabels } : {}),
    ...(yMin !== undefined ? { yMin } : {}),
    ...(yMax !== undefined ? { yMax } : {}),
    series,
  }
}

function parseDateDays(token) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(token.trim())
  if (!m) return null
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000)
}

function parseDurationDays(token) {
  const m = /^(\d+(?:\.\d+)?)\s*(d|w|h|m|y)?$/i.exec(token.trim())
  if (!m) return null
  const n = Number(m[1])
  const u = (m[2] || 'd').toLowerCase()
  if (u === 'w') return n * 7
  if (u === 'y') return n * 365
  if (u === 'h') return Math.max(0.5, n / 24)
  return n
}

export function parseGantt(lines) {
  let title = ''
  let section = ''
  const rawTasks = []
  let baseEpoch = null
  let lastEnd = 0
  const endById = new Map()

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    if (/^(?:dateFormat|axisFormat|excludes|includes|todayMarker|tickInterval|weekday)\b/i.test(line)) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }
    m = /^section\s+(.+)$/i.exec(line)
    if (m) { section = _mcUnquote(m[1]); continue }

    const colon = line.indexOf(':')
    if (colon < 1) continue
    const taskTitle = line.slice(0, colon).trim()
    const parts = line.slice(colon + 1).split(',').map((s) => s.trim()).filter(Boolean)
    if (!taskTitle || !parts.length) continue

    let status = ''
    let milestone = false
    let id = `t${rawTasks.length + 1}`
    let start = null
    let duration = null
    let dateLabel = ''

    for (const p of parts) {
      if (/^(?:done|active|crit)$/i.test(p)) { status = p.toLowerCase(); continue }
      if (/^milestone$/i.test(p)) { milestone = true; duration = 0; continue }
      const afterM = /^after\s+([A-Za-z0-9_.-]+)$/i.exec(p)
      if (afterM) {
        start = endById.get(afterM[1]) ?? lastEnd
        continue
      }
      const dt = parseDateDays(p)
      if (dt !== null) {
        if (baseEpoch === null) baseEpoch = dt
        if (start === null) { start = dt - baseEpoch; dateLabel = p }
        else duration = Math.max(1, dt - baseEpoch - start)
        continue
      }
      const dur = parseDurationDays(p)
      if (dur !== null && p.match(/[dwhmy]$/i)) {
        duration = dur
        dateLabel = p
        continue
      }
      if (/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(p)) {
        id = p
      }
    }

    if (start === null) start = lastEnd
    if (duration === null) duration = milestone ? 0 : 3
    lastEnd = start + duration
    endById.set(id, lastEnd)
    rawTasks.push({ id, title: taskTitle, section, start, duration, status, milestone, dateLabel })
  }

  if (rawTasks.length < 1) return null
  const minStart = Math.min(...rawTasks.map((t) => t.start))
  if (minStart < 0) rawTasks.forEach((t) => { t.start -= minStart })
  return {
    type: 'gantt',
    label: title || `Gantt schedule with ${rawTasks.length} tasks.`,
    ...(title ? { title } : {}),
    tasks: rawTasks,
  }
}

export function parseJourney(lines) {
  let title = ''
  let section = ''
  const steps = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }
    m = /^section\s+(.+)$/i.exec(line)
    if (m) { section = _mcUnquote(m[1]); continue }
    const parts = line.split(':')
    if (parts.length >= 2) {
      const stepTitle = parts[0].trim()
      const score = Number(parts[1].trim())
      const actors = parts.slice(2).join(':').split(',').map((s) => s.trim()).filter(Boolean)
      if (stepTitle && Number.isFinite(score)) {
        steps.push({ title: stepTitle, score: Math.max(1, Math.min(5, score)), actors, section })
      }
    }
  }
  if (steps.length < 1) return null
  return { type: 'journey', label: title || `User journey with ${steps.length} steps.`, ...(title ? { title } : {}), steps }
}

export function parseQuadrant(lines) {
  let title = ''
  let xLow = ''
  let xHigh = ''
  let yLow = ''
  let yHigh = ''
  let q1 = ''
  let q2 = ''
  let q3 = ''
  let q4 = ''
  const points = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }
    m = /^x-axis\s+(.+?)\s*-->\s*(.+)$/i.exec(line)
    if (m) { xLow = m[1].trim(); xHigh = m[2].trim(); continue }
    m = /^y-axis\s+(.+?)\s*-->\s*(.+)$/i.exec(line)
    if (m) { yLow = m[1].trim(); yHigh = m[2].trim(); continue }
    m = /^quadrant-([1-4])\s+(.+)$/i.exec(line)
    if (m) {
      const idx = Number(m[1])
      if (idx === 1) q1 = m[2].trim()
      else if (idx === 2) q2 = m[2].trim()
      else if (idx === 3) q3 = m[2].trim()
      else q4 = m[2].trim()
      continue
    }
    m = /^([^:]+)\s*:\s*\[\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\]/.exec(line)
    if (m) {
      points.push({ title: _mcUnquote(m[1]), x: Number(m[2]), y: Number(m[3]) })
    }
  }
  if (!points.length && !q1 && !q2) return null
  return {
    type: 'quadrant',
    label: title || 'Quadrant chart',
    ...(title ? { title } : {}),
    xLow, xHigh, yLow, yHigh, q1, q2, q3, q4,
    points,
  }
}

export function parsePacket(lines) {
  let title = ''
  const fields = []
  let cursor = 0

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }
    m = /^(\d+)\s*-\s*(\d+)\s*:\s*(.+)$/.exec(line)
    if (m) {
      const start = Number(m[1])
      const end = Number(m[2])
      fields.push({ start, end, title: _mcUnquote(m[3]) })
      cursor = end + 1
      continue
    }
    m = /^\+(\d+)\s*:\s*(.+)$/.exec(line)
    if (m) {
      const len = Math.max(1, Number(m[1]))
      fields.push({ start: cursor, end: cursor + len - 1, title: _mcUnquote(m[2]) })
      cursor += len
      continue
    }
    m = /^(\d+)\s*:\s*(.+)$/.exec(line)
    if (m) {
      const bit = Number(m[1])
      fields.push({ start: bit, end: bit, title: _mcUnquote(m[2]) })
      cursor = bit + 1
    }
  }
  if (fields.length < 1) return null
  return { type: 'packet', label: title || `Packet structure (${fields.length} fields).`, ...(title ? { title } : {}), fields }
}

export function parseRadar(lines) {
  let title = ''
  let max
  let min
  const axes = []
  const curves = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }
    m = /^max\s+([0-9.]+)$/i.exec(line)
    if (m) { max = Number(m[1]); continue }
    m = /^min\s+([0-9.]+)$/i.exec(line)
    if (m) { min = Number(m[1]); continue }

    if (/^axis\s+/i.test(line)) {
      const body = line.replace(/^axis\s+/i, '')
      const re = /([A-Za-z0-9_.-]+)(?:\s*\["([^"]+)"\]|\s*\[([^\]]+)\])?/g
      let am
      while ((am = re.exec(body)) !== null) {
        if (!am[1]) continue
        axes.push({ id: am[1], title: am[2] || am[3] || am[1] })
      }
      continue
    }

    if (/^curve\s+/i.test(line)) {
      const body = line.replace(/^curve\s+/i, '')
      const re = /([A-Za-z0-9_.-]+)(?:\s*\["([^"]+)"\]|\s*\[([^\]]+)\])?\s*\{([^}]+)\}/g
      let cm
      while ((cm = re.exec(body)) !== null) {
        const inner = cm[4].trim()
        let vals
        if (inner.includes(':')) {
          const kvMap = new Map()
          for (const part of inner.split(',')) {
            const kv = /^([A-Za-z0-9_.-]+)\s*:\s*(-?[0-9]+(?:\.[0-9]+)?)$/.exec(part.trim())
            if (kv) kvMap.set(kv[1], Number(kv[2]))
          }
          vals = axes.map((ax) => (kvMap.has(ax.id) ? kvMap.get(ax.id) : 0))
          if (!kvMap.size) vals = []
        } else {
          vals = parseNumberList(inner)
        }
        if (vals.length) curves.push({ id: cm[1], title: cm[2] || cm[3] || cm[1], values: vals })
      }
    }
  }
  if (axes.length < 3 || curves.length < 1) return null
  return {
    type: 'radar',
    label: title || `Radar chart (${axes.length} axes).`,
    ...(title ? { title } : {}),
    ...(max !== undefined ? { max } : {}),
    ...(min !== undefined ? { min } : {}),
    axes,
    curves,
  }
}

export function parseTreemap(lines) {
  let title = ''
  const entries = []
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith('%%')) continue
    const indent = raw.match(/^\s*/)[0].length
    const leafM = /^"([^"]+)"\s*:\s*([0-9]+(?:\.[0-9]+)?)$/.exec(trimmed) || /^([^:]+)\s*:\s*([0-9]+(?:\.[0-9]+)?)$/.exec(trimmed)
    if (leafM) {
      entries.push({ indent, title: _mcUnquote(leafM[1]), value: Number(leafM[2]), isLeaf: true })
    } else {
      entries.push({ indent, title: _mcUnquote(trimmed), value: 0, isLeaf: false })
    }
  }
  if (entries.length < 1) return null

  const minIndent = Math.min(...entries.map((e) => e.indent))
  let start = 0
  // If first entry is a single top-level root label (no value) and there are children below it, use it as title
  if (entries.length >= 2 && !entries[0].isLeaf && entries.slice(1).every((e) => e.indent > entries[0].indent)) {
    title = entries[0].title
    start = 1
  }
  const rest = entries.slice(start)
  const groupIndent = Math.min(...rest.map((e) => e.indent))
  const groups = []
  let curGroup = null
  for (const e of rest) {
    if (e.indent === groupIndent) {
      if (e.isLeaf) {
        curGroup = null
        groups.push({ title: e.title, value: e.value, children: [] })
      } else {
        curGroup = { title: e.title, value: 0, children: [] }
        groups.push(curGroup)
      }
    } else if (e.isLeaf) {
      if (!curGroup) {
        curGroup = { title: title || 'Items', value: 0, children: [] }
        groups.push(curGroup)
      }
      curGroup.children.push({ title: e.title, value: e.value })
    }
  }
  const validGroups = groups.filter((g) => g.value > 0 || g.children.length > 0)
  if (!validGroups.length) return null
  return { type: 'treemap', label: title || `Treemap (${validGroups.length} sections).`, ...(title ? { title } : {}), groups: validGroups }
}

export function parseSankey(lines) {
  const links = []
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    const parts = parseLabelList(line)
    if (parts.length >= 3) {
      const val = Number(parts[2])
      if (parts[0] && parts[1] && Number.isFinite(val) && val > 0) {
        links.push({ from: _mcUnquote(parts[0]), to: _mcUnquote(parts[1]), value: val })
      }
    }
  }
  if (links.length < 1) return null
  return { type: 'sankey', label: `Sankey flow with ${links.length} links.`, links }
}

export function parseVenn(lines) {
  let title = ''
  const sets = []
  const unions = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    let m = /^title\s+(.+)$/i.exec(line)
    if (m) { title = _mcUnquote(m[1]); continue }
    // Support both Mermaid v11 `set A["Alpha"]: 20` and `set A "Set A" [100, 100, 80]`
    m = /^set\s+([A-Za-z0-9_.-]+)(?:\s*\["([^"]+)"\]|\s*\[([^\]]+)\]|\s+"([^"]+)"(?:\s*\[([^\]]+)\])?)?(?:\s*:\s*([0-9.]+))?/i.exec(line)
    if (m) {
      const titleVal = m[2] || m[4] || m[3] || m[1]
      let sizeVal = m[6] ? Number(m[6]) : undefined
      if (!sizeVal && m[5]) {
        const nums = m[5].split(',').map((n) => Number(n.trim())).filter((n) => Number.isFinite(n) && n > 0)
        if (nums.length) sizeVal = nums[nums.length - 1]
      }
      sets.push({ id: m[1], title: _mcUnquote(titleVal), ...(sizeVal ? { size: sizeVal } : {}) })
      continue
    }
    // Support both `union A,B["Both"]: 5` and `intersection A B "A & B" [50]`
    m = /^(?:union|intersection)\s+([A-Za-z0-9_,.\s-]+?)(?:\s*\["([^"]+)"\]|\s*\[([^\]]+)\]|\s+"([^"]+)"(?:\s*\[([^\]]+)\])?)?(?:\s*:\s*([0-9.]+))?$/i.exec(line)
    if (m) {
      const ids = m[1].split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)
      const titleVal = m[2] || m[4] || m[3] || ''
      let sizeVal = m[6] ? Number(m[6]) : undefined
      if (!sizeVal && m[5]) {
        const nums = m[5].split(',').map((n) => Number(n.trim())).filter((n) => Number.isFinite(n) && n > 0)
        if (nums.length) sizeVal = nums[nums.length - 1]
      }
      if (ids.length >= 2) {
        unions.push({ sets: ids, title: _mcUnquote(titleVal), ...(sizeVal ? { size: sizeVal } : {}) })
      }
    }
  }
  if (sets.length < 2) return null
  return { type: 'venn', label: title || `Venn diagram (${sets.length} sets).`, ...(title ? { title } : {}), sets, unions }
}
