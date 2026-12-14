import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

/**
 * One quiet line, once: the service worker has finished precaching, so the
 * whole game now works without a network. In dev there is no service worker
 * and registerSW is a no-op, so the line never appears there.
 */
export default function OfflineReady() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    registerSW({ onOfflineReady: () => setShown(true) })
  }, [])

  useEffect(() => {
    if (!shown) return
    const id = window.setTimeout(() => setShown(false), 6000)
    return () => window.clearTimeout(id)
  }, [shown])

  if (!shown) return null
  return (
    <p className="offline-ready" role="status">
      available offline
    </p>
  )
}
