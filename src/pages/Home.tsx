import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X, MapPin, Clock, MessageCircle, Instagram, Facebook, Music2, Calendar } from 'lucide-react'
import { animate, splitText, stagger } from 'animejs'
import { supabase } from '../lib/supabase'
import { cop, safeHttpUrl, waLink } from '../lib/utils'
import { useSettings } from '../lib/hooks'
import { BarberPole, RazorDivider, RazorSvg, ScissorsSvg } from '../components/BarberIcons'
import IntroLoader from '../components/IntroLoader'
import BarberCursor from '../components/BarberCursor'
import ServiceTicket from '../components/ServiceTicket'
import { observeOnce, useMagnetic, useMouseParallax, useReveal } from '../motion/hooks'
import { MOTION, ms, isMobileViewport, prefersReduced } from '../motion/tokens'
import type { GalleryItem, Product, Service } from '../types'

const links = [
  ['inicio', 'Inicio'],
  ['servicios', 'Servicios'],
  ['galeria', 'Galería'],
  ['nosotros', 'Sobre nosotros'],
  ['contacto', 'Contacto'],
]

export default function Home() {
  const s = useSettings()
  const [open, setOpen] = useState(false)
  const [services, setServices] = useState<Service[]>([])
  const [gallery, setGallery] = useState<GalleryItem[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null)

  const heroTitleRef = useRef<HTMLHeadingElement | null>(null)
  const heroPhotoRef = useRef<HTMLDivElement | null>(null)
  const servicesGridRef = useRef<HTMLDivElement | null>(null)
  const mobileMenuRef = useRef<HTMLElement | null>(null)
  const ctaRef = useMagnetic<HTMLAnchorElement>(0.22)
  const photoParallaxRef = useMouseParallax<HTMLDivElement>(14)
  const aboutRef = useReveal<HTMLElement>({ y: 24 })
  const contactRef = useReveal<HTMLElement>({ y: 24 })

  useEffect(() => {
    supabase.from('services').select('*').eq('active', true).order('sort').then(({ data }) => setServices((data as Service[]) || []))
    supabase.from('gallery').select('*').order('sort').then(({ data }) => setGallery((data as GalleryItem[]) || []))
    supabase.from('products').select('*').eq('available', true).order('created_at').then(({ data }) => setProducts((data as Product[]) || []))
  }, [])

  // Animación de Hero: SplitText con efecto navaja + máscara diagonal en foto
  useEffect(() => {
    if (prefersReduced()) return
    const cleanups: (() => void)[] = []

    if (heroTitleRef.current) {
      const split = splitText(heroTitleRef.current, { chars: true })
      const a = animate(split.chars, {
        opacity: [0, 1],
        translateY: [32, 0],
        rotateZ: [-6, 0],
        duration: ms(MOTION.dur.base),
        delay: stagger(28),
        ease: MOTION.ease.razor,
      })
      cleanups.push(() => { a.revert(); split.revert() })
    }

    if (heroPhotoRef.current) {
      const p = animate(heroPhotoRef.current, {
        opacity: [0, 1],
        translateX: [28, 0],
        duration: ms(MOTION.dur.slow),
        ease: MOTION.ease.razor,
      })
      cleanups.push(() => p.revert())
    }

    return () => cleanups.forEach((fn) => fn())
  }, [])

  // Entrada escalonada de tickets de servicios al entrar en pantalla (una sola vez)
  useEffect(() => {
    const grid = servicesGridRef.current
    if (!services.length || prefersReduced() || !grid) return
    const cards = grid.querySelectorAll('.svc-ticket')
    if (!cards.length) return
    let anim: { revert: () => void } | null = null
    const stop = observeOnce(grid, () => {
      anim = animate(cards, {
        opacity: [0, 1],
        translateY: [20, 0],
        duration: ms(MOTION.dur.base),
        delay: stagger(MOTION.staggerStep),
        ease: MOTION.ease.razor,
      })
    })
    return () => {
      stop()
      anim?.revert()
    }
  }, [services])

  // Menú móvil con cortina y enlaces escalonados
  useEffect(() => {
    if (!open || prefersReduced() || !mobileMenuRef.current) return
    const items = mobileMenuRef.current.querySelectorAll('a')
    const a = animate(items, {
      opacity: [0, 1],
      translateX: [-16, 0],
      duration: ms(MOTION.dur.fast),
      delay: stagger(45),
      ease: MOTION.ease.razor,
    })
    return () => { a.revert() }
  }, [open])

  const wa = s.whatsapp ? waLink(s.whatsapp, 'Hola, quiero información sobre Jelsy Barber.') : ''
  const mapAddress = s.address || 'CL 2 CR 3-62, La Mata, Chimichagua, Cesar, Colombia'
  const mapQuery = s.address || 'Cra. 2 A # 5-3, La Mata, Chimichagua, Cesar, Colombia'
  const showParticles = !prefersReduced() && !isMobileViewport()

  return (
    <div className="min-h-screen bg-ink bg-grain pb-24 md:pb-0">
      <IntroLoader />
      <BarberCursor />

      {/* Encabezado */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink/95">
        <div className="h-[3px] w-full barber-pole-horizontal opacity-85" />
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
          <a href="#inicio" className="flex items-center gap-2.5">
            <img src="/logo-jb.png" alt="Jelsy Barber" className="h-11 w-11 rounded-sm object-cover border border-white/15" />
            <div>
              <span className="font-display text-lg tracking-wide">JELSY BARBER</span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-brass">Barbería</span>
            </div>
          </a>

          <nav className="hidden items-center gap-6 md:flex">
            {links.map(([id, l]) => (
              <a key={id} href={`#${id}`} className="text-sm font-medium text-white/75 transition hover:text-white">
                {l}
              </a>
            ))}
            <Link to="/reservar" className="btn btn-red btn-sm">Reservar cita</Link>
          </nav>

          <button className="p-2 md:hidden" aria-label="Menú" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>

        {open && (
          <nav ref={mobileMenuRef} className="flex flex-col gap-1 border-t border-white/10 bg-coal px-4 py-4 md:hidden">
            {links.map(([id, l]) => (
              <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className="border-b border-white/5 py-2.5 text-base font-medium text-white/90">
                {l}
              </a>
            ))}
            <Link to="/reservar" onClick={() => setOpen(false)} className="btn btn-red mt-3">Reservar cita</Link>
          </nav>
        )}
      </header>

      {/* Hero */}
      <section id="inicio" className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden px-4 py-12 md:grid-cols-2 md:py-20">
        {showParticles && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-20" aria-hidden="true">
            <div className="absolute left-[12%] top-[18%] h-1 w-6 rotate-45 bg-brass/70" />
            <div className="absolute left-[46%] top-[12%] h-1 w-4 -rotate-12 bg-white/40" />
            <div className="absolute right-[10%] bottom-[16%] h-1 w-7 rotate-[30deg] bg-brand/60" />
          </div>
        )}

        <div className="relative z-10">
          <div className="mb-4 inline-flex items-center gap-2 border border-white/15 bg-coal px-3 py-1 font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            <BarberPole className="h-4 w-1.5" /> Corte · Barba · Pigmento
          </div>
          <h1 ref={heroTitleRef} className="font-display text-5xl leading-[0.92] extrude sm:text-6xl md:text-7xl">
            JELSY<br />BARBER
          </h1>
          <p className="mt-6 max-w-md border-l-2 border-brand pl-4 text-lg text-cream/85">
            {s.tagline || 'Tu corte, bien hecho. Reserva tu hora y llega sin esperas.'}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link ref={ctaRef} to="/reservar" className="btn btn-red">
              <ScissorsSvg size={18} /> Reservar mi cita
            </Link>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="btn btn-ghost">
                <MessageCircle size={18} /> WhatsApp
              </a>
            )}
          </div>
        </div>

        <div ref={heroPhotoRef} className="relative mx-auto w-full max-w-sm">
          <div ref={photoParallaxRef} className="relative transition-transform duration-150 ease-out">
            <div className="absolute -bottom-3 -right-3 h-full w-full rounded-sm border-2 border-brand bg-brand/20" />
            <div className="absolute -left-2 -top-2 h-8 w-8 border-l-2 border-t-2 border-brass" />
            <img
              src="/barbero.jpg"
              alt="Jelsy, barbero"
              decoding="async"
              className="relative aspect-[4/5] w-full rounded-sm object-cover"
            />
          </div>
        </div>
      </section>

      <RazorDivider />

      {/* Servicios */}
      <section id="servicios" className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-brass">Tarifario oficial</p>
            <h2 className="mt-1 text-3xl sm:text-4xl">Servicios</h2>
          </div>
          <p className="font-mono text-xs uppercase tracking-wider text-white/60">Todos incluyen mascarilla</p>
        </div>

        <div ref={servicesGridRef} className="mt-8 grid gap-5 sm:grid-cols-2">
          {services.map((v, idx) => (
            <ServiceTicket key={v.id} v={v} index={idx} />
          ))}
        </div>
      </section>

      <RazorDivider />

      {/* Galería */}
      <section id="galeria" className="mx-auto max-w-6xl px-4 py-14">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-brass">Trabajos reales</p>
        <h2 className="mt-1 text-3xl sm:text-4xl">Galería</h2>

        {gallery.length === 0 ? (
          <div className="card mt-6 flex flex-col items-center gap-3 py-12 text-center">
            <RazorSvg size={32} className="text-brass" />
            <p className="font-display text-lg">Aún no hay fotos publicadas</p>
            <p className="max-w-sm text-sm text-white/60">
              Las fotografías reales de los cortes se suben directamente desde el panel de administración.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
            {gallery.map((g, i) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setLightbox(g)}
                className={`group relative overflow-hidden rounded-sm border border-white/10 bg-coal text-left ${i === 0 ? 'col-span-2 md:col-span-1' : ''}`}
              >
                <img
                  src={g.image_url}
                  alt={g.caption || 'Corte realizado en Jelsy Barber'}
                  loading="lazy"
                  className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {g.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3">
                    <p className="text-sm font-medium text-white">{g.caption}</p>
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-h-[90vh] max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              aria-label="Cerrar imagen"
              onClick={() => setLightbox(null)}
              className="absolute right-0 -top-11 rounded-sm bg-coal p-2 text-white hover:bg-brand"
            >
              <X size={20} />
            </button>
            <img src={lightbox.image_url} alt={lightbox.caption || 'Corte'} className="max-h-[80vh] rounded-sm object-contain" />
            {lightbox.caption && <p className="mt-2 text-center text-sm text-white/80">{lightbox.caption}</p>}
          </div>
        </div>
      )}

      <RazorDivider />

      {/* Sobre nosotros */}
      <section ref={aboutRef} id="nosotros" className="mx-auto grid max-w-6xl items-center gap-10 overflow-x-clip px-4 py-14 md:grid-cols-2">
        <div className="relative mx-auto w-full max-w-sm">
          <div className="absolute -left-3 -top-3 h-full w-full rounded-sm border border-brass/50" />
          <img
            src="/barbero-about.jpg"
            alt="Jelsy"
            loading="lazy"
            className="relative aspect-square w-full rounded-sm object-cover object-top"
          />
          <div className="absolute -bottom-3 right-4 flex items-center gap-2 rounded-sm border border-white/15 bg-ink px-3 py-1.5">
            <BarberPole className="h-5 w-2" />
            <span className="font-mono text-xs uppercase tracking-widest text-white">Jelsy Barber</span>
          </div>
        </div>

        <div>
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-brass">El barbero</p>
          <h2 className="mt-1 text-3xl sm:text-4xl">Sobre nosotros</h2>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-cream/85">
            {s.about || 'Jelsy Barber es una barbería donde cada corte se hace con atención al detalle.'}
          </p>
        </div>
      </section>

      {/* Productos */}
      {products.length > 0 && (
        <>
          <RazorDivider />
          <section id="productos" className="mx-auto max-w-6xl px-4 py-14">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-brass">Vitrina</p>
            <h2 className="mt-1 text-3xl sm:text-4xl">Productos</h2>
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              {products.map((p) => (
                <div key={p.id} className="card overflow-hidden p-0">
                  {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" className="aspect-square w-full object-cover" />}
                  <div className="p-3.5">
                    <h3 className="text-sm">{p.name}</h3>
                    {p.description && <p className="mt-1 text-xs text-white/60">{p.description}</p>}
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="font-mono font-bold text-brand">{p.price != null ? cop(p.price) : ''}</span>
                      {!p.available && <span className="rounded-sm bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-white/60">Agotado</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <RazorDivider />

      {/* Contacto */}
      <section ref={contactRef} id="contacto" className="mx-auto max-w-6xl px-4 py-14">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-brass">Encuéntranos</p>
        <h2 className="mt-1 text-3xl sm:text-4xl">Contacto</h2>

        <div className="card mt-6 grid gap-6 md:grid-cols-2">
          <div className="space-y-3 text-white/85">
            {s.address && <p><MapPin className="mr-2 inline text-brand" size={18} />{s.address}</p>}
            {s.schedule_text && <p className="whitespace-pre-line"><Clock className="mr-2 inline text-brand" size={18} />{s.schedule_text}</p>}
            {s.whatsapp && <p><MessageCircle className="mr-2 inline text-brand" size={18} />{s.whatsapp}</p>}
            {!s.address && !s.schedule_text && !s.whatsapp && (
              <p className="text-white/55">Los datos de contacto y horarios visibles se configuran desde el panel administrativo.</p>
            )}
            <div className="flex gap-4 pt-2">
              {safeHttpUrl(s.instagram) && <a href={safeHttpUrl(s.instagram)} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:text-brand"><Instagram /></a>}
              {safeHttpUrl(s.facebook) && <a href={safeHttpUrl(s.facebook)} target="_blank" rel="noreferrer" aria-label="Facebook" className="hover:text-brand"><Facebook /></a>}
              {safeHttpUrl(s.tiktok) && <a href={safeHttpUrl(s.tiktok)} target="_blank" rel="noreferrer" aria-label="TikTok" className="hover:text-brand"><Music2 /></a>}
            </div>
          </div>

          <div className="flex flex-col items-start justify-center gap-3 md:items-end">
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="btn btn-ghost">
                <MessageCircle size={18} /> Escribir por WhatsApp
              </a>
            )}
            <Link to="/reservar" className="btn btn-red">
              <Calendar size={18} /> Reservar cita
            </Link>
          </div>
        </div>

        <div className="ticket-card mt-6 overflow-hidden p-0">
          <div className="h-[3px] w-full barber-pole-horizontal opacity-90" />
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-coal px-4 py-3.5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-brass">Ubicación oficial</p>
              <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-white">
                <MapPin size={16} className="shrink-0 text-brand" /> {mapAddress}
              </p>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-red btn-sm"
            >
              <MapPin size={14} /> Cómo llegar
            </a>
          </div>
          <div className="relative">
            <iframe
              title="Ubicación de Jelsy Barber"
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
              className="h-64 w-full border-0 grayscale-[25%] contrast-110 md:h-80"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-sm border border-white/15 bg-ink/90 px-3 py-1.5 backdrop-blur">
              <BarberPole className="h-4 w-1.5" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-white">Jelsy Barber · La Mata</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-6 text-center font-mono text-xs text-white/50">
        © {new Date().getFullYear()} Jelsy Barber · <Link to="/admin" className="underline hover:text-white">Administración</Link>
      </footer>

      {/* Barra fija inferior en móvil */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-white/15 bg-ink/95 px-4 py-2.5 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <BarberPole className="h-6 w-2" />
          <span className="font-display text-sm">JELSY BARBER</span>
        </div>
        <Link to="/reservar" className="btn btn-red btn-sm animate-pulse">
          Reservar
        </Link>
      </div>
    </div>
  )
}
