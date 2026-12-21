import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, MessageCircle, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { addDays, bogotaDate, cop, dayStart, errMsg, fmtDate, fmtTime, STATUS_LABEL, waLink } from '../../lib/utils'
import SlotPicker from '../../components/SlotPicker'
import type { Appointment, Service } from '../../types'

type View = 'day' | 'week' | 'month'

function range(view: View, anchor: string): [string, string] {
  if (view === 'day') return [anchor, addDays(anchor, 1)]
  if (view === 'week') {
    const dow = new Date(anchor + 'T12:00:00Z').getUTCDay()
    const s = addDays(anchor, -((dow + 6) % 7))
    return [s, addDays(s, 7)]
  }
  const [y, m] = anchor.split('-').map(Number)
  const s = `${y}-${String(m).padStart(2, '0')}-01`
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return [s, next]
}

export default function Agenda({ isOwner }: { isOwner: boolean }) {
  const [view, setView] = useState<View>('day')
  const [anchor, setAnchor] = useState(bogotaDate())
  const [rows, setRows] = useState<Appointment[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [resched, setResched] = useState<Appointment | null>(null)
  const [pay, setPay] = useState<{ a: Appointment; amount: string | number; method: string } | null>(null)
  const [manual, setManual] = useState<{ service: string; slot: string; name: string; phone: string; email: string } | null>(null)
  const [, setWa] = useState('')
  const [err, setErr] = useState('')

  const [from, to] = range(view, anchor)
  const load = () => supabase.from('appointments')
    .select('*, customers(full_name, phone, email), services(name, duration_min)')
    .gte('starts_at', dayStart(from)).lt('starts_at', dayStart(to)).order('starts_at')
    .then(({ data, error }) => {
      if (error) return setErr(errMsg(error))
      setRows((data as Appointment[]) || [])
    })
  useEffect(() => { load() }, [view, anchor])
  useEffect(() => {
    supabase.from('services').select('*').order('sort').then(({ data, error }) => {
      if (error) return setErr(errMsg(error))
      setServices((data as Service[]) || [])
    })
    supabase.from('business_settings').select('whatsapp').eq('id', 1).maybeSingle().then(({ data }) => setWa(data?.whatsapp || ''))
  }, [])

  const shift = (dir: number) => {
    if (view === 'month') { const [y, m] = anchor.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + dir, 1)); setAnchor(d.toISOString().slice(0, 10)) }
    else setAnchor(addDays(anchor, dir * (view === 'week' ? 7 : 1)))
  }

  async function setStatus(a: any, status: string) {
    if (status === 'cancelled' && !confirm('¿Cancelar esta cita? El horario quedará libre.')) return
    const { error } = await supabase.from('appointments').update({ status }).eq('id', a.id)
    if (error) return setErr(errMsg(error)); setErr(''); load()
  }

  async function complete() {
    if (!pay) return
    const { error } = await supabase.rpc('complete_appointment', {
      p_appointment: pay.a.id, p_amount: Number(pay.amount), p_method: pay.method,
    })
    if (error) return setErr(errMsg(error))
    setPay(null); setErr(''); load()
  }

  async function reschedule(iso: string) {
    if (!resched) return
    const { error } = await supabase.from('appointments').update({ starts_at: iso }).eq('id', resched.id)
    if (error) return setErr(errMsg(error))
    setResched(null); setErr(''); load()
  }

  async function createManual() {
    if (!manual) return
    const { error } = await supabase.rpc('create_appointment', {
      p_service: manual.service,
      p_starts: manual.slot,
      p_name: manual.name,
      p_phone: manual.phone,
      p_email: manual.email?.trim() || null,
    })
    if (error) return setErr(errMsg(error))
    setManual(null); setErr(''); load()
  }

  async function remove(a: Appointment) {
    if (!confirm('¿Eliminar esta cita cancelada? No se puede deshacer.')) return
    const { error } = await supabase.from('appointments').delete().eq('id', a.id)
    if (error) return setErr(errMsg(error))
    setErr(''); load()
  }

  const groups = rows.reduce((m: Record<string, Appointment[]>, r) => { const k = bogotaDate(r.starts_at); (m[k] ||= []).push(r); return m }, {})

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">Agenda</h2>
        <button className="btn btn-red btn-sm" onClick={() => setManual({ service: services[0]?.id || '', slot: '', name: '', phone: '', email: '' })}>
          <Plus size={16} /> Nueva cita
        </button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-1.5 sm:flex">
          {(['day', 'week', 'month'] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)} className={`btn btn-sm ${view === v ? 'btn-red' : 'btn-ghost'}`}>
              {v === 'day' ? 'Día' : v === 'week' ? 'Semana' : 'Mes'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button aria-label="Anterior" className="rounded-sm border border-white/15 p-2 hover:bg-white/10" onClick={() => shift(-1)}>
            <ChevronLeft size={18} />
          </button>
          <input type="date" className="input min-w-0 flex-1 sm:w-auto" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} />
          <button aria-label="Siguiente" className="rounded-sm border border-white/15 p-2 hover:bg-white/10" onClick={() => shift(1)}>
            <ChevronRight size={18} />
          </button>
          <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => setAnchor(bogotaDate())}>
            Hoy
          </button>
        </div>
      </div>
      {err && <p className="text-brand">{err}</p>}

      {manual && (
        <div className="card space-y-3">
          <h3>Registrar cita manual</h3>
          <select className="input" value={manual.service} onChange={(e) => setManual({ ...manual, service: e.target.value, slot: '' })}>
            {services.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <SlotPicker serviceId={manual.service} picked={manual.slot} onPick={(s) => setManual({ ...manual, slot: s })} />
          <input className="input" placeholder="Nombre" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} />
          <input className="input" placeholder="Teléfono" value={manual.phone} onChange={(e) => setManual({ ...manual, phone: e.target.value })} />
          <input className="input" type="email" placeholder="Correo (opcional)" value={manual.email || ''} onChange={(e) => setManual({ ...manual, email: e.target.value })} />
          <div className="flex gap-2"><button className="btn btn-red" disabled={!manual.slot || !manual.name || !manual.phone} onClick={createManual}>Guardar</button>
            <button className="btn btn-ghost" onClick={() => setManual(null)}>Cancelar</button></div>
        </div>
      )}

      {resched && (
        <div className="card space-y-3">
          <h3>Reprogramar a {resched.customers?.full_name}</h3>
          <SlotPicker serviceId={resched.service_id} onPick={reschedule} />
          <button className="btn btn-ghost" onClick={() => setResched(null)}>Cancelar</button>
        </div>
      )}

      {pay && (
        <div className="card space-y-3">
          <h3>Registrar pago · {pay.a.customers?.full_name}</h3>
          <input className="input" type="number" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
          <select className="input" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
            <option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="otro">Otro</option>
          </select>
          <div className="flex gap-2"><button className="btn btn-red" onClick={complete}>Completar y guardar pago</button>
            <button className="btn btn-ghost" onClick={() => setPay(null)}>Cancelar</button></div>
        </div>
      )}

      {rows.length === 0 && <p className="text-white/60">No hay citas en este periodo.</p>}
      {Object.keys(groups).sort().map((day) => (
        <div key={day} className="space-y-2">
          <h3 className="text-sm capitalize text-white/70">{fmtDate(groups[day][0].starts_at)}</h3>
          {groups[day].map((a: any) => {
            const open = a.status === 'pending' || a.status === 'confirmed'
            return (
              <div key={a.id} className="card space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><b>{fmtTime(a.starts_at)}</b> · {a.customers?.full_name}</div>
                  <span className={`rounded px-2 py-0.5 text-xs ${a.status === 'cancelled' || a.status === 'no_show' ? 'bg-white/10 text-white/60' : 'bg-brand/20 text-brand'}`}>{STATUS_LABEL[a.status]}</span>
                </div>
                <p className="break-words text-sm text-white/70">{a.services?.name} · {a.services?.duration_min} min · {cop(a.price)} · {a.customers?.phone}{a.customers?.email ? ` · ${a.customers.email}` : ''}</p>
                <div className="flex flex-wrap gap-2">
                  {a.status === 'pending' && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(a, 'confirmed')}>Confirmar</button>}
                  {open && <>
                    <button className="btn btn-ghost btn-sm" onClick={() => setPay({ a, amount: a.price, method: 'efectivo' })}>Completar</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setResched(a)}>Reprogramar</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setStatus(a, 'no_show')}>No asistió</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setStatus(a, 'cancelled')}>Cancelar</button>
                    <a className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer"
                      href={waLink(a.customers?.phone, `Hola, ${a.customers?.full_name}. Tu cita en Jelsy Barber ha sido registrada para el día ${fmtDate(a.starts_at)} a las ${fmtTime(a.starts_at)}. Servicio: ${a.services?.name}. ¡Te esperamos!`)}>
                      <MessageCircle size={14} /> Confirmar por WhatsApp</a>
                    <a className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer"
                      href={waLink(a.customers?.phone, `Hola, ${a.customers?.full_name}. Te recordamos que tienes una cita en Jelsy Barber dentro de 60 minutos. ¡Te esperamos!`)}>
                      <MessageCircle size={14} /> Recordar</a>
                  </>}
                  {isOwner && a.status === 'cancelled' && (
                    <button className="btn btn-ghost btn-sm text-brand" onClick={() => remove(a)}>
                      <Trash2 size={14} /> Eliminar
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
