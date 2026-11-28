/**
 * Modular layout plugin registry.
 *
 * Built-in layouts register here, and third-party or custom diagrams can add new
 * layout types at runtime via `registerLayout(name, compilerFn)` without touching core.
 */

const layouts = new Map()

/** Register a layout compiler `(spec) => SceneModel`. */
export function registerLayout(name, compiler) {
  const key = String(name || '').trim().toLowerCase()
  if (!key) throw new Error('registerLayout: layout name must be non-empty')
  if (typeof compiler !== 'function') throw new Error(`registerLayout(${key}): compiler must be a function`)
  layouts.set(key, compiler)
}

export function getLayout(name) {
  return layouts.get(String(name || '').trim().toLowerCase())
}

export function listLayouts() {
  return [...layouts.keys()].sort()
}

/** Compile a parsed spec through its registered layout plugin. */
export function compileVisual(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('compileVisual: spec must be an object')
  const fn = getLayout(spec.type)
  if (!fn) {
    throw new Error(`Unknown layout type '${spec.type}'. Registered layouts: ${listLayouts().join(', ')}`)
  }
  const scene = fn(spec)
  if (spec.frame !== undefined && scene.frame === undefined) scene.frame = spec.frame
  if (spec.attribution !== undefined && scene.attribution === undefined) scene.attribution = spec.attribution
  return scene
}
