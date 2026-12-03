import { useEffect, useRef } from 'react'
import { animate, stagger } from 'animejs'
import { cop } from '../lib/utils'
import { MOTION, ms, prefersReduced } from '../motion/tokens'

/** Gráfico de barras simple con animación de crecimiento vertical. */
export default function Bars({ data }: { data: { label: string; value: number }[] }) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))

  useEffect(() => {
    if (prefersReduced() || !wrapRef.current) return
    const bars = wrapRef.current.querySelectorAll('.jb-bar')
    if (!bars.length) return
    const a = animate(bars, {
      scaleY: [0, 1],
      duration: ms(MOTION.dur.base),
      delay: stagger(35),
      ease: MOTION.ease.razor,
    })
    return () => { a.revert() }
  }, [data])

  return (
    <div className="overflow-x-auto pb-1">
      <div ref={wrapRef} className="flex h-40 min-w-full items-end gap-2">
        {data.map((d) => (
          <div key={d.label} className="flex min-w-[44px] flex-1 flex-col items-center justify-end gap-1" title={cop(d.value)}>
            <span className="whitespace-nowrap font-mono text-[10px] text-white/60">{d.value ? cop(d.value) : ''}</span>
            <div
              className="jb-bar w-full origin-bottom rounded-t-sm bg-brand"
              style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 4 : 1 }}
            />
            <span className="whitespace-nowrap font-mono text-[10px] text-white/60">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
