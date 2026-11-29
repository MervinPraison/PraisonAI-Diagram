import { registerLayout } from '../registry.js'
import { compileBlock } from './block.js'
import { compileClass } from './class.js'
import { compileEr } from './er.js'
import { compileFan } from './fan.js'
import { compileFlow } from './flow.js'
import { compileGantt } from './gantt.js'
import { compileGitGraph } from './gitgraph.js'
import { compileGraph } from './graph.js'
import { compileJourney } from './journey.js'
import { compileKanban } from './kanban.js'
import { compileLoop } from './loop.js'
import { compileMap } from './map.js'
import { compileMindmap } from './mindmap.js'
import { compilePacket } from './packet.js'
import { compilePie } from './pie.js'
import { compileQuadrant } from './quadrant.js'
import { compileRadar } from './radar.js'
import { compileSankey } from './sankey.js'
import { compileSequence } from './sequence.js'
import { compileStack } from './stack.js'
import { compileTimeline } from './timeline.js'
import { compileTreemap } from './treemap.js'
import { compileVenn } from './venn.js'
import { compileXyChart } from './xychart.js'

/** Register all 24 built-in PraisonAI Diagram layouts in the modular registry. */
export function registerBuiltinLayouts() {
  registerLayout('block', compileBlock)
  registerLayout('class', compileClass)
  registerLayout('er', compileEr)
  registerLayout('fan', compileFan)
  registerLayout('flow', compileFlow)
  registerLayout('gantt', compileGantt)
  registerLayout('gitgraph', compileGitGraph)
  registerLayout('graph', compileGraph)
  registerLayout('journey', compileJourney)
  registerLayout('kanban', compileKanban)
  registerLayout('loop', compileLoop)
  registerLayout('map', compileMap)
  registerLayout('mindmap', compileMindmap)
  registerLayout('packet', compilePacket)
  registerLayout('pie', compilePie)
  registerLayout('quadrant', compileQuadrant)
  registerLayout('radar', compileRadar)
  registerLayout('sankey', compileSankey)
  registerLayout('sequence', compileSequence)
  registerLayout('stack', compileStack)
  registerLayout('timeline', compileTimeline)
  registerLayout('treemap', compileTreemap)
  registerLayout('venn', compileVenn)
  registerLayout('xychart', compileXyChart)
}

registerBuiltinLayouts()

export {
  compileBlock,
  compileClass,
  compileEr,
  compileFan,
  compileFlow,
  compileGantt,
  compileGitGraph,
  compileGraph,
  compileJourney,
  compileKanban,
  compileLoop,
  compileMap,
  compileMindmap,
  compilePacket,
  compilePie,
  compileQuadrant,
  compileRadar,
  compileSankey,
  compileSequence,
  compileStack,
  compileTimeline,
  compileTreemap,
  compileVenn,
  compileXyChart,
}
