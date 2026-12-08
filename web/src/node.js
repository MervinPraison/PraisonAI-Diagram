/**
 * Node.js entry point for `aidiagram-js` (re-exports the full browser-safe ESM engine
 * plus Node-only offline HTML export and CI diagram validation helpers).
 */
export * from './index.js'
export { renderInteractiveHtml, writeInteractiveHtml, runtimeInfo } from './htmlExport.js'
export { extractFencedBlocks, validateDiagramSource, validatePaths } from './validate.js'
