import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

import { compileDiagram, listLayouts, parseDiagramSpec, sceneToSvg } from '../src/index.js'
import {
  MAX_HASH_CHARS,
  MAX_SOURCE_BYTES,
  decodeShareHash,
  encodeShareHash,
  validateState,
} from '../playground/share.js'
import { MERMAID_TEMPLATES, PLAYGROUND_TEMPLATES, YAML_TEMPLATES } from '../playground/templates.js'
import { specToYaml } from '../playground/yamlExport.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const playgroundDir = path.resolve(__dirname, '../playground')

test('playground share URL round-trips compressed (#z= / #v=) and fallback (#b=) links', async () => {
  const input = {
    code: 'flowchart LR\n  A[Start] --> B[End]',
    theme: 'dark',
    accent: 'indigo',
    frame: 'minimal',
  }
  const encEdit = await encodeShareHash(input, { viewOnly: false })
  assert.equal(encEdit.ok, true)
  assert.ok(encEdit.hash.startsWith('#z='))

  const decEdit = await decodeShareHash(encEdit.hash)
  assert.equal(decEdit.ok, true)
  assert.equal(decEdit.viewOnly, false)
  assert.equal(decEdit.state.code, input.code)
  assert.equal(decEdit.state.theme, 'dark')
  assert.equal(decEdit.state.accent, 'indigo')
  assert.equal(decEdit.state.frame, 'minimal')

  const encView = await encodeShareHash(input, { viewOnly: true })
  assert.equal(encView.ok, true)
  assert.ok(encView.hash.startsWith('#v='))
  const decView = await decodeShareHash(encView.hash)
  assert.equal(decView.ok, true)
  assert.equal(decView.viewOnly, true)
})

test('playground share decoder blocks zip-bombs, oversized inputs, prototype pollution, and invalid enums', async () => {
  // 1. Zip bomb: 200 KB of repeated 'A' compresses to <300 bytes in deflate-raw
  const hugeJson = JSON.stringify({ code: `flowchart LR\n  A["${'A'.repeat(200_000)}"] --> B` })
  const deflated = zlib.deflateRawSync(Buffer.from(hugeJson, 'utf8'))
  assert.ok(deflated.byteLength < 1000, 'zip bomb fixture should be tiny when compressed')
  const bombB64 = deflated.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const bombRes = await decodeShareHash(`#z=${bombB64}`)
  assert.equal(bombRes.ok, false, 'zip bomb MUST be rejected during streaming decompression')

  // 2. Oversized source (> 32 KiB)
  const overRes = await encodeShareHash({ code: 'A'.repeat(MAX_SOURCE_BYTES + 10) })
  assert.equal(overRes.ok, false)

  // 3. Oversized hash (> 24 KiB)
  const longHashRes = await decodeShareHash(`#b=${'A'.repeat(MAX_HASH_CHARS + 10)}`)
  assert.equal(longHashRes.ok, false)

  // 4. Prototype pollution payloads via JSON
  const protoJson = '{"__proto__":{"polluted":true},"code":"flowchart LR\\n A-->B"}'
  const protoB64 = Buffer.from(protoJson, 'utf8').toString('base64url')
  const protoRes = await decodeShareHash(`#b=${protoB64}`)
  assert.equal(({}).polluted, undefined, 'Object.prototype must never be polluted')
  assert.equal(protoRes.ok, true, 'forbidden keys stripped cleanly via reviver')

  // 5. Direct validateState rejects __proto__ / constructor keys and normalizes invalid enums
  const badObj = Object.defineProperty({ code: 'flowchart LR\n A-->B' }, 'constructor', { value: {}, enumerable: true })
  assert.equal(validateState(badObj).ok, false)
  const enumNorm = validateState({
    code: 'flowchart LR\n A-->B',
    theme: 'dark" onload="alert(1)',
    accent: 'javascript:alert(1)',
    frame: '<script>alert(1)</script>',
  })
  assert.equal(enumNorm.ok, true)
  assert.equal(enumNorm.state.theme, 'auto')
  assert.equal(enumNorm.state.accent, 'amber')
  assert.equal(enumNorm.state.frame, 'card')
})

