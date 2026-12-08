import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compileDiagram } from '../src/index.js'

const texts = (scene) => scene.shapes.filter((s) => s.kind === 'text').map((s) => s.text)

// The docs, playground template and the Python Mermaid importer write
// xCategories / yRange / xLabel / yLabel; the layout must read them too.
test('xychart reads the documented field names (xCategories, yRange, xLabel, yLabel)', () => {
  const scene = compileDiagram({
    type: 'xychart', label: 'l',
    xCategories: ['Jan', 'Feb', 'Mar'], yRange: [0, 200], xLabel: 'Month', yLabel: 'Downloads',
    series: [{ kind: 'bar', values: [42, 68, 91] }],
  })
  const t = texts(scene)
  for (const want of ['Jan', 'Feb', 'Mar', 'Month', 'Downloads', '200']) assert.ok(t.includes(want), `missing ${want}: ${t}`)
  assert.ok(!t.includes('1'), 'fell back to numbered categories')
})

test('xychart keeps reading xLabels / yMin / yMax', () => {
  const t = texts(compileDiagram({
    type: 'xychart', label: 'l', xLabels: ['A', 'B'], yMin: 0, yMax: 40,
    series: [{ kind: 'bar', values: [1, 2] }],
  }))
  assert.ok(t.includes('A') && t.includes('40'))
})

test('xychart draws a legend when two or more series have titles', () => {
  const scene = compileDiagram({
    type: 'xychart', label: 'l', xCategories: ['A', 'B'],
    series: [{ kind: 'bar', title: 'Plain', values: [19, 7] }, { kind: 'bar', title: 'Tuned', values: [0, 1] }],
  })
  const t = texts(scene)
  assert.ok(t.includes('Plain') && t.includes('Tuned'), `no legend: ${t}`)
  const one = texts(compileDiagram({ type: 'xychart', label: 'l', series: [{ kind: 'bar', title: 'Only', values: [1] }] }))
  assert.ok(!one.includes('Only'), 'a single series needs no legend')
})
