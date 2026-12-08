/**
 * Scoped Shadow DOM styles for <praisonai-diagram> (and aliases).
 * Uses semantic --v-* CSS tokens driven by light/dark + accent preset, with
 * reduced-motion support and responsive layout down to 390px phone width.
 */

export const ELEMENT_CSS = `
:host {
  display: block;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
  color-scheme: light dark;
}

[hidden] {
  display: none !important;
}

.pv-root {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--v-line);
  border-radius: 12px;
  background: var(--v-card);
  color: var(--v-ink);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
}

.pv-root[data-frame='minimal'],
.pv-root[data-frame='none'] {
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  overflow: visible;
}

.pv-root[data-frame='minimal'] .pv-stage,
.pv-root[data-frame='none'] .pv-stage {
  background: transparent;
  padding: 4px 0;
}

.pv-root[data-frame='minimal'] .pv-inspector,
.pv-root[data-frame='none'] .pv-inspector {
  margin-top: 8px;
  border: 1px solid var(--v-line);
  border-radius: 10px;
}

.pv-bar-floating {
  width: fit-content;
  margin-left: auto;
  margin-bottom: 4px;
  padding: 2px 6px;
  border: 1px solid var(--v-line);
  border-radius: 8px;
  background: color-mix(in srgb, var(--v-card) 92%, transparent);
  backdrop-filter: blur(6px);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.12);
  transition: opacity 140ms ease;
}

@media (hover: hover) {
  .pv-bar-floating { opacity: 0; }
  .pv-root:hover .pv-bar-floating,
  .pv-root:focus-within .pv-bar-floating,
  .pv-root[data-playing='true'] .pv-bar-floating { opacity: 1; }
}

.pv-root[data-fullscreen='true'] {
  position: fixed;
  inset: 1rem;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  box-shadow: 0 24px 60px rgb(0 0 0 / 0.35);
}

.pv-scrim {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: rgb(0 0 0 / 0.55);
  backdrop-filter: blur(2px);
}

.pv-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--v-line) 60%, transparent);
  background: var(--v-soft);
  font-size: 12px;
}

.pv-title {
  display: flex;
  flex: 1 1 8rem;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.pv-kind {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: 9999px;
  background: var(--v-hi);
  color: var(--v-acc);
  flex-shrink: 0;
}

.pv-label {
  color: var(--v-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pv-actions {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
}

.pv-sep {
  width: 1px;
  height: 16px;
  margin: 0 3px;
  background: color-mix(in srgb, var(--v-line) 60%, transparent);
}

.pv-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  min-width: 28px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--v-body);
  font: 500 12px/1 -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
  cursor: pointer;
}

.pv-btn:hover {
  background: color-mix(in srgb, var(--v-ink) 8%, transparent);
  color: var(--v-ink);
}

.pv-btn[aria-pressed='true'] {
  background: var(--v-hi);
  border-color: color-mix(in srgb, var(--v-acc) 45%, transparent);
  color: var(--v-acc);
}

.pv-btn:focus-visible {
  outline: 2px solid var(--v-acc);
  outline-offset: 1px;
}

.pv-counter {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--v-muted);
  padding: 0 5px;
}

.pv-stage {
  position: relative;
  overflow: auto;
  padding: 10px 12px;
  background: var(--v-bg);
  cursor: grab;
}
.pv-stage[data-panning='true'] {
  cursor: grabbing;
  user-select: none;
}

.pv-svg .pv-packet {
  fill: var(--v-acc);
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease;
}
.pv-svg .pv-packet.back {
  fill: var(--v-back);
}
.pv-svg .pv-packet.ok {
  fill: var(--v-ok);
}
.pv-svg [data-state='active'] .pv-packet,
.pv-root[data-playing='true'] .pv-svg [data-state='active'] .pv-packet,
.pv-svg:not([data-has-focus='true']) .pv-packet {
  opacity: 0.9;
}
@media (prefers-reduced-motion: reduce) {
  .pv-svg .pv-packet { display: none; }
}

.pv-root[data-fullscreen='true'] .pv-stage {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pv-canvas {
  margin: 0 auto;
  transform-origin: top center;
}

.pv-svg {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
}

/* SVG token styling */
.pv-svg .eb { font: 500 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-muted); letter-spacing: 0.1em; }
.pv-svg .ebA { font: 600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-acc); letter-spacing: 0.1em; }
.pv-svg .h1 { font: 650 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-ink); }
.pv-svg .h2 { font: 600 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-ink); }
.pv-svg .tx { font: 500 14.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-body); }
.pv-svg .sm { font: 400 13.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-muted); }
.pv-svg .mono { font: 500 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-ink); }
.pv-svg .lab { font: 650 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-ink); letter-spacing: 0.05em; }
.pv-svg .q { font: italic 400 13.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-muted); }
.pv-svg .p { font: 500 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-acc); }
.pv-svg .bt { font: 600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-back); letter-spacing: 0.08em; }
.pv-svg .num { font: 650 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-acc); }

.pv-svg .pill { fill: var(--v-card); stroke: color-mix(in srgb, var(--v-ink) 24%, var(--v-line)); stroke-width: 1.2; }
.pv-svg .pillHi { fill: var(--v-hi); stroke: var(--v-acc); stroke-width: 1.4; }
.pv-svg .card { fill: var(--v-card); stroke: var(--v-ink); stroke-width: 1.5; }
.pv-svg .soft { fill: var(--v-soft); stroke: var(--v-line); stroke-width: 1.1; }
.pv-svg .dash { fill: none; stroke: var(--v-acc); stroke-width: 1.5; stroke-dasharray: 6 6; }
.pv-svg .box { fill: var(--v-card); stroke: color-mix(in srgb, var(--v-ink) 26%, var(--v-line)); stroke-width: 1.5; }
.pv-svg .boxHi { fill: var(--v-hi); stroke: var(--v-acc); stroke-width: 1.7; }
.pv-svg .boxBack { fill: var(--v-card); stroke: var(--v-back); stroke-width: 1.7; stroke-dasharray: 4 3; }
.pv-svg .boxOk { fill: var(--v-okbg); stroke: var(--v-ok); stroke-width: 1.7; }
.pv-svg .boxWarn { fill: var(--v-accbg); stroke: var(--v-acc); stroke-width: 1.7; }
.pv-svg .boxDanger { fill: color-mix(in srgb, var(--v-back) 14%, var(--v-card)); stroke: var(--v-back); stroke-width: 1.8; }
.pv-svg .boxIdle { fill: var(--v-soft); stroke: var(--v-line); stroke-width: 1.4; opacity: 0.85; }
.pv-svg .badgeOk { fill: var(--v-okbg); stroke: var(--v-ok); stroke-width: 1.1; }
.pv-svg .badgeOkT { font: 650 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-ok); letter-spacing: 0.04em; }
.pv-svg .badgeWarn { fill: var(--v-accbg); stroke: var(--v-acc); stroke-width: 1.1; }
.pv-svg .badgeWarnT { font: 650 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-acc); letter-spacing: 0.04em; }
.pv-svg .badgeDanger { fill: color-mix(in srgb, var(--v-back) 16%, var(--v-card)); stroke: var(--v-back); stroke-width: 1.1; }
.pv-svg .badgeDangerT { font: 650 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-back); letter-spacing: 0.04em; }
.pv-svg .badgeIdle { fill: var(--v-soft); stroke: var(--v-line); stroke-width: 1.1; }
.pv-svg .badgeIdleT { font: 650 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-muted); letter-spacing: 0.04em; }
.pv-svg .badgeAcc { fill: var(--v-accbg); stroke: var(--v-acc); stroke-width: 1.1; }
.pv-svg .badgeAccT { font: 650 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: var(--v-acc); letter-spacing: 0.04em; }
.pv-svg .node { fill: var(--v-card); stroke: var(--v-ink); stroke-width: 1.5; }
.pv-svg .nodeHi { fill: var(--v-hi); stroke: var(--v-acc); stroke-width: 1.7; }
.pv-svg .nodeBack { fill: var(--v-card); stroke: var(--v-back); stroke-width: 1.7; stroke-dasharray: 4 3; }
.pv-svg .ring { fill: transparent; stroke: var(--v-ink); stroke-width: 1.4; }
.pv-svg .ring.m { stroke-dasharray: 7 6; stroke: var(--v-acc); animation: pv-flow 2.4s linear infinite; }
.pv-svg .inner { fill: var(--v-hi); stroke: var(--v-acc); stroke-width: 1.5; }
.pv-svg .edgeTag { fill: var(--v-card); stroke: color-mix(in srgb, var(--v-ink) 22%, var(--v-line)); stroke-width: 1.1; }
.pv-svg .noteBox { fill: var(--v-hi); stroke: var(--v-acc); stroke-width: 1.3; stroke-dasharray: 4 3; }
.pv-svg .noteTx { font: 500 13.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-ink); }
.pv-svg .okb { fill: var(--v-okbg); }
.pv-svg .okt { font: 600 12px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: var(--v-ok); }
.pv-svg .dot { fill: var(--v-acc); }
.pv-svg .arr { fill: var(--v-acc); }
.pv-svg .arrBack { fill: var(--v-back); }
.pv-svg .arrOk { fill: var(--v-ok); }
.pv-svg .arrIdle { fill: var(--v-muted); }
.pv-svg .grid { fill: none; stroke: color-mix(in srgb, var(--v-line) 55%, transparent); stroke-width: 1; stroke-dasharray: 3 4; }
.pv-svg .axis { fill: none; stroke: var(--v-line); stroke-width: 1.4; }
.pv-svg .divider { fill: none; stroke: var(--v-line); stroke-width: 1.1; }
.pv-svg .frameBox { fill: color-mix(in srgb, var(--v-acc) 6%, var(--v-soft)); stroke: color-mix(in srgb, var(--v-acc) 45%, var(--v-line)); stroke-width: 1.2; stroke-dasharray: 5 4; }
.pv-svg .frameTab { fill: var(--v-hi); stroke: var(--v-acc); stroke-width: 1.1; }
.pv-svg .s0 { fill: none; stroke: var(--v-acc); stroke-width: 2.2; }
.pv-svg .s1 { fill: none; stroke: #4f7cff; stroke-width: 2.2; }
.pv-svg .s2 { fill: none; stroke: #10b981; stroke-width: 2.2; }
.pv-svg .s3 { fill: none; stroke: #e11d48; stroke-width: 2.2; }
.pv-svg .s4 { fill: none; stroke: #8b5cf6; stroke-width: 2.2; }
.pv-svg .s5 { fill: none; stroke: #06b6d4; stroke-width: 2.2; }
.pv-svg .s0b { fill: var(--v-acc); stroke: var(--v-card); stroke-width: 1.4; }
.pv-svg .s1b { fill: #4f7cff; stroke: var(--v-card); stroke-width: 1.4; }
.pv-svg .s2b { fill: #10b981; stroke: var(--v-card); stroke-width: 1.4; }
.pv-svg .s3b { fill: #e11d48; stroke: var(--v-card); stroke-width: 1.4; }
.pv-svg .s4b { fill: #8b5cf6; stroke: var(--v-card); stroke-width: 1.4; }
.pv-svg .s5b { fill: #06b6d4; stroke: var(--v-card); stroke-width: 1.4; }
.pv-svg .s0f { fill: color-mix(in srgb, var(--v-acc) 22%, var(--v-card)); stroke: var(--v-acc); stroke-width: 1.4; }
.pv-svg .s1f { fill: color-mix(in srgb, #4f7cff 20%, var(--v-card)); stroke: #4f7cff; stroke-width: 1.4; }
.pv-svg .s2f { fill: color-mix(in srgb, #10b981 20%, var(--v-card)); stroke: #10b981; stroke-width: 1.4; }
.pv-svg .s3f { fill: color-mix(in srgb, #e11d48 18%, var(--v-card)); stroke: #e11d48; stroke-width: 1.4; }
.pv-svg .s4f { fill: color-mix(in srgb, #8b5cf6 20%, var(--v-card)); stroke: #8b5cf6; stroke-width: 1.4; }
.pv-svg .s5f { fill: color-mix(in srgb, #06b6d4 20%, var(--v-card)); stroke: #06b6d4; stroke-width: 1.4; }
.pv-svg .s0v { fill: color-mix(in srgb, var(--v-acc) 26%, transparent); stroke: var(--v-acc); stroke-width: 1.8; }
.pv-svg .s1v { fill: color-mix(in srgb, #4f7cff 24%, transparent); stroke: #4f7cff; stroke-width: 1.8; }
.pv-svg .s2v { fill: color-mix(in srgb, #10b981 24%, transparent); stroke: #10b981; stroke-width: 1.8; }

.pv-svg .wire { fill: none; stroke: var(--v-line); stroke-width: 1.5; }
.pv-svg .wireBack { fill: none; stroke: var(--v-back); stroke-width: 1.7; stroke-dasharray: 5 4; }
.pv-svg .wireHi { fill: none; stroke: var(--v-acc); stroke-width: 2.2; }
.pv-svg .wireOk { fill: none; stroke: var(--v-ok); stroke-width: 2; }
.pv-svg .wireIdle { fill: none; stroke: var(--v-line); stroke-width: 1.4; stroke-dasharray: 3 4; opacity: 0.72; }
.pv-svg .life { fill: none; stroke: var(--v-line); stroke-width: 1.2; stroke-dasharray: 4 4; }
.pv-svg .orbit { fill: none; stroke: var(--v-line); stroke-width: 1.5; }
.pv-svg .orbitF { fill: none; stroke: var(--v-acc); stroke-width: 2.1; stroke-dasharray: 3 12; animation: pv-flow 1.8s linear infinite; }
.pv-svg .orbitFR { fill: none; stroke: var(--v-acc); stroke-width: 2.1; stroke-dasharray: 3 12; animation: pv-flowR 1.8s linear infinite; }
.pv-svg .flow { fill: none; stroke: var(--v-acc); stroke-width: 2; stroke-dasharray: 4 10; animation: pv-flow 1.6s linear infinite; }
.pv-svg .flowR { fill: none; stroke: var(--v-acc); stroke-width: 2; stroke-dasharray: 4 10; animation: pv-flowR 1.6s linear infinite; }
.pv-svg .flowBi { fill: none; stroke: var(--v-acc); stroke-width: 1.9; stroke-dasharray: 4 6; opacity: 0.72; }
.pv-svg .flowOk { fill: none; stroke: var(--v-ok); stroke-width: 2; stroke-dasharray: 4 10; animation: pv-flow 1.6s linear infinite; }
.pv-svg .flowOkR { fill: none; stroke: var(--v-ok); stroke-width: 2; stroke-dasharray: 4 10; animation: pv-flowR 1.6s linear infinite; }
.pv-svg .flowOkBi { fill: none; stroke: var(--v-ok); stroke-width: 1.9; stroke-dasharray: 4 6; opacity: 0.78; }
.pv-svg .back { fill: none; stroke: var(--v-back); stroke-width: 2; stroke-dasharray: 6 6; animation: pv-flow 1.6s linear infinite; }
.pv-svg .backR { fill: none; stroke: var(--v-back); stroke-width: 2; stroke-dasharray: 6 6; animation: pv-flowR 1.6s linear infinite; }
.pv-svg .backBi { fill: none; stroke: var(--v-back); stroke-width: 1.9; stroke-dasharray: 5 5; opacity: 0.78; }
.pv-svg .hl { fill: none; stroke: var(--v-acc); stroke-width: 2.6; opacity: 0; animation: pv-glow 9s infinite; pointer-events: none; }
.pv-svg .pv-spin { animation: pv-spin 10s linear infinite; }
.pv-svg .pv-spinR { animation: pv-spinR 10s linear infinite; }

/* Interactive states */
.pv-svg [data-interactive='true'] {
  cursor: pointer;
  transition: opacity 140ms ease;
}
.pv-svg [data-interactive='true']:focus-visible {
  outline: 2px solid var(--v-acc);
  outline-offset: 2px;
}
.pv-svg [data-state='dim'] {
  opacity: 0.28;
}
.pv-svg [data-state='active'] .box,
.pv-svg [data-state='active'] .boxHi,
.pv-svg [data-state='active'] .boxBack,
.pv-svg [data-state='active'] .boxOk,
.pv-svg [data-state='active'] .boxWarn,
.pv-svg [data-state='active'] .boxDanger,
.pv-svg [data-state='active'] .boxIdle,
.pv-svg [data-state='active'] .card,
.pv-svg [data-state='active'] .pill,
.pv-svg [data-state='active'] .pillHi,
.pv-svg [data-state='active'] .node,
.pv-svg [data-state='active'] .nodeHi,
.pv-svg [data-state='active'] .ring,
.pv-svg [data-state='active'] .inner,
.pv-svg [data-state='active'] .noteBox,
.pv-svg [data-state='active'] .s0b,
.pv-svg [data-state='active'] .s1b,
.pv-svg [data-state='active'] .s2b,
.pv-svg [data-state='active'] .s3b,
.pv-svg [data-state='active'] .s4b,
.pv-svg [data-state='active'] .s5b,
.pv-svg [data-state='active'] .s0f,
.pv-svg [data-state='active'] .s1f,
.pv-svg [data-state='active'] .s2f,
.pv-svg [data-state='active'] .s3f,
.pv-svg [data-state='active'] .s4f,
.pv-svg [data-state='active'] .s5f {
  stroke: var(--v-acc);
  stroke-width: 2.5;
}
.pv-svg [data-state='active'] .flow,
.pv-svg [data-state='active'] .flowR,
.pv-svg [data-state='active'] .flowBi,
.pv-svg [data-state='active'] .flowOk,
.pv-svg [data-state='active'] .flowOkR,
.pv-svg [data-state='active'] .flowOkBi,
.pv-svg [data-state='active'] .back,
.pv-svg [data-state='active'] .backR,
.pv-svg [data-state='active'] .backBi {
  stroke-width: 2.8;
}

@keyframes pv-flow { to { stroke-dashoffset: -28; } }
@keyframes pv-flowR { to { stroke-dashoffset: 28; } }
@keyframes pv-glow {
  0% { opacity: 0; }
  3%, 13% { opacity: 1; }
  17%, 100% { opacity: 0; }
}
@keyframes pv-spin { to { transform: rotate(360deg); } }
@keyframes pv-spinR { to { transform: rotate(-360deg); } }

@media (prefers-reduced-motion: reduce) {
  .pv-svg *,
  .pv-svg .pv-spin,
  .pv-svg .pv-spinR {
    animation: none !important;
    transition: none !important;
  }
}

.pv-inspector {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid color-mix(in srgb, var(--v-line) 60%, transparent);
  background: var(--v-soft);
  font-size: 13px;
}

.pv-inspector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pv-inspector-title {
  font-weight: 600;
  color: var(--v-ink);
}

.pv-inspector-desc {
  margin: 0;
  color: var(--v-body);
  line-height: 1.5;
}

.pv-code {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--v-line) 70%, transparent);
  border-radius: 8px;
  background: var(--v-bg);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  overflow-x: auto;
}

.pv-code pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.pv-link {
  color: var(--v-acc);
  font-size: 12px;
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 2px;
  width: fit-content;
}

.pv-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 12px;
  border-top: 1px solid color-mix(in srgb, var(--v-line) 50%, transparent);
  font-size: 12px;
  color: var(--v-muted);
}

.pv-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.pv-attr {
  color: var(--v-muted);
  text-decoration: none;
  font-size: 11px;
  font-weight: 500;
  opacity: 0.78;
  transition: opacity 120ms ease, color 120ms ease;
}

.pv-attr:hover,
.pv-attr:focus-visible {
  opacity: 1;
  color: var(--v-acc);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.pv-attr-corner {
  display: block;
  width: fit-content;
  margin-left: auto;
  margin-top: 2px;
  padding: 1px 4px;
  opacity: 0.55;
}

.pv-error {
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--v-back);
  background: var(--v-card);
  color: var(--v-ink);
  font-size: 13px;
}

.pv-error-title {
  font-weight: 600;
  color: var(--v-back);
  margin: 0 0 4px;
}

.pv-fallback-source {
  margin: 10px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--v-line);
  border-radius: 8px;
  background: var(--v-bg);
  color: var(--v-ink);
  font: 400 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  overflow-x: auto;
  white-space: pre;
}

.pv-inspector-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 9999px;
  font: 600 11px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  background: var(--v-accbg);
  color: var(--v-acc);
  border: 1px solid color-mix(in srgb, var(--v-acc) 40%, transparent);
}
.pv-inspector-badge[data-status='pass'] {
  background: var(--v-okbg);
  color: var(--v-ok);
  border-color: color-mix(in srgb, var(--v-ok) 45%, transparent);
}
.pv-inspector-badge[data-status='danger'] {
  background: color-mix(in srgb, var(--v-back) 16%, var(--v-card));
  color: var(--v-back);
  border-color: color-mix(in srgb, var(--v-back) 45%, transparent);
}
.pv-inspector-badge[data-status='idle'] {
  background: var(--v-soft);
  color: var(--v-muted);
  border-color: var(--v-line);
}

@media (max-width: 639.98px) {
  .pv-label { display: none; }
  .pv-bar { padding: 7px 8px; }
}
`

/**
 * Static SHA-256 CSP hash of `ELEMENT_CSS` (`sha256-<base64>`) for hosts that
 * allowlist fallback `<style>` tags in strict CSP headers.
 */
export const ELEMENT_CSS_SHA256 = 'sha256-MZA8j1dcL0CRJjqaDnFPLyiKpbHW8tCS9ZwuuPouPxk='