test('all 55 YAML + Mermaid playground starter templates parse, compile, and cover 100% of built-in layouts', () => {
  assert.ok(YAML_TEMPLATES.length >= 28)
  assert.ok(MERMAID_TEMPLATES.length >= 27)
  const yamlTypes = new Set()
  for (const tpl of PLAYGROUND_TEMPLATES) {
    const parsed = parseDiagramSpec(tpl.code)
    assert.equal(parsed.ok, true, `Template ${tpl.id} failed to parse: ${parsed.error}`)
    if (tpl.mode === 'yaml') yamlTypes.add(parsed.spec.type)
    const scene = compileDiagram(parsed.spec)
    assert.ok(scene.nodes.length >= 1, `Template ${tpl.id} rendered 0 nodes`)
    for (const mode of ['light', 'dark']) {
      const svg = sceneToSvg(scene, mode)
      assert.ok(svg.startsWith('<svg '), `Template ${tpl.id} valid SVG`)
      assert.ok(!/<script\b/i.test(svg), `Template ${tpl.id} SVG must not contain <script>`)
      assert.ok(!/<foreignObject\b/i.test(svg), `Template ${tpl.id} SVG must not contain <foreignObject>`)
      assert.ok(!/\son[a-z]+\s*=/i.test(svg), `Template ${tpl.id} SVG must not contain inline event handlers`)
    }
  }
  const missingLayouts = listLayouts().filter((l) => !yamlTypes.has(l))
  assert.deepEqual(missingLayouts, [], `YAML_TEMPLATES must cover every registered layout; missing: ${missingLayouts.join(', ')}`)
})

test('specToYaml round-trips ALL 27 Mermaid templates into native PraisonAI YAML with exact node/edge/shape parity', () => {
  for (const tpl of MERMAID_TEMPLATES) {
    const fromMmd = parseDiagramSpec(tpl.code)
    assert.equal(fromMmd.ok, true, `${tpl.id}: Mermaid failed to parse`)
    const yaml = specToYaml(fromMmd.spec)
    assert.ok(yaml.startsWith('type: '), `${tpl.id}: YAML must start with type:`)
    const fromYaml = parseDiagramSpec(yaml)
    assert.equal(fromYaml.ok, true, `${tpl.id}: converted YAML failed to parse: ${fromYaml.error}\n${yaml}`)
    assert.equal(fromYaml.spec.type, fromMmd.spec.type)
    const s1 = compileDiagram(fromMmd.spec)
    const s2 = compileDiagram(fromYaml.spec)
    assert.equal(s2.nodes.length, s1.nodes.length, `${tpl.id}: node count mismatch`)
    assert.equal(s2.edges.length, s1.edges.length, `${tpl.id}: edge count mismatch`)
    assert.equal(s2.shapes.length, s1.shapes.length, `${tpl.id}: shape count mismatch`)
  }
})

test('playground source files contain zero dangerous DOM sinks, inline scripts, or outbound fetch calls', () => {
  const jsFiles = ['app.js', 'share.js', 'templates.js', 'yamlExport.js']
  const forbiddenJs = [
    /\binnerHTML\b/,
    /\bouterHTML\b/,
    /\bdocument\.write\b/,
    /\binsertAdjacentHTML\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
  ]
  for (const f of jsFiles) {
    const src = fs.readFileSync(path.join(playgroundDir, f), 'utf8')
    for (const re of forbiddenJs) {
      assert.ok(!re.test(src), `${f} must not match forbidden pattern ${re}`)
    }
  }

  const html = fs.readFileSync(path.join(playgroundDir, 'index.html'), 'utf8')
  // Only external module script allowed; zero inline <script> bodies or on* handlers
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'index.html must not contain inline <script> tags')
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'index.html must not contain inline event handler attributes')
  assert.ok(!/https?:\/\/[^"']*cdn|unpkg|jsdelivr/i.test(html), 'index.html must not load external CDN scripts/styles')
})
