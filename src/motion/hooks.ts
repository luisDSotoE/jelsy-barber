import { useEffect, useRef } from 'react'
import { animate } from 'animejs'
import { MOTION, ms, prefersReduced, isMobileViewport, isFinePointer } from './tokens'

/** Observa entrada una sola vez sin mantener listeners continuos de scroll. */
export function observeOnce(el: Element, onEnter: () => void, rootMargin = '0px 0px -40px 0px') {
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect()
        onEnter()
      }
    },
    { rootMargin }
  )
  io.observe(el)
  return () => io.disconnect()
}

/** Revela un elemento al entrar al viewport usando transform + opacity. */
export function useReveal<T extends HTMLElement>(opts?: { y?: number; delay?: number }) {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReduced()) return
    el.style.opacity = '0'
    let anim: { revert: () => void } | null = null
    const stop = observeOnce(el, () => {
      anim = animate(el, {
        opacity: [0, 1],
        translateY: [opts?.y ?? 20, 0],
        duration: ms(MOTION.dur.base),
        delay: ms(opts?.delay ?? 0),
        ease: MOTION.ease.razor,
      })
    })
    return () => {
      stop()
      anim?.revert()
    }
  }, [opts?.y, opts?.delay])

  return ref
}

/** Conteo numérico directo en el DOM (cero re-renders de React durante la animación). */
export function useCountUp(target: number, formatter?: (n: number) => string) {
  const ref = useRef<HTMLElement | null>(null)
  const initialText = formatter ? formatter(target) : String(target)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.textContent = initialText
    if (prefersReduced()) return

    const obj = { val: 0 }
    let anim: { revert: () => void } | null = null
    const stop = observeOnce(el, () => {
      anim = animate(obj, {
        val: target,
        duration: ms(MOTION.dur.base),
        ease: 'outExpo',
        onUpdate: () => {
          const rounded = Math.round(obj.val)
          el.textContent = formatter ? formatter(rounded) : String(rounded)
        },
      })
    })
    return () => {
      stop()
      anim?.revert()
    }
  }, [target, initialText])

  return { ref, text: initialText }
}

/** Parallax suave al mover el mouse (solo en escritorio con puntero fino). */
export function useMouseParallax<T extends HTMLElement>(strength = 12) {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReduced() || isMobileViewport() || !isFinePointer()) return
    let raf = 0
    const onMove = (e: MouseEvent) => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth - 0.5) * strength
        const y = (e.clientY / window.innerHeight - 0.5) * strength
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
        raf = 0
      })
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMove)
    }
  }, [strength])

  return ref
}

/** Botón magnético sutil en escritorio. */
export function useMagnetic<T extends HTMLElement>(strength = 0.22) {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReduced() || !isFinePointer()) return
    const move = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      const dx = (e.clientX - (r.left + r.width / 2)) * strength
      const dy = (e.clientY - (r.top + r.height / 2)) * strength
      el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`
    }
    const leave = () => {
      animate(el, { translateX: 0, translateY: 0, duration: ms(260), ease: 'outBack(1.5)' })
    }
    el.addEventListener('mousemove', move, { passive: true })
    el.addEventListener('mouseleave', leave)
    return () => {
      el.removeEventListener('mousemove', move)
      el.removeEventListener('mouseleave', leave)
    }
  }, [strength])

  return ref
}
