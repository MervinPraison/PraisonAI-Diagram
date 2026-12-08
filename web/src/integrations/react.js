/**
 * First-class React 18/19 wrapper for `<praisonai-diagram>`.
 *
 * Usage:
 *   import { PraisonDiagram } from 'aidiagram-js/react'
 *   <PraisonDiagram spec={yamlOrMermaid} theme="auto" accent="amber" onSelect={...} />
 */
import * as React from 'react'
import { createPraisonDiagramComponent } from './reactCore.js'

export { createPraisonDiagramComponent }
export const PraisonDiagram = createPraisonDiagramComponent(React)
export const PraisonaiDiagram = PraisonDiagram
export default PraisonDiagram
