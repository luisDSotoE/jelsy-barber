/**
 * Control centralizado de animaciones (anime.js v4).
 * Ajusta `speed` (ej: 0.8 más rápido, 1.5 más lento) para cambiar toda la cadencia.
 */
export const MOTION = {
  speed: 1,
  dur: {
    fast: 320,
    base: 620,
    slow: 920,
    introMax: 1650,
  },
  ease: {
    razor: 'outExpo',
    snap: 'outBack(1.35)',
    smooth: 'outQuad',
  },
  staggerStep: 65,
} as const

export const ms = (n: number) => Math.round(n * MOTION.speed)

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const isMobileViewport = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

export const isFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
