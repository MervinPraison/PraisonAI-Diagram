#!/usr/bin/env node
/**
 * Build a self-contained, zero-CDN static bundle of the PraisonAI Diagram Live Playground
 * into `web/playground/dist/` ready for static Nginx hosting (e.g. https://praison.ai/diagram/).
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const webDir = path.resolve(__dirname, '..')
const srcDir = path.join(webDir, 'playground')
const outDir = path.join(srcDir, 'dist')

const esbuildCandidates = [
  path.join(webDir, 'node_modules', '.bin', 'esbuild'),
  '/Users/praison/praisonai-diagram-wp/node_modules/.bin/esbuild',
  '/Users/praison/PraisonAIUI/src/frontend/node_modules/.bin/esbuild',
]
const esbuildBin = esbuildCandidates.find((p) => fs.existsSync(p))
if (!esbuildBin) {
  console.error('Could not find esbuild binary in known locations.')
  process.exit(1)
}

fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

// 1. Bundle aidiagram-js ESM runtime with zero external dependencies
execFileSync(
  esbuildBin,
  [
    path.join(webDir, 'src', 'index.js'),
    '--bundle',
    '--format=esm',
    '--minify',
    '--target=es2022',
    `--outfile=${path.join(outDir, 'aidiagram.min.js')}`,
  ],
  { stdio: 'inherit' },
)

// 2. Copy static playground files (no inline scripts, strict CSP compatible)
for (const file of ['index.html', 'app.css', 'app.js', 'share.js', 'templates.js', 'yamlExport.js']) {
  fs.copyFileSync(path.join(srcDir, file), path.join(outDir, file))
}

const files = fs.readdirSync(outDir)
const totalBytes = files.reduce((sum, f) => sum + fs.statSync(path.join(outDir, f)).size, 0)
console.log(`Built playground static bundle in ${outDir} (${files.length} files, ${(totalBytes / 1024).toFixed(1)} KB total)`)
