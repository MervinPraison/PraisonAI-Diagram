export type ThemeMode = 'light' | 'dark'
export type FrameMode = 'card' | 'minimal' | 'none'
export type SemanticStatus = 'pass' | 'warn' | 'danger' | 'active' | 'idle'

export type ThemeTokens = {
  ink: string
  body: string
  muted: string
  line: string
  card: string
  soft: string
  acc: string
  accbg: string
  ok: string
  okbg: string
  back: string
  hi: string
  bg: string
}

export type ThemeOverride = {
  light?: Partial<ThemeTokens>
  dark?: Partial<ThemeTokens>
}

export type SceneShape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; rx?: number; cls: string; nodeId?: string; edgeIndex?: number; fromId?: string; toId?: string; delayIndex?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; cls: string; nodeId?: string; edgeIndex?: number; delayIndex?: number; spin?: boolean; spinReverse?: boolean }
  | { kind: 'path'; d: string; cls: string; bidirectional?: boolean; nodeId?: string; edgeIndex?: number; fromId?: string; toId?: string }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; cls: string; nodeId?: string; edgeIndex?: number }
  | { kind: 'polygon'; points: string; cls: string; arrow?: 'start' | 'end'; nodeId?: string; edgeIndex?: number; fromId?: string; toId?: string }
  | { kind: 'text'; x: number; y: number; text: string; cls: string; anchor?: 'start' | 'middle' | 'end'; fontSize?: number; nodeId?: string; edgeIndex?: number; fromId?: string; toId?: string }

export interface SceneNode {
  id: string
  index: number
  title: string
  note?: string
  detail?: string
  description?: string
  code?: string
  href?: string
  highlight?: boolean
  fallback?: boolean
  status?: SemanticStatus
  badge?: string
  x: number
  y: number
  w: number
  h: number
  connectedNodeIds: string[]
  connectedEdgeIndices: number[]
}

export interface SceneEdge {
  index: number
  kind?: 'edge' | 'note'
  position?: 'over' | 'left' | 'right'
  actors?: string[]
  from: string
  to: string
  label?: string
  fallback?: boolean
  highlight?: boolean
  status?: SemanticStatus
  bidirectional?: boolean
  undirected?: boolean
  description?: string
  code?: string
}

export interface SceneModel {
  type: string
  width: number
  height: number
  label: string
  eyebrow?: string
  shapes: SceneShape[]
  nodes: SceneNode[]
  edges: SceneEdge[]
  stepMode: 'nodes' | 'edges'
  glowCount?: number
  spinCenter?: { cx: number; cy: number }
  theme?: ThemeOverride
  frame?: FrameMode
  attribution?: boolean
}

export interface DiagramSpec {
  type: string
  label?: string
  eyebrow?: string
  width?: number
  theme?: ThemeOverride
  frame?: FrameMode | boolean
  attribution?: boolean
  [key: string]: unknown
}

export type ParseResult =
  | { ok: true; spec: DiagramSpec }
  | { ok: false; error: string; fallback?: 'mermaid'; reason?: 'unsupported' | 'opt-out'; source?: string }

export interface DiagramSelectDetail {
  node: SceneNode | null
  edge: SceneEdge | null
  stepIndex: number | null
}

export interface DiagramFallbackDetail {
  reason: string
  source: string
  message: string
}

export interface HighlightPathResult {
  found: boolean
  nodeIds: string[]
  edgeIndices: number[]
}

export interface HtmlExportOptions {
  title?: string
  theme?: 'light' | 'dark' | 'auto'
  accent?: string
  frame?: FrameMode
  attribution?: boolean
}

export interface ValidationIssue {
  file: string
  line: number
  lang: string
  message: string
}

export interface ValidationReport {
  ok: boolean
  filesChecked: number
  diagramsChecked: number
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

export declare const THEMES: Record<ThemeMode, ThemeTokens>
export declare const ACCENT_PRESETS: Record<string, Record<ThemeMode, Partial<ThemeTokens>>>
export declare function resolveTheme(mode?: ThemeMode, override?: Partial<ThemeTokens>): ThemeTokens

export declare const ELEMENT_CSS: string
export declare const ELEMENT_CSS_SHA256: string

export declare function normalizeStatus(raw: unknown): SemanticStatus | undefined
export declare function safeHref(raw: unknown): string | undefined
export declare function parseVisualSpec(input: string | Record<string, unknown>): ParseResult
export declare const parseDiagramSpec: typeof parseVisualSpec

export declare function hasOptOutComment(source: string): boolean
export declare function isMermaidSource(source: string): boolean
export declare function looksLikeMermaid(source: string): boolean
export declare function mermaidToDiagram(source: string): DiagramSpec | null
export declare const mermaidToVisual: typeof mermaidToDiagram

export declare function registerLayout(name: string, compiler: (spec: DiagramSpec) => SceneModel): void
export declare function getLayout(name: string): ((spec: DiagramSpec) => SceneModel) | undefined
export declare function listLayouts(): string[]
export declare function compileVisual(spec: DiagramSpec): SceneModel
export declare const compileDiagram: typeof compileVisual
export declare function registerBuiltinLayouts(): void

export declare function sceneToSvg(scene: SceneModel, mode?: ThemeMode, themeOverride?: Partial<ThemeTokens>): string
export declare function svgToDataUri(svgString: string): string

export declare function renderInteractiveHtml(specText: string | Record<string, unknown>, options?: HtmlExportOptions): string
export declare function writeInteractiveHtml(specPath: string, outPath?: string, options?: HtmlExportOptions): string
export declare function runtimeInfo(): { version: string; sha256: string; license: string }
export declare function validatePaths(paths: string | string[], options?: { includeMermaid?: boolean; strictMermaid?: boolean }): ValidationReport

export { remarkPraisonaiDiagram } from './remark.js'

export declare class PraisonaiDiagramElement extends HTMLElement {
  spec: string | Record<string, unknown>
  readonly scene: SceneModel | null
  playing: boolean
  selectedNode: string | null
  play(): void
  pause(): void
  step(delta?: number): void
  select(nodeIdOrIndex: string | number | null): boolean
  clearSelection(): void
  highlightPath(fromId: string | null, toId?: string | null): HighlightPathResult
  getNodeRect(nodeId: string): DOMRect | null
}
export declare class AiDiagramElement extends PraisonaiDiagramElement {}
export declare class PraisonaiVisualElement extends PraisonaiDiagramElement {}
export declare function defineDiagramElements(): void
export declare function defineVisualElement(tagName?: string): void
