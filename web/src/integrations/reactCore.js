/**
 * Framework-agnostic factory for the React <PraisonDiagram /> component.
 * Kept separate from `react.js` so unit tests can exercise it with a mock React
 * runtime while `aidiagram-js` remains 100% zero-dependency.
 */
import { defineDiagramElements } from '../element.js'

export function createPraisonDiagramComponent(React) {
  const { createElement, forwardRef, useEffect, useRef } = React

  const PraisonDiagram = forwardRef(function PraisonDiagram(props, forwardedRef) {
    const {
      spec,
      theme = 'auto',
      accent = 'amber',
      frame,
      attribution,
      selectedNode,
      playing,
      onSelect,
      onFallback,
      className,
      style,
      ...rest
    } = props

    const innerRef = useRef(null)
    const onSelectRef = useRef(onSelect)
    const onFallbackRef = useRef(onFallback)
    onSelectRef.current = onSelect
    onFallbackRef.current = onFallback

    const assignRef = (node) => {
      innerRef.current = node
      if (typeof forwardedRef === 'function') forwardedRef(node)
      else if (forwardedRef && typeof forwardedRef === 'object') forwardedRef.current = node
    }

    // Register custom elements once on the client (SSR-safe)
    useEffect(() => {
      defineDiagramElements()
    }, [])

    // Sync spec imperatively so both YAML/Mermaid strings and object specs work seamlessly
    useEffect(() => {
      const el = innerRef.current
      if (!el || spec === undefined) return
      el.spec = spec
    }, [spec])

    // Sync controlled selectedNode prop
    useEffect(() => {
      const el = innerRef.current
      if (!el || selectedNode === undefined) return
      if (selectedNode === null || selectedNode === '') el.clearSelection?.()
      else el.select?.(selectedNode)
    }, [selectedNode])

    // Sync controlled playing prop
    useEffect(() => {
      const el = innerRef.current
      if (!el || playing === undefined) return
      if (playing) el.play?.()
      else el.pause?.()
    }, [playing])

    // Subscribe to custom events
    useEffect(() => {
      const el = innerRef.current
      if (!el) return
      const handleSelect = (event) => {
        onSelectRef.current?.(event.detail, event)
      }
      const handleFallback = (event) => {
        onFallbackRef.current?.(event.detail, event)
      }
      el.addEventListener('diagram:select', handleSelect)
      el.addEventListener('diagram:fallback', handleFallback)
      return () => {
        el.removeEventListener('diagram:select', handleSelect)
        el.removeEventListener('diagram:fallback', handleFallback)
      }
    }, [])

    const domProps = {
      ...rest,
      ref: assignRef,
      theme,
      accent,
      ...(frame !== undefined ? { frame: String(frame) } : {}),
      ...(attribution !== undefined ? { attribution: String(attribution) } : {}),
      ...(className ? { class: className } : {}),
      ...(style ? { style } : {}),
    }

    return createElement('praisonai-diagram', domProps)
  })

  PraisonDiagram.displayName = 'PraisonDiagram'
  return PraisonDiagram
}
