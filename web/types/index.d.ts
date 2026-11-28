export type ThemeMode = 'light' | 'dark'
export type FrameMode = 'card' | 'minimal' | 'none'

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
  | { kind: 'circle'; cx: number; cy: number; r: number; cls: string; nodeId?: string; edgeIndex?: number; delayIndex?: number; spin?: boolean }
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
  label: string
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

export declare const THEMES: Record<ThemeMode, ThemeTokens>
export declare const ACCENT_PRESETS: Record<string, Record<ThemeMode, Partial<ThemeTokens>>>
export declare function resolveTheme(mode?: ThemeMode, override?: Partial<ThemeTokens>): ThemeTokens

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

export declare class PraisonaiDiagramElement extends HTMLElement {
  spec: string | Record<string, unknown>
}
export declare class AiDiagramElement extends PraisonaiDiagramElement {}
export declare class PraisonaiVisualElement extends PraisonaiDiagramElement {}
export declare function defineDiagramElements(): void
export declare function defineVisualElement(tagName?: string): void
