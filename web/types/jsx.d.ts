import type { FrameMode, PraisonaiDiagramElement } from './index.js'

export interface PraisonaiDiagramHTMLAttributes {
  theme?: 'light' | 'dark' | 'auto'
  accent?: 'amber' | 'indigo' | 'teal' | 'rose' | (string & {})
  frame?: FrameMode | 'true' | 'false'
  attribution?: 'true' | 'false' | boolean
  'selected-node'?: string
  playing?: boolean | '' | 'true' | 'false'
  class?: string
  className?: string
  id?: string
  style?: string | Record<string, string | number>
  slot?: string
  children?: unknown
  ref?: unknown
  [key: string]: unknown
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'praisonai-diagram': PraisonaiDiagramHTMLAttributes
      'ai-diagram': PraisonaiDiagramHTMLAttributes
      'praisonai-visual': PraisonaiDiagramHTMLAttributes
    }
  }

  interface HTMLElementTagNameMap {
    'praisonai-diagram': PraisonaiDiagramElement
    'ai-diagram': PraisonaiDiagramElement
    'praisonai-visual': PraisonaiDiagramElement
  }
}

export {}
