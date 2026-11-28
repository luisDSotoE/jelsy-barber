import { useEffect, useRef, useState } from 'react'
import { createTimeline } from 'animejs'
import { BarberPole } from './BarberIcons'
import { ms, prefersReduced } from '../motion/tokens'

const KEY = 'jb_intro_seen'

export default function IntroLoader() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined' || prefersReduced()) return false
    return !sessionStorage.getItem(KEY)
  })
  const rootRef = useRef<HTMLDivElement | null>(null)
  const lineRef = useRef<HTMLDivElement | null>(null)
  const scissorRef = useRef<HTMLDivElement | null>(null)
  const logoRef = useRef<HTMLDivElement | null>(null)

  const dismiss = () => {
    sessionStorage.setItem(KEY, '1')
    setVisible(false)
  }

  useEffect(() => {
    if (!visible || !rootRef.current) return
    const tl = createTimeline({
      defaults: { ease: 'outExpo' },
      onComplete: dismiss,
    })
    tl.add(scissorRef.current!, { translateX: ['-60px', '180px'], rotate: [-12, 8], duration: ms(420) })
      .add(lineRef.current!, { scaleX: [0, 1], opacity: [0.4, 1], duration: ms(320) }, 60)
      .add(logoRef.current!, { opacity: [0, 1], scale: [0.9, 1], duration: ms(300) }, 180)
      .add(rootRef.current!, { opacity: [1, 0], duration: ms(220) }, 680)

    return () => { tl.revert() }
  }, [visible])

  if (!visible) return null

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink bg-grain px-6">
      <div className="relative flex flex-col items-center gap-5">
        <div className="flex items-center gap-3">
          <BarberPole className="h-12 w-3" />
          <div ref={logoRef} className="opacity-0">
            <img src="/logo-jb.png" alt="Jelsy Barber" className="h-20 w-20 rounded-sm object-cover shadow-2xl" />
          </div>
          <BarberPole className="h-12 w-3" />
        </div>

        <div className="relative h-6 w-52 overflow-hidden">
          <div ref={lineRef} className="absolute left-0 top-1/2 h-[2px] w-full origin-left -translate-y-1/2 bg-brand" />
          <div ref={scissorRef} className="absolute left-0 top-1/2 -translate-y-1/2 text-white">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="6" cy="6" r="3" />
              <circle cx="6" cy="18" r="3" />
              <path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12" />
            </svg>
          </div>
        </div>

        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-white/60">Jelsy Barber · Estilo con navaja</p>
      </div>

      <button onClick={dismiss} className="mt-10 font-mono text-xs uppercase tracking-widest text-white/50 hover:text-white">
        Omitir
      </button>
    </div>
  )
}
