#!/usr/bin/env node
/**
 * Zero-dependency CLI for `aidiagram-js`:
 *
 *   aidiagram-js svg <file.mmd|file.yaml> [--out-dir docs/images] [--name slug] [--link-url URL] [--readme-snippet]
 *   aidiagram-js readme <README.md> [--out-dir docs/images] [--play-base https://diagram.praison.ai/play/]
 *
 * Generates GitHub-README-compatible light + dark animated SVGs (CSS + SMIL,
 * reduced-motion safe) and `<picture>` markup with optional clickable links to
 * the interactive walkthrough viewer.
 */
import fs from 'node:fs'
import path from 'node:path'
import { compileDiagram, parseDiagramSpec, sceneToSvg } from '../src/index.js'

function encodeShareSpec(source) {
  return Buffer.from(source, 'utf8').toString('base64url')
}

export function buildReadmePicture({ lightPath, darkPath, alt, width, linkUrl }) {
  const escAlt = String(alt || 'Animated diagram').replaceAll('"', '&quot;')
  const pic = [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="${darkPath}" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="${lightPath}" />`,
    `  <img alt="${escAlt}" src="${lightPath}" width="${width}" />`,
    '</picture>',
  ].join('\n')
  if (!linkUrl) return pic
  return `<a href="${linkUrl}" title="Open interactive walkthrough">\n${pic}\n</a>`
}

export function renderSvgPair(source, outDir, name) {
  const parsed = parseDiagramSpec(source)
  if (!parsed.ok) throw new Error(parsed.error)
  const scene = compileDiagram(parsed.spec)
  fs.mkdirSync(outDir, { recursive: true })
  const lightFile = path.join(outDir, `${name}-light.svg`)
  const darkFile = path.join(outDir, `${name}-dark.svg`)
  fs.writeFileSync(lightFile, sceneToSvg(scene, 'light'), 'utf8')
  fs.writeFileSync(darkFile, sceneToSvg(scene, 'dark'), 'utf8')
  return { scene, lightFile, darkFile }
}

/**
 * Sync `<!-- aidiagram:start id="slug" --> ... <!-- aidiagram:end -->` blocks in a Markdown file.
 * Reads the first ```mermaid / ```diagram / ```yaml fence inside each block (or from `src="path"`),
 * renders `<slug>-light.svg` + `<slug>-dark.svg`, and updates the `<picture>` snippet in place.
 */
export function syncReadmeFile(readmePath, { outDir = 'docs/images', playBase = 'https://diagram.praison.ai/play/' } = {}) {
  const absReadme = path.resolve(readmePath)
  const readmeDir = path.dirname(absReadme)
  const absOut = path.resolve(readmeDir, outDir)
  const content = fs.readFileSync(absReadme, 'utf8')
  const blockRe = /(<!--\s*aidiagram:start\s+([^>]+?)\s*-->)([\s\S]*?)(<!--\s*aidiagram:end\s*-->)/g
  let updatedCount = 0

  const next = content.replace(blockRe, (full, openTag, attrStr, inner, closeTag) => {
    const idM = /\bid=["']([a-zA-Z0-9_-]+)["']/.exec(attrStr)
    if (!idM) return full
    const id = idM[1]
    const srcM = /\bsrc=["']([^"']+)["']/.exec(attrStr)
    const linkM = /\blink=["']([^"']+)["']/.exec(attrStr)
    const noLink = /\bno-link\b/.test(attrStr)

    let specText = ''
    let detailsBlock = ''
    if (srcM) {
      specText = fs.readFileSync(path.resolve(readmeDir, srcM[1]), 'utf8').trim()
    } else {
      const fenceM = /```(?:mermaid|diagram|visual|yaml)\r?\n([\s\S]*?)```/.exec(inner)
      if (!fenceM) return full
      specText = fenceM[1].trim()
      const detM = /<details>[\s\S]*?<\/details>/.exec(inner)
      if (detM) detailsBlock = detM[0]
      else {
        detailsBlock = `<details>\n<summary>View diagram source</summary>\n\n\`\`\`${fenceM[0].slice(3).split(/\r?\n/)[0]}\n${specText}\n\`\`\`\n</details>`
      }
    }

    const { scene, lightFile, darkFile } = renderSvgPair(specText, absOut, id)
    const relLight = './' + path.relative(readmeDir, lightFile).split(path.sep).join('/')
    const relDark = './' + path.relative(readmeDir, darkFile).split(path.sep).join('/')
    const linkUrl = noLink
      ? undefined
      : linkM
        ? linkM[1]
        : `${playBase}#spec=${encodeShareSpec(specText)}`
    const pic = buildReadmePicture({
      lightPath: relLight,
      darkPath: relDark,
      alt: scene.label,
      width: scene.width,
      linkUrl,
    })
    updatedCount++
    const parts = ['', pic]
    if (linkUrl) parts.push(`<sub><a href="${linkUrl}">▶ Open interactive walkthrough</a></sub>`)
    if (detailsBlock) parts.push('', detailsBlock)
    parts.push('')
    return `${openTag}\n${parts.join('\n')}${closeTag}`
  })

  if (next !== content) fs.writeFileSync(absReadme, next, 'utf8')
  return { updatedCount, changed: next !== content }
}

function parseArgs(argv) {
  const pos = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const nxt = argv[i + 1]
      if (!nxt || nxt.startsWith('--')) flags[key] = true
      else { flags[key] = nxt; i++ }
    } else {
      pos.push(a)
    }
  }
  return { pos, flags }
}

function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2))
  const cmd = pos[0]
  if (!cmd || cmd === '-h' || cmd === '--help' || flags.help) {
    console.log([
      'Usage:',
      '  aidiagram-js svg <spec.mmd|spec.yaml> [--out-dir docs/images] [--name slug] [--link-url URL] [--no-link]',
      '  aidiagram-js readme <README.md> [--out-dir docs/images] [--play-base https://diagram.praison.ai/play/]',
    ].join('\n'))
    return
  }

  if (cmd === 'svg') {
    const file = pos[1]
    if (!file) throw new Error('svg: missing input file')
    const source = fs.readFileSync(file, 'utf8')
    const outDir = flags['out-dir'] || 'docs/images'
    const name = flags.name || path.basename(file, path.extname(file))
    const { scene, lightFile, darkFile } = renderSvgPair(source, outDir, name)
    const linkUrl = flags['no-link']
      ? undefined
      : flags['link-url'] || `https://diagram.praison.ai/play/#spec=${encodeShareSpec(source.trim())}`
    console.log(`Wrote ${lightFile} and ${darkFile} (${scene.width}x${scene.height})\n`)
    console.log(buildReadmePicture({
      lightPath: `./${path.relative(process.cwd(), lightFile).split(path.sep).join('/')}`,
      darkPath: `./${path.relative(process.cwd(), darkFile).split(path.sep).join('/')}`,
      alt: scene.label,
      width: scene.width,
      linkUrl,
    }))
    return
  }

  if (cmd === 'readme') {
    const file = pos[1] || 'README.md'
    const res = syncReadmeFile(file, {
      outDir: flags['out-dir'] || 'docs/images',
      playBase: flags['play-base'] || 'https://diagram.praison.ai/play/',
    })
    console.log(`Synced ${res.updatedCount} diagram block(s) in ${file}${res.changed ? ' (updated)' : ' (unchanged)'}`)
    return
  }

  throw new Error(`Unknown command '${cmd}'. Run 'aidiagram-js --help'.`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  try {
    main()
  } catch (err) {
    console.error(`aidiagram-js: ${err.message}`)
    process.exit(1)
  }
}
