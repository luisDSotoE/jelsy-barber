import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Bell, Mail } from 'lucide-react'
import { animate, createTimeline } from 'animejs'
import { supabase } from '../lib/supabase'
import { cop, effectivePrice, fmtDate, fmtTime, errMsg } from '../lib/utils'
import { registerClientPush, pushSupported, subscribePush } from '../lib/push'
import SlotPicker from '../components/SlotPicker'
import { BarberPole, ServiceIcon, ScissorsSvg } from '../components/BarberIcons'
import { MOTION, ms, prefersReduced } from '../motion/tokens'
import type { Appointment, Service } from '../types'

export default function Booking() {
  const [params] = useSearchParams()
  const [step, setStep] = useState(1)
  const [services, setServices] = useState<Service[]>([])
  const [svc, setSvc] = useState<Service | null>(null)
  const [slot, setSlot] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<Appointment | null>(null)
  const [pushAuto, setPushAuto] = useState(false)
  const [pushMsg, setPushMsg] = useState('')

  const stepRef = useRef<HTMLDivElement | null>(null)
  const stampRef = useRef<HTMLDivElement | null>(null)
  const ribbonRef = useRef<HTMLDivElement | null>(null)
  const scissorRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    supabase.from('services').select('*').eq('active', true).order('sort').then(({ data, error }) => {
      if (error) return setErr(errMsg(error))
      const list = (data as Service[]) || []
      setServices(list)
      const pre = list.find((x) => x.id === params.get('servicio'))
      if (pre) { setSvc(pre); setStep(2) }
    })
  }, [])

  // Transición suave entre pasos
  useEffect(() => {
    if (done || prefersReduced() || !stepRef.current) return
    const a = animate(stepRef.current, {
      opacity: [0, 1],
      translateX: [16, 0],
      duration: ms(MOTION.dur.fast),
      ease: MOTION.ease.razor,
    })
    return () => { a.revert() }
  }, [step, done])

  // Animación de confirmación: tijera corta cinta + sello CITA LISTA
  useEffect(() => {
    if (!done || prefersReduced()) return
    const tl = createTimeline({ defaults: { ease: 'outExpo' } })
    if (scissorRef.current) tl.add(scissorRef.current, { translateX: [-30, 120], rotate: [-15, 10], duration: ms(520) })
    if (ribbonRef.current) tl.add(ribbonRef.current, { scaleX: [1, 0], opacity: [1, 0.25], duration: ms(400) }, 160)
    if (stampRef.current) tl.add(stampRef.current, { scale: [1.5, 1], rotate: [-12, -4], opacity: [0, 1], duration: ms(460), ease: MOTION.ease.snap }, 240)
    return () => { tl.revert() }
  }, [done])

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const validData = name.trim().length >= 2 && phone.replace(/\D/g, '').length >= 7 && validEmail

  async function confirm() {
    if (!svc) return
    setBusy(true); setErr('')
    const subPromise =
      pushSupported() && Notification.permission !== 'denied'
        ? subscribePush().catch(() => null)
        : Promise.resolve(null)

    const [{ data, error }, sub] = await Promise.all([
      supabase.rpc('create_appointment', {
        p_service: svc.id,
        p_starts: slot,
        p_name: name,
        p_phone: phone,
        p_email: email.trim().toLowerCase(),
      }),
      subPromise,
    ])
    setBusy(false)
    if (error) { setErr(errMsg(error)); if (error.message.includes('slot_unavailable')) { setSlot(''); setStep(2) } return }

    if (sub && data?.id) {
      const { error: pushErr } = await supabase.rpc('register_client_push', {
        p_appointment: data.id,
        p_endpoint: sub.endpoint,
        p_p256dh: sub.p256dh,
        p_auth: sub.auth,
        p_token: data.manage_token ?? null,
      })
      if (!pushErr) setPushAuto(true)
    }
    setDone(data as Appointment)
  }

  async function enablePush() {
    if (!done) return
    try { await registerClientPush(done.id, done.manage_token); setPushAuto(true); setPushMsg('Listo: te avisaremos 60 minutos antes automáticamente.') }
    catch (e: any) { setPushMsg(e.message) }
  }

  if (done && svc) {
    return (
      <Shell>
        <div className="ticket-card space-y-5 text-center">
          <div className="relative mx-auto flex h-12 w-40 items-center justify-center overflow-hidden">
            <div ref={ribbonRef} className="h-[3px] w-full origin-right barber-pole-horizontal" />
            <div ref={scissorRef} className="absolute left-0 text-white">
              <ScissorsSvg size={22} />
            </div>
          </div>

          <div ref={stampRef} className="mx-auto inline-flex items-center gap-2 rounded-sm border-2 border-brand bg-brand/15 px-4 py-1.5 font-display text-sm uppercase tracking-widest text-brand">
            <Check size={16} /> Cita lista
          </div>

          <h2 className="text-2xl">¡Cita registrada!</h2>
          <div className="rounded-sm border border-white/10 bg-ink p-3.5 text-sm">
            <p className="font-bold text-white">{svc.name}</p>
            <p className="mt-1 capitalize text-white/80">{fmtDate(slot)} · {fmtTime(slot)}</p>
            <p className="mt-1 font-mono text-lg font-bold text-brand">{cop(done.price)}</p>
          </div>
          <p className="text-xs text-white/60">Tu cita queda pendiente hasta que el barbero la confirme.</p>

          <p className="rounded-sm border border-white/15 bg-ink px-3 py-2 text-xs text-white/80">
            <Mail size={14} className="mr-1.5 inline text-brass" />
            Te enviaremos confirmación y recordatorio a <span className="font-mono text-white">{email.trim().toLowerCase()}</span>.
          </p>

          {pushAuto ? (
            <p className="rounded-sm border border-brand/40 bg-brand/10 px-3 py-2 text-xs text-white/85">
              <Bell size={14} className="mr-1.5 inline text-brand" />
              Recordatorio en navegador activado: te avisaremos 60 minutos antes de tu cita.
            </p>
          ) : pushSupported() && (
            <button className="btn btn-ghost w-full" onClick={enablePush}>
              <Bell size={18} /> Activar recordatorio en navegador (60 min antes)
            </button>
          )}
          {pushMsg && <p className="text-sm text-white/75">{pushMsg}</p>}
          {done.manage_token && (
            <Link to={`/cita/${done.id}?token=${done.manage_token}`} className="btn btn-ghost w-full">
              Ver estado o cancelar cita
            </Link>
          )}
          <Link to="/" className="btn btn-red w-full">Volver al inicio</Link>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      {/* Barra de progreso estilo poste de barbero */}
      <div className="mb-6">
        <div className="mb-1.5 flex justify-between font-mono text-[11px] uppercase tracking-wider text-white/60">
          <span>Paso {step} de 4</span>
          <span className="text-brass">{Math.round((step / 4) * 100)}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-coal">
          <div className="h-full barber-pole-horizontal transition-all duration-300" style={{ width: `${(step / 4) * 100}%` }} />
        </div>
      </div>

      {step > 1 && (
        <button className="mb-4 flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-white/70 hover:text-white" onClick={() => setStep(step - 1)}>
          <ArrowLeft size={14} /> Atrás
        </button>
      )}

      <div ref={stepRef}>
        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-2xl">1. Elige tu servicio</h2>
            {services.map((v) => (
              <button key={v.id} onClick={() => { setSvc(v); setSlot(''); setStep(2) }} className="ticket-card w-full text-left transition hover:border-brand">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-bold">
                    <ServiceIcon name={v.name} className="text-brand" /> {v.name}
                  </span>
                  <span className="font-mono font-bold text-brand">{cop(v.price)}</span>
                </div>
                <p className="mt-1 text-sm text-white/60">{v.description} · {v.duration_min} min</p>
                {v.sunday_price != null && <p className="mt-1 font-mono text-xs text-brass">Domingos: {cop(v.sunday_price)}</p>}
              </button>
            ))}
          </div>
        )}

        {step === 2 && svc && (
          <div className="space-y-3">
            <h2 className="text-2xl">2. Fecha y hora</h2>
            <p className="font-mono text-xs uppercase tracking-wider text-brass">{svc.name} · {svc.duration_min} min</p>
            <SlotPicker serviceId={svc.id} picked={slot} onPick={(s) => { setSlot(s); setStep(3) }} />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-2xl">3. Tus datos</h2>
            <div><label className="label">Nombre completo</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
            <div><label className="label">Teléfono</label><input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></div>
            <div>
              <label className="label">Correo electrónico</label>
              <input className="input" type="email" placeholder="tu@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <p className="mt-1 text-xs text-white/55">Para enviarte la confirmación y el recordatorio de tu cita.</p>
            </div>
            <button className="btn btn-red w-full" disabled={!validData} onClick={() => setStep(4)}>Continuar</button>
          </div>
        )}

        {step === 4 && svc && (
          <div className="space-y-4">
            <h2 className="text-2xl">4. Confirma tu cita</h2>
            <div className="ticket-card space-y-2">
              <p className="font-display text-lg">{svc.name}</p>
              <p className="capitalize text-white/85">{fmtDate(slot)} · {fmtTime(slot)}</p>
              <p className="font-mono text-sm text-brand">{svc.duration_min} minutos · {cop(effectivePrice(svc, slot))}</p>
              <p className="border-t border-white/10 pt-2 text-sm text-white/70">{name} · {phone} · {email.trim().toLowerCase()}</p>
            </div>
            {err && <p className="text-brand">{err}</p>}
            <button className="btn btn-red w-full" disabled={busy} onClick={confirm}>{busy ? 'Guardando…' : 'Confirmar cita'}</button>
          </div>
        )}
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink bg-grain">
      <div className="h-[3px] w-full barber-pole-horizontal opacity-85" />
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link to="/" className="mb-6 flex items-center gap-2.5">
          <BarberPole className="h-8 w-2" />
          <img src="/logo-jb.png" alt="Jelsy Barber" className="h-10 w-10 rounded-sm border border-white/15 object-cover" />
          <span className="font-display text-lg">JELSY BARBER</span>
        </Link>
        {children}
      </div>
    </div>
  )
}
