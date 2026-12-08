import type { FrameMode } from './index.js'

export interface RemarkPraisonaiDiagramOptions {
  /** Fence languages to transform. Defaults to `['diagram', 'praisonai-diagram', 'mermaid']`. */
  langs?: string[]
  /** Emit `<praisonai-diagram>` element (`'element'`, default) or static inline `<svg>` (`'svg'`). */
  mode?: 'element' | 'svg'
  /** Emit `mdxJsxFlowElement` nodes instead of raw `html` nodes for MDX pipelines. */
  mdx?: boolean
  /** Custom element tag name. Defaults to `'praisonai-diagram'`. */
  tagName?: string
  /** Default theme attribute (`'auto' | 'light' | 'dark'`). */
  theme?: 'light' | 'dark' | 'auto'
  /** Default accent preset (`'amber' | 'indigo' | 'teal' | 'rose'`). */
  accent?: 'amber' | 'indigo' | 'teal' | 'rose' | (string & {})
  /** Optional default frame chrome mode. */
  frame?: FrameMode
  /** Optional default attribution toggle. */
  attribution?: boolean
  /** How to handle unsupported/opted-out Mermaid fences: `'preserve'` (default) or `'element'`. */
  fallback?: 'preserve' | 'element'
  /** Throw build errors on invalid diagram specs instead of rendering an inline error box. */
  strict?: boolean
}

export declare function remarkPraisonaiDiagram(options?: RemarkPraisonaiDiagramOptions): (tree: unknown) => void
export default remarkPraisonaiDiagram
