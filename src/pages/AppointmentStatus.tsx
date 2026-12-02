import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Calendar, CheckCircle2, Clock, XCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { cop, errMsg, fmtDate, fmtTime, STATUS_LABEL } from '../lib/utils'
import { BarberPole } from '../components/BarberIcons'
import type { ClientAppointmentView } from '../types'

export default function AppointmentStatus() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const token = params.get('token') || ''

  const [appt, setAppt] = useState<ClientAppointmentView | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!id || !token) {
      setErr('Enlace inválido o incompleto.')
      setLoading(false)
      return
    }
    setLoading(true)
    supabase
      .rpc('get_client_appointment', { p_id: id, p_token: token })
      .then(({ data, error }) => {
        setLoading(false)
        if (error) setErr(errMsg(error))
        else setAppt(data as ClientAppointmentView)
      })
  }, [id, token])

  async function cancel() {
    if (!id || !token) return
    if (!confirm('¿Seguro que quieres cancelar tu cita? El horario quedará libre.')) return
    setBusy(true); setErr(''); setMsg('')
    const { data, error } = await supabase.rpc('cancel_client_appointment', { p_id: id, p_token: token })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    setAppt(data as ClientAppointmentView)
    setMsg('Tu cita fue cancelada correctamente.')
  }

  const canCancel =
    appt &&
    (appt.status === 'pending' || appt.status === 'confirmed') &&
    new Date(appt.starts_at).getTime() > Date.now()

  return (
    <div className="min-h-screen bg-ink bg-grain">
      <div className="h-[3px] w-full barber-pole-horizontal opacity-85" />
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link to="/" className="mb-6 flex items-center gap-2.5">
          <BarberPole className="h-8 w-2" />
          <img src="/logo-jb.png" alt="Jelsy Barber" className="h-10 w-10 rounded-sm border border-white/15 object-cover" />
          <span className="font-display text-lg">JELSY BARBER</span>
        </Link>

        <div className="ticket-card space-y-4">
          <h1 className="text-2xl">Estado de tu cita</h1>
          {loading && <p className="text-sm text-white/60">Consultando cita…</p>}
          {err && <p className="text-sm text-brand">{err}</p>}
          {msg && <p className="text-sm text-emerald-400">{msg}</p>}

          {appt && (
            <>
              <div className="rounded-sm border border-white/10 bg-ink p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{appt.service_name}</span>
                  <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${
                    appt.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-300'
                    : appt.status === 'cancelled' || appt.status === 'no_show' ? 'bg-white/10 text-white/60'
                    : 'bg-brand/20 text-brand'
                  }`}>
                    {appt.status === 'confirmed' ? <CheckCircle2 size={12} /> : appt.status === 'cancelled' ? <XCircle size={12} /> : <Clock size={12} />}
                    {STATUS_LABEL[appt.status] ?? appt.status}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 capitalize text-white/80">
                  <Calendar size={14} className="text-brass" /> {fmtDate(appt.starts_at)} · {fmtTime(appt.starts_at)}
                </p>
                <p className="text-white/65">Cliente: {appt.customer_name} · {appt.duration_min} min</p>
                <p className="font-mono text-base font-bold text-brand">{cop(appt.price)}</p>
              </div>

              {canCancel && (
                <button type="button" className="btn btn-ghost w-full text-brand" disabled={busy} onClick={cancel}>
                  {busy ? 'Cancelando…' : 'Cancelar mi cita'}
                </button>
              )}
              {appt.status === 'cancelled' && (
                <Link to="/reservar" className="btn btn-red w-full">Agendar otra cita</Link>
              )}
            </>
          )}

          <Link to="/" className="btn btn-ghost w-full">Volver al inicio</Link>
        </div>
      </div>
    </div>
  )
}
