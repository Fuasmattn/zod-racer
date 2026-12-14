import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import type { Theme } from '../racer/blueprint'
import type { FooterEvent, RunRacerScene } from './runRacerScene'

export type { FooterEvent } from './runRacerScene'

export type RunRacerHandle = {
  event: (e: FooterEvent) => void
}

export type RunRacerProps = {
  ref?: Ref<RunRacerHandle>
  theme: Theme
  className?: string
  /** the current topic's Zod calls, drawn as passing ground marks */
  motifs?: readonly string[]
}

/**
 * The ZR-1 in the editor's footer, flying alongside the run button. three.js
 * is imported on mount, so the editor never waits on it; events fired before
 * the scene is ready are held and replayed in order. With no WebGL the strip
 * simply stays empty — it is scenery, not interface.
 */
export default function RunRacer({ ref, theme, className, motifs }: RunRacerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<RunRacerScene | null>(null)
  const pending = useRef<FooterEvent[]>([])
  const latestTheme = useRef(theme)
  latestTheme.current = theme
  const latestMotifs = useRef(motifs)
  latestMotifs.current = motifs

  useImperativeHandle(
    ref,
    () => ({
      event: (e) => {
        if (sceneRef.current) sceneRef.current.event(e)
        else pending.current.push(e)
      },
    }),
    [],
  )

  useEffect(() => {
    let disposed = false
    let observer: ResizeObserver | null = null

    void import('./runRacerScene').then(({ RunRacerScene }) => {
      const canvas = canvasRef.current
      const host = canvas?.parentElement
      if (disposed || !canvas || !host) return
      let scene: RunRacerScene
      try {
        scene = new RunRacerScene(canvas, {
          theme: latestTheme.current,
          tokenSource: document.documentElement,
        })
      } catch {
        return
      }
      sceneRef.current = scene
      scene.resize(host.clientWidth, host.clientHeight)
      observer = new ResizeObserver(([entry]) => {
        if (!entry) return
        const { width, height } = entry.contentRect
        // A hidden lane measures 0×0, and a zero height would divide the
        // camera's aspect by nothing. Hold the last good size until it
        // is on screen again.
        if (width > 0 && height > 0) scene.resize(width, height)
      })
      observer.observe(host)
      if (latestMotifs.current) scene.setMotifs(latestMotifs.current)
      // the marks are text: once the real face arrives, draw them again in it
      void document.fonts?.ready.then(() => {
        if (!disposed && latestMotifs.current) sceneRef.current?.setMotifs(latestMotifs.current)
      })
      for (const e of pending.current.splice(0)) scene.event(e)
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
    // the theme attribute lands after this effect; read the new inks next frame
    const frame = requestAnimationFrame(() => sceneRef.current?.setTheme(theme))
    return () => cancelAnimationFrame(frame)
  }, [theme])

  useEffect(() => {
    if (motifs) sceneRef.current?.setMotifs(motifs)
  }, [motifs])

  return (
    <div className={`run-racer ${className ?? ''}`} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  )
}
