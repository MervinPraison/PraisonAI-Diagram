/**
 * Standalone CSS-animated SVG serializer (GitHub README-ready, works in <img>).
 * Produces self-contained light or dark SVGs with prefers-reduced-motion support.
 */
import { resolveTheme } from './themes.js'

export function escapeXml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function sceneToSvg(scene, mode = 'dark', themeOverride = undefined) {
  const t = resolveTheme(mode, { ...(scene.theme?.[mode] ?? {}), ...(themeOverride ?? {}) })
  const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
  const mono = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'

  let css = [
    `.bgr{fill:${t.bg}}`,
    `.eb{font:500 12px ${mono};fill:${t.muted};letter-spacing:.1em}`,
    `.ebA{font:600 12px ${mono};fill:${t.acc};letter-spacing:.1em}`,
    `.h1{font:650 22px ${sans};fill:${t.ink}}`,
    `.h2{font:600 16px ${sans};fill:${t.ink}}`,
    `.tx{font:500 14.5px ${sans};fill:${t.body}}`,
    `.sm{font:400 13.5px ${sans};fill:${t.muted}}`,
    `.mono{font:500 13.5px ${mono};fill:${t.ink}}`,
    `.pill{fill:${t.card};stroke:${t.line};stroke-width:1.2}`,
    `.pillHi{fill:${t.hi};stroke:${t.acc};stroke-width:1.4}`,
    `.card{fill:${t.card};stroke:${t.ink};stroke-width:1.5}`,
    `.soft{fill:${t.soft};stroke:${t.line};stroke-width:1.1}`,
    `.dash{fill:none;stroke:${t.acc};stroke-width:1.5;stroke-dasharray:6 6}`,
    `.wire{fill:none;stroke:${t.line};stroke-width:1.5}`,
    `.wireBack{fill:none;stroke:${t.back};stroke-width:1.7;stroke-dasharray:5 4}`,
    `.wireHi{fill:none;stroke:${t.acc};stroke-width:2.2}`,
    `.wireOk{fill:none;stroke:${t.ok};stroke-width:2}`,
    `.wireIdle{fill:none;stroke:${t.line};stroke-width:1.4;stroke-dasharray:3 4;opacity:.72}`,
    `.life{fill:none;stroke:${t.line};stroke-width:1.2;stroke-dasharray:4 4}`,
    `.flow{fill:none;stroke:${t.acc};stroke-width:1.9;stroke-dasharray:4 10;animation:flow 1.6s linear infinite}`,
    `.flowR{fill:none;stroke:${t.acc};stroke-width:1.9;stroke-dasharray:4 10;animation:flowR 1.6s linear infinite}`,
    `.flowBi{fill:none;stroke:${t.acc};stroke-width:1.9;stroke-dasharray:4 6;opacity:.75}`,
    `.flowOk{fill:none;stroke:${t.ok};stroke-width:1.9;stroke-dasharray:4 10;animation:flow 1.6s linear infinite}`,
    `.flowOkR{fill:none;stroke:${t.ok};stroke-width:1.9;stroke-dasharray:4 10;animation:flowR 1.6s linear infinite}`,
    `.flowOkBi{fill:none;stroke:${t.ok};stroke-width:1.9;stroke-dasharray:4 6;opacity:.78}`,
    `.back{fill:none;stroke:${t.back};stroke-width:1.9;stroke-dasharray:6 6;animation:flow 1.6s linear infinite}`,
    `.backR{fill:none;stroke:${t.back};stroke-width:1.9;stroke-dasharray:6 6;animation:flowR 1.6s linear infinite}`,
    `.backBi{fill:none;stroke:${t.back};stroke-width:1.9;stroke-dasharray:5 5;opacity:.78}`,
    `.box{fill:${t.card};stroke:${t.ink};stroke-width:1.5}`,
    `.boxHi{fill:${t.hi};stroke:${t.acc};stroke-width:1.7}`,
    `.boxBack{fill:${t.card};stroke:${t.back};stroke-width:1.7;stroke-dasharray:4 3}`,
    `.boxOk{fill:${t.okbg};stroke:${t.ok};stroke-width:1.7}`,
    `.boxWarn{fill:${t.accbg};stroke:${t.acc};stroke-width:1.7}`,
    `.boxDanger{fill:${mode === 'dark' ? '#2c1618' : '#fdf0ee'};stroke:${t.back};stroke-width:1.8}`,
    `.boxIdle{fill:${t.soft};stroke:${t.line};stroke-width:1.4;opacity:.85}`,
    `.badgeOk{fill:${t.okbg};stroke:${t.ok};stroke-width:1.1}`,
    `.badgeOkT{font:650 10.5px ${mono};fill:${t.ok};letter-spacing:.04em}`,
    `.badgeWarn{fill:${t.accbg};stroke:${t.acc};stroke-width:1.1}`,
    `.badgeWarnT{font:650 10.5px ${mono};fill:${t.acc};letter-spacing:.04em}`,
    `.badgeDanger{fill:${mode === 'dark' ? '#2c1618' : '#fdf0ee'};stroke:${t.back};stroke-width:1.1}`,
    `.badgeDangerT{font:650 10.5px ${mono};fill:${t.back};letter-spacing:.04em}`,
    `.badgeIdle{fill:${t.soft};stroke:${t.line};stroke-width:1.1}`,
    `.badgeIdleT{font:650 10.5px ${mono};fill:${t.muted};letter-spacing:.04em}`,
    `.badgeAcc{fill:${t.accbg};stroke:${t.acc};stroke-width:1.1}`,
    `.badgeAccT{font:650 10.5px ${mono};fill:${t.acc};letter-spacing:.04em}`,
    `.node{fill:${t.card};stroke:${t.ink};stroke-width:1.5}`,
    `.nodeHi{fill:${t.hi};stroke:${t.acc};stroke-width:1.7}`,
    `.nodeBack{fill:${t.card};stroke:${t.back};stroke-width:1.7;stroke-dasharray:4 3}`,
    `.orbit{fill:none;stroke:${t.line};stroke-width:1.5}`,
    `.orbitF{fill:none;stroke:${t.acc};stroke-width:2.1;stroke-dasharray:3 12;animation:flow 1.8s linear infinite}`,
    `.orbitFR{fill:none;stroke:${t.acc};stroke-width:2.1;stroke-dasharray:3 12;animation:flowR 1.8s linear infinite}`,
    `.ring{fill:none;stroke:${t.ink};stroke-width:1.4}`,
    `.ring.m{stroke-dasharray:7 6;stroke:${t.acc};animation:flow 2.4s linear infinite}`,
    `.inner{fill:${t.hi};stroke:${t.acc};stroke-width:1.5}`,
    `.lab{font:650 13.5px ${mono};fill:${t.ink};letter-spacing:.05em}`,
    `.q{font:italic 400 13.5px ${sans};fill:${t.muted}}`,
    `.p{font:500 12.5px ${mono};fill:${t.acc}}`,
    `.edgeTag{fill:${t.card};stroke:${t.line};stroke-width:1.1}`,
    `.noteBox{fill:${t.hi};stroke:${t.acc};stroke-width:1.3;stroke-dasharray:4 3}`,
    `.noteTx{font:500 13.5px ${sans};fill:${t.ink}}`,
    `.arr{fill:${t.acc}}`,
    `.arrBack{fill:${t.back}}`,
    `.arrOk{fill:${t.ok}}`,
    `.arrIdle{fill:${t.muted}}`,
    `.okb{fill:${t.okbg}}.okt{font:600 12px ${sans};fill:${t.ok}}`,
    `.dot{fill:${t.acc}}`,
    `.pkt{fill:${t.acc};opacity:.9}`,
    `.pktB{fill:${t.back};opacity:.9}`,
    `.pktOk{fill:${t.ok};opacity:.9}`,
    `.bt{font:600 12px ${mono};fill:${t.back};letter-spacing:.08em}`,
    `.num{font:650 13.5px ${mono};fill:${t.acc}}`,
    `.grid{fill:none;stroke:${t.line};stroke-opacity:.5;stroke-width:1;stroke-dasharray:3 4}`,
    `.axis{fill:none;stroke:${t.line};stroke-width:1.4}`,
    `.divider{fill:none;stroke:${t.line};stroke-width:1.1}`,
    `.frameBox{fill:${t.soft};fill-opacity:.7;stroke:${t.acc};stroke-opacity:.55;stroke-width:1.2;stroke-dasharray:5 4}`,
    `.frameTab{fill:${t.hi};stroke:${t.acc};stroke-width:1.1}`,
    `.s0{fill:none;stroke:${t.acc};stroke-width:2.2}.s1{fill:none;stroke:#4f7cff;stroke-width:2.2}.s2{fill:none;stroke:#10b981;stroke-width:2.2}.s3{fill:none;stroke:#e11d48;stroke-width:2.2}.s4{fill:none;stroke:#8b5cf6;stroke-width:2.2}.s5{fill:none;stroke:#06b6d4;stroke-width:2.2}`,
    `.s0b{fill:${t.acc};stroke:${t.card};stroke-width:1.4}.s1b{fill:#4f7cff;stroke:${t.card};stroke-width:1.4}.s2b{fill:#10b981;stroke:${t.card};stroke-width:1.4}.s3b{fill:#e11d48;stroke:${t.card};stroke-width:1.4}.s4b{fill:#8b5cf6;stroke:${t.card};stroke-width:1.4}.s5b{fill:#06b6d4;stroke:${t.card};stroke-width:1.4}`,
    `.s0f{fill:${t.hi};stroke:${t.acc};stroke-width:1.4}.s1f{fill:${mode === 'dark' ? '#17254a' : '#e8efff'};stroke:#4f7cff;stroke-width:1.4}.s2f{fill:${mode === 'dark' ? '#0f2e24' : '#e5f8f0'};stroke:#10b981;stroke-width:1.4}.s3f{fill:${mode === 'dark' ? '#3b1521' : '#fde8ee'};stroke:#e11d48;stroke-width:1.4}.s4f{fill:${mode === 'dark' ? '#251a42' : '#f0ebfe'};stroke:#8b5cf6;stroke-width:1.4}.s5f{fill:${mode === 'dark' ? '#0e2d36' : '#e3f7fb'};stroke:#06b6d4;stroke-width:1.4}`,
    `.s0v{fill:${t.acc};fill-opacity:.22;stroke:${t.acc};stroke-width:1.8}.s1v{fill:#4f7cff;fill-opacity:.22;stroke:#4f7cff;stroke-width:1.8}.s2v{fill:#10b981;fill-opacity:.22;stroke:#10b981;stroke-width:1.8}`,
    `@keyframes flow{to{stroke-dashoffset:-28}}`,
    `@keyframes flowR{to{stroke-dashoffset:28}}`,
    `@media (prefers-reduced-motion:reduce){*{animation:none!important}.pkt,.pktB{display:none}.pktOk{display:none}}`,
  ].join('\n')

  if (scene.glowCount > 0) {
    const step = 9.0 * 0.144
    const delays = Array.from({ length: scene.glowCount }, (_, i) =>
      `.d${i}{animation-delay:${((scene.glowCount - 1 - i) * step).toFixed(1)}s}`,
    ).join('')
    css += `\n.hl{fill:none;stroke:${t.acc};stroke-width:2.6;opacity:0;animation:glow 9s infinite}@keyframes glow{0%{opacity:0}3%,13%{opacity:1}17%,100%{opacity:0}}${delays}`
  }
  if (scene.spinCenter) {
    css += `\n.spin{transform-origin:${scene.spinCenter.cx}px ${scene.spinCenter.cy}px;animation:spin 10s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`
    css += `\n.spinR{transform-origin:${scene.spinCenter.cx}px ${scene.spinCenter.cy}px;animation:spinR 10s linear infinite}@keyframes spinR{to{transform:rotate(-360deg)}}`
  }

  const body = [`<rect class="bgr" x="0" y="0" width="${scene.width}" height="${scene.height}" rx="12"/>`]
  for (const sh of scene.shapes) {
    const extraCls = sh.delayIndex !== undefined ? ` d${sh.delayIndex}` : ''
    if (sh.kind === 'rect') {
      body.push(`<rect class="${sh.cls}${extraCls}" x="${sh.x}" y="${sh.y}" width="${sh.w}" height="${sh.h}" rx="${sh.rx}"/>`)
    } else if (sh.kind === 'circle') {
      const c = `<circle class="${sh.cls}${extraCls}" cx="${sh.cx}" cy="${sh.cy}" r="${sh.r}"/>`
      body.push(sh.spin ? `<g class="${sh.spinReverse ? 'spinR' : 'spin'}">${c}</g>` : c)
    } else if (sh.kind === 'path') {
      body.push(`<path class="${sh.cls}" d="${sh.d}"/>`)
      const isBackPkt = sh.cls === 'back' || sh.cls === 'backR' || sh.cls === 'backBi'
      const isOkPkt = sh.cls === 'flowOk' || sh.cls === 'flowOkR' || sh.cls === 'flowOkBi'
      const isBi = sh.cls === 'flowBi' || sh.cls === 'flowOkBi' || sh.cls === 'backBi' || Boolean(sh.bidirectional)
      if (sh.cls === 'flow' || sh.cls === 'flowR' || sh.cls === 'flowBi' || sh.cls === 'flowOk' || sh.cls === 'flowOkR' || sh.cls === 'flowOkBi' || sh.cls === 'back' || sh.cls === 'backR' || sh.cls === 'backBi') {
        const pktCls = isBackPkt ? 'pktB' : isOkPkt ? 'pktOk' : 'pkt'
        const dur = isBackPkt ? '2.2s' : '1.7s'
        const isRev = sh.cls === 'flowR' || sh.cls === 'flowOkR' || sh.cls === 'backR'
        const kp = isRev ? '1;0' : '0;1'
        body.push(`<circle r="3.4" class="${pktCls}"><animateMotion dur="${dur}" repeatCount="indefinite" path="${sh.d}" keyPoints="${kp}" keyTimes="0;1" calcMode="linear"/></circle>`)
        if (isBi) {
          const kpRev = isRev ? '0;1' : '1;0'
          body.push(`<circle r="3.4" class="${pktCls}"><animateMotion dur="${dur}" begin="-0.85s" repeatCount="indefinite" path="${sh.d}" keyPoints="${kpRev}" keyTimes="0;1" calcMode="linear"/></circle>`)
        }
      }
    } else if (sh.kind === 'line') {
      body.push(`<line class="${sh.cls}" x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}"/>`)
    } else if (sh.kind === 'polygon') {
      body.push(`<polygon class="${sh.cls}" points="${sh.points}"/>`)
    } else if (sh.kind === 'text') {
      const anc = sh.anchor ? ` text-anchor="${sh.anchor}"` : ''
      const st = sh.fontSize ? ` style="font-size:${sh.fontSize}px"` : ''
      body.push(`<text class="${sh.cls}" x="${sh.x}" y="${sh.y}"${anc}${st}>${escapeXml(sh.text)}</text>`)
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}" role="img" aria-label="${escapeXml(scene.label)}">\n<style>${css}</style>\n${body.join('\n')}\n</svg>\n`
}
