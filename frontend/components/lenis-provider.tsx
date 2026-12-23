'use client'

import { useEffect } from 'react'
import Lenis from 'lenis'

export function LenisProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true,
    })

    const observer = new ResizeObserver(() => lenis.resize())
    observer.observe(document.body)

    return () => {
      observer.disconnect()
      lenis.destroy()
    }
  }, [])

  return children
}
