/**
 * Zero-dependency diagram validator for CI and CLI (`aidiagram-js validate`).
 * Scans Markdown/MDX fenced diagram blocks plus standalone YAML/JSON/Mermaid specs.
 */
import fs from 'node:fs'
import path from 'node:path'
import './layouts/index.js'
import { parseVisualSpec } from './parser.js'
import { compileVisual } from './registry.js'

const IGNORED_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '.venv', 'venv',
  '.next', '.astro', '.nuxt', '.svelte-kit', 'coverage', '__pycache__',
])

const IGNORED_FILES = new Set([
  'package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock',
  'tsconfig.json', 'jsconfig.json', 'diagram.schema.json', 'mermaid-fixtures.json',
])

const MARKDOWN_EXTS = new Set(['.md', '.mdx'])
const SPEC_EXTS = new Set(['.yaml', '.yml', '.json', '.mmd', '.mermaid'])

/** Extract fenced code blocks matching target languages from Markdown/MDX text. */
export function extractFencedBlocks(markdown, langs = ['diagram', 'praisonai-diagram']) {
  const langSet = new Set(langs.map((l) => l.toLowerCase()))
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let inFence = false
  let fenceChar = ''
  let fenceLen = 0
  let fenceLang = ''
  let startLine = 0
  let buf = []

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i]
    if (!inFence) {
      const m = /^[ \t]*(`{3,}|~{3,})\s*([^\s`~]*)/.exec(ln)
      if (m) {
        inFence = true
        fenceChar = m[1][0]
        fenceLen = m[1].length
        fenceLang = (m[2] || '').toLowerCase()
        startLine = i + 1
        buf = []
      }
    } else {
      const closeRe = new RegExp(`^[ \\t]*${fenceChar}{${fenceLen},}[ \\t]*$`)
      if (closeRe.test(ln)) {
        if (langSet.has(fenceLang)) {
          blocks.push({ lang: fenceLang, line: startLine, value: buf.join('\n') })
        }
        inFence = false
        buf = []
      } else {
        buf.push(ln)
      }
    }
  }
  return blocks
}

export function validateDiagramSource(source, { file = '<input>', line = 1, lang = 'diagram', strictMermaid = false } = {}) {
  const parsed = parseVisualSpec(source)
  if (!parsed.ok) {
    if (parsed.fallback === 'mermaid' && !strictMermaid) {
      return {
        ok: true,
        warning: { file, line, lang, message: parsed.error },
      }
    }
    return {
      ok: false,
      error: { file, line, lang, message: parsed.error },
    }
  }
  try {
    compileVisual(parsed.spec)
    return { ok: true, type: parsed.spec.type }
  } catch (err) {
    return {
      ok: false,
      error: { file, line, lang, message: err instanceof Error ? err.message : String(err) },
    }
  }
}

function collectFiles(targetPath, explicitFile = false, out = []) {
  const abs = path.resolve(targetPath)
  if (!fs.existsSync(abs)) {
    throw new Error(`Path not found: ${targetPath}`)
  }
  const stat = fs.statSync(abs)
  if (stat.isFile()) {
    out.push({ path: abs, explicit: explicitFile })
    return out
  }
  if (stat.isDirectory()) {
    const entries = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    for (const ent of entries) {
      if (ent.isDirectory()) {
        if (IGNORED_DIRS.has(ent.name)) continue
        collectFiles(path.join(abs, ent.name), false, out)
      } else if (ent.isFile()) {
        if (IGNORED_FILES.has(ent.name)) continue
        const ext = path.extname(ent.name).toLowerCase()
        if (MARKDOWN_EXTS.has(ext) || SPEC_EXTS.has(ext)) {
          out.push({ path: path.join(abs, ent.name), explicit: false })
        }
      }
    }
  }
  return out
}

export function validatePaths(inputPaths, options = {}) {
  const { includeMermaid = false, strictMermaid = false } = options
  const list = Array.isArray(inputPaths) ? inputPaths : [inputPaths]
  const files = []
  for (const p of list) {
    collectFiles(p, true, files)
  }

  const langs = includeMermaid ? ['diagram', 'praisonai-diagram', 'mermaid'] : ['diagram', 'praisonai-diagram']
  const errors = []
  const warnings = []
  let filesChecked = 0
  let diagramsChecked = 0

  for (const entry of files) {
    const ext = path.extname(entry.path).toLowerCase()
    const content = fs.readFileSync(entry.path, 'utf8')
    if (MARKDOWN_EXTS.has(ext)) {
      const blocks = extractFencedBlocks(content, langs)
      if (blocks.length > 0) filesChecked++
      for (const blk of blocks) {
        diagramsChecked++
        const res = validateDiagramSource(blk.value, {
          file: entry.path,
          line: blk.line,
          lang: blk.lang,
          strictMermaid,
        })
        if (!res.ok && res.error) errors.push(res.error)
        if (res.warning) warnings.push(res.warning)
      }
    } else if (SPEC_EXTS.has(ext) || entry.explicit) {
      filesChecked++
      diagramsChecked++
      const lang = ext === '.mmd' || ext === '.mermaid' ? 'mermaid' : ext.slice(1) || 'diagram'
      const res = validateDiagramSource(content, {
        file: entry.path,
        line: 1,
        lang,
        strictMermaid,
      })
      if (!res.ok && res.error) errors.push(res.error)
      if (res.warning) warnings.push(res.warning)
    }
  }

  return {
    ok: errors.length === 0,
    filesChecked,
    diagramsChecked,
    errors,
    warnings,
  }
}
