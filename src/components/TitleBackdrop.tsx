import { useEffect, useRef } from 'react'
import { TitleBackdropScene } from './titleBackdropScene'

export type TitleBackdropProps = {
  /** shown on the title screen, faded out everywhere else */
  shown: boolean
}

/**
 * The canyon behind the title screen's own reading column — a separate,
 * lightweight 2D canvas rather than a growth spurt on the ZR-1's own lane, so
 * the ship never has to change size to make room for it. Always mounted,
 * behind the grid and everything else; `shown` only fades it.
 */
export default function TitleBackdrop({ shown }: TitleBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<TitleBackdropScene | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const scene = new TitleBackdropScene(canvas)
    sceneRef.current = scene
    scene.start()
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.setShown(shown)
  }, [shown])

  return <canvas ref={canvasRef} className="title-backdrop" aria-hidden="true" />
}
