import { registerLayout } from '../registry.js'
import { compileFan } from './fan.js'
import { compileFlow } from './flow.js'
import { compileGraph } from './graph.js'
import { compileLoop } from './loop.js'
import { compileMap } from './map.js'
import { compileSequence } from './sequence.js'
import { compileStack } from './stack.js'
import { compileTimeline } from './timeline.js'

/** Register all 8 built-in praisonai-visual layouts in the modular registry. */
export function registerBuiltinLayouts() {
  registerLayout('flow', compileFlow)
  registerLayout('fan', compileFan)
  registerLayout('loop', compileLoop)
  registerLayout('stack', compileStack)
  registerLayout('timeline', compileTimeline)
  registerLayout('map', compileMap)
  registerLayout('graph', compileGraph)
  registerLayout('sequence', compileSequence)
}

registerBuiltinLayouts()

export {
  compileFan,
  compileFlow,
  compileGraph,
  compileLoop,
  compileMap,
  compileSequence,
  compileStack,
  compileTimeline,
}
