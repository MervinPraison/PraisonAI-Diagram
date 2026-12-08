import type { CSSProperties, ForwardRefExoticComponent, HTMLAttributes, RefAttributes } from 'react'
import type { DiagramSelectDetail, DiagramFallbackDetail, DiagramSpec, FrameMode, PraisonaiDiagramElement } from './index.js'

export interface PraisonDiagramProps extends Omit<HTMLAttributes<PraisonaiDiagramElement>, 'onSelect'> {
  spec: string | DiagramSpec
  theme?: 'light' | 'dark' | 'auto'
  accent?: 'amber' | 'indigo' | 'teal' | 'rose' | (string & {})
  frame?: FrameMode | boolean
  attribution?: boolean
  selectedNode?: string | null
  playing?: boolean
  className?: string
  style?: CSSProperties
  onSelect?: (detail: DiagramSelectDetail, event: CustomEvent<DiagramSelectDetail>) => void
  onFallback?: (detail: DiagramFallbackDetail, event: CustomEvent<DiagramFallbackDetail>) => void
}

export declare const PraisonDiagram: ForwardRefExoticComponent<PraisonDiagramProps & RefAttributes<PraisonaiDiagramElement>>
export declare const PraisonaiDiagram: typeof PraisonDiagram
export declare function createPraisonDiagramComponent(React: unknown): typeof PraisonDiagram
export default PraisonDiagram
