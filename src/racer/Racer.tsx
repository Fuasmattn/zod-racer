import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { MotionState, RacerEvent } from './motion'
import type { Theme } from './blueprint'
import type { RacerScene } from './scene'

export type { RacerEvent } from './motion'

export type RacerHandle = {
  /** `hit` for a failed run, `boost` for a cleared challenge, `stall` for a timeout, `launch` for a new one */
  trigger: (event: RacerEvent) => void
  reset: () => void
  /** current motion state, or null before the scene has loaded */
  snapshot: () => Readonly<MotionState> | null
}

export type RacerProps = {
  ref?: Ref<RacerHandle>
  theme: Theme
  /** start hovering at a standstill until `launch` */
  parked?: boolean
  className?: string
}

/**
 * The ZR-1 on a canvas that fills its parent. three.js is imported on mount,
 * so a page that never shows the racer never downloads it.
 *
 * Triggers fired before the scene has loaded are held and played in order
 * once it has.
 */
export default function Racer({ ref, theme, parked = false, className }: RacerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<RacerScene | null>(null)
  const pending = useRef<RacerEvent[]>([])
  const latest = useRef({ theme, parked })
  latest.current = { theme, parked }
  const [failed, setFailed] = useState(false)

  useImperativeHandle(
    ref,
    () => ({
      trigger: (event) => {
        if (sceneRef.current) sceneRef.current.trigger(event)
        else pending.current.push(event)
      },
      reset: () => sceneRef.current?.reset(),
      snapshot: () => sceneRef.current?.snapshot() ?? null,
    }),
    [],
  )

  useEffect(() => {
    let disposed = false
    let observer: ResizeObserver | null = null

    void import('./scene').then(({ RacerScene }) => {
      const canvas = canvasRef.current
      const host = canvas?.parentElement
      if (disposed || !canvas || !host) return
      let scene: RacerScene
      try {
        scene = new RacerScene(canvas, {
          ...latest.current,
          tokenSource: document.documentElement,
        })
      } catch {
        // no WebGL: the page still works, it just has no ship
        setFailed(true)
        return
      }
      sceneRef.current = scene
      scene.resize(host.clientWidth, host.clientHeight)
      observer = new ResizeObserver(([entry]) => {
        if (entry) scene.resize(entry.contentRect.width, entry.contentRect.height)
      })
      observer.observe(host)
      for (const event of pending.current.splice(0)) scene.trigger(event)
      scene.start()
    })

    return () => {
      disposed = true
      observer?.disconnect()
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    // The theme attribute is set by an effect higher in the tree, which runs
    // after this one. Read the new inks on the next frame, once it has landed.
    const frame = requestAnimationFrame(() => sceneRef.current?.setTheme(theme))
    return () => cancelAnimationFrame(frame)
  }, [theme])

  if (failed) {
    return (
      <p className={`racer-fallback ${className ?? ''}`}>
        This browser has no WebGL, so the racer can't be drawn here.
      </p>
    )
  }
  return <canvas ref={canvasRef} className={`racer-canvas ${className ?? ''}`} aria-hidden="true" />
}
