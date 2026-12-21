import { useEffect, useRef } from 'react'
import { animate, svg } from 'animejs'
import { MOTION, ms, prefersReduced } from '../motion/tokens'
import { observeOnce } from '../motion/hooks'

type IconProps = { className?: string; size?: number }

export function ScissorsSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.12 15.88" />
      <path d="M14.47 14.48 20 20" />
      <path d="M8.12 8.12 12 12" />
    </svg>
  )
}

export function RazorSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 19c2-2 6.5-6.5 9-9l8.5-4.5-3.5 6.5L8 21l-5-2Z" />
      <path d="m11 11 2 2" />
      <path d="M4 20h15" />
    </svg>
  )
}

export function CombSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="4" y="4" width="16" height="4" rx="1" />
      <path d="M6 8v10M9 8v10M12 8v10M15 8v10M18 8v10" />
    </svg>
  )
}

export function BrushSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M7 10c0-3.5 2-6 5-6s5 2.5 5 6H7Z" />
      <path d="M8 10h8l-1 4H9l-1-4Z" />
      <path d="M9 14h6l1 6H8l1-6Z" />
    </svg>
  )
}

export function ClipperSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M7 3v3M10 3v3M14 3v3M17 3v3" />
      <rect x="6" y="6" width="12" height="15" rx="3" />
      <circle cx="12" cy="14" r="1.5" />
    </svg>
  )
}

export function InstagramSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

export function FacebookSvg({ className = '', size = 24 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

/** Elige el SVG temático apropiado según el nombre del servicio. */
export function ServiceIcon({ name, className = '' }: { name: string; className?: string }) {
  const n = name.toLowerCase()
  if (n.includes('barba') && n.includes('pigmento')) return <BrushSvg className={className} size={22} />
  if (n.includes('barba')) return <RazorSvg className={className} size={22} />
  if (n.includes('pigmento')) return <CombSvg className={className} size={22} />
  return <ScissorsSvg className={className} size={22} />
}

/** Poste de barbero compacto vertical (para intro, menú o acentos). */
export function BarberPole({ className = 'h-10 w-3' }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-full border border-white/30 bg-ink ${className}`} aria-hidden="true">
      <div className="barber-pole-track absolute inset-x-0 top-0 h-[200%]" />
    </div>
  )
}

/** Divisor entre secciones: tira de corte + trazo de navaja animado al hacer scroll. */
export function RazorDivider() {
  const pathRef = useRef<SVGPathElement | null>(null)

  useEffect(() => {
    const p = pathRef.current
    if (!p || prefersReduced()) return
    let anim: { revert: () => void } | null = null
    const stop = observeOnce(p, () => {
      const [drawable] = svg.createDrawable(p)
      anim = animate(drawable, {
        draw: ['0 0', '0 1'],
        duration: ms(MOTION.dur.base),
        ease: 'outExpo',
      })
    })
    return () => {
      stop()
      anim?.revert()
    }
  }, [])

  return (
    <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2" aria-hidden="true">
      <div className="h-[3px] w-16 rounded-full barber-pole-horizontal" />
      <svg className="h-4 flex-1" viewBox="0 0 600 12" preserveAspectRatio="none" fill="none">
        <path ref={pathRef} d="M0 6 L600 6" stroke="rgba(247,245,240,0.22)" strokeWidth="1.5" strokeDasharray="6 6" />
      </svg>
      <RazorSvg size={18} className="text-brass shrink-0" />
    </div>
  )
}
