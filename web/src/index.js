/**
 * Public entry point for `aidiagram` (PraisonAI Diagram — standalone, modular, zero-dependency).
 */
export { parseVisualSpec, parseVisualSpec as parseDiagramSpec, safeHref } from './parser.js'
export { hasOptOutComment, isMermaidSource, looksLikeMermaid, mermaidToDiagram, mermaidToVisual } from './importers/mermaid.js'
export { registerLayout, getLayout, listLayouts, compileVisual, compileVisual as compileDiagram } from './registry.js'
export { THEMES, ACCENT_PRESETS, resolveTheme } from './themes.js'
export { sceneToSvg } from './svgExport.js'
export { registerBuiltinLayouts } from './layouts/index.js'
export {
  PraisonaiDiagramElement,
  AiDiagramElement,
  PraisonaiVisualElement,
  defineDiagramElements,
  defineVisualElement,
} from './element.js'
