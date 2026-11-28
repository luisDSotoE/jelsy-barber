import { useEffect, useRef } from 'react'
import { isFinePointer, prefersReduced } from '../motion/tokens'

/** Cursor tijera exclusivo para escritorio con puntero fino. */
export default function BarberCursor() {
  const ref = useRef<HTMLDivElement | null>(null)
  const bladeARef = useRef<SVGPathElement | null>(null)
  const bladeBRef = useRef<SVGPathElement | null>(null)

  useEffect(() => {
    if (!isFinePointer() || prefersReduced()) return
    const el = ref.current
    if (!el) return
    document.documentElement.classList.add('has-barber-cursor')

    let hovering = false
    let pressed = false

    const apply = (x: number, y: number) => {
      const scale = pressed ? 0.86 : hovering ? 1.28 : 1
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`
      el.style.opacity = '1'
      if (bladeARef.current && bladeBRef.current) {
        bladeARef.current.style.transform = pressed ? 'rotate(9deg)' : 'rotate(0deg)'
        bladeBRef.current.style.transform = pressed ? 'rotate(-9deg)' : 'rotate(0deg)'
      }
    }

    let lastX = -100, lastY = -100, raf = 0
    const onMove = (e: MouseEvent) => {
      lastX = e.clientX; lastY = e.clientY
      const t = e.target as HTMLElement | null
      hovering = !!t?.closest('a, button, [role="button"], input, select')
      if (raf) return
      raf = requestAnimationFrame(() => {
        apply(lastX, lastY)
        raf = 0
      })
    }
    const onDown = () => { pressed = true; apply(lastX, lastY) }
    const onUp = () => { pressed = false; apply(lastX, lastY) }
    const onLeave = () => { el.style.opacity = '0' }

    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    document.addEventListener('mouseleave', onLeave)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      document.documentElement.classList.remove('has-barber-cursor')
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[60] -ml-3 -mt-3 opacity-0 will-change-transform"
    >
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#f7f5f0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
        <circle cx="6" cy="6" r="2.6" stroke="#e11d2e" />
        <circle cx="6" cy="18" r="2.6" stroke="#e11d2e" />
        <path ref={bladeARef} d="M20 4 8.12 15.88" style={{ transformOrigin: '11px 12px', transition: 'transform 90ms ease' }} />
        <path ref={bladeBRef} d="M8.12 8.12 20 20" style={{ transformOrigin: '11px 12px', transition: 'transform 90ms ease' }} />
      </svg>
    </div>
  )
}
