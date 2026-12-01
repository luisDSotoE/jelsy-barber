import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errMsg, fmtDateShort, fmtTime, localToIso, weekdayName } from '../../lib/utils'

const t = (v: string | null) => (v ? v.slice(0, 5) : '')

function fmt12(v: string | null) {
  if (!v) return ''
  const [hh, mm] = v.slice(0, 5).split(':').map(Number)
  const ampm = hh >= 12 ? 'p. m.' : 'a. m.'
  const h12 = hh % 12 || 12
  return `${h12}:${String(mm).padStart(2, '0')} ${ampm}`
}

function validateRange(open: string | null, close: string | null, bs: string | null, be: string | null): string | null {
  const o = t(open), c = t(close), s = t(bs), e = t(be)
  if (!o || !c) return 'Debes indicar hora de apertura y cierre.'
  if (c <= o) return `La hora de cierre (${fmt12(c)}) debe ser después de la apertura (${fmt12(o)}). Revisa si quedó en a. m. en lugar de p. m.`
  if ((s && !e) || (!s && e)) return 'Si pones pausa, debes indicar tanto "desde" como "hasta".'
  if (s && e && e <= s) return `El fin de la pausa (${fmt12(e)}) debe ser después del inicio (${fmt12(s)}). Revisa a. m. / p. m.`
  return null
}

export default function Schedule() {
  const [hours, setHours] = useState<any[]>([])
  const [special, setSpecial] = useState<any[]>([])
  const [blocked, setBlocked] = useState<any[]>([])
  const [sp, setSp] = useState<any>({ day: '', closed: true, open_time: '', close_time: '', break_start: '', break_end: '', note: '' })
  const [bl, setBl] = useState<any>({ starts: '', ends: '', reason: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = () => {
    supabase.from('business_hours').select('*').order('weekday').then(({ data }) => setHours(data || []))
    supabase.from('special_hours').select('*').order('day', { ascending: false }).then(({ data }) => setSpecial(data || []))
    supabase.from('blocked_times').select('*').order('starts_at', { ascending: false }).then(({ data }) => setBlocked(data || []))
  }
  useEffect(load, [])

  const nul = (v: string) => v || null
  async function saveHour(h: any) {
    setErr(''); setMsg('')
    if (h.active) {
      const vErr = validateRange(h.open_time, h.close_time, h.break_start, h.break_end)
      if (vErr) return setErr(`${weekdayName(h.weekday)}: ${vErr}`)
    }
    const { error } = await supabase.from('business_hours').update({
      open_time: nul(h.open_time), close_time: nul(h.close_time), break_start: nul(h.break_start), break_end: nul(h.break_end), active: h.active,
    }).eq('id', h.id)
    if (error) setErr(errMsg(error))
    else setMsg(`${weekdayName(h.weekday)} guardado (${fmt12(h.open_time)} – ${fmt12(h.close_time)})`)
  }
  const edit = (i: number, k: string, v: any) => setHours(hours.map((h, j) => (j === i ? { ...h, [k]: v } : h)))

  async function addSpecial() {
    if (!sp.day) return
    setErr(''); setMsg('')
    if (!sp.closed) {
      const vErr = validateRange(sp.open_time, sp.close_time, sp.break_start, sp.break_end)
      if (vErr) return setErr(vErr)
    }
    const { error } = await supabase.from('special_hours').upsert({
      day: sp.day, closed: sp.closed, open_time: sp.closed ? null : nul(sp.open_time), close_time: sp.closed ? null : nul(sp.close_time),
      break_start: sp.closed ? null : nul(sp.break_start), break_end: sp.closed ? null : nul(sp.break_end), note: nul(sp.note),
    })
    if (error) return setErr(errMsg(error)); setMsg('Fecha especial guardada'); load()
  }
  async function addBlock() {
    if (!bl.starts || !bl.ends) return
    setErr(''); setMsg('')
    const { error } = await supabase.from('blocked_times').insert({ starts_at: localToIso(bl.starts), ends_at: localToIso(bl.ends), reason: nul(bl.reason) })
    if (error) return setErr(errMsg(error)); setBl({ starts: '', ends: '', reason: '' }); setMsg('Horario bloqueado'); load()
  }
  const del = async (table: string, key: string, val: string) => {
    if (!confirm('¿Eliminar?')) return
    await supabase.from(table).delete().eq(key, val); load()
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl">Horarios</h2>
      <p className="text-sm text-white/60">Activa cada día y asegúrate de elegir bien <b>a. m.</b> (mañana) y <b>p. m.</b> (tarde/noche).</p>
      {err && <p className="rounded border border-brand/50 bg-brand/15 px-3 py-2 text-sm text-brand">{err}</p>}
      {msg && <p className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">{msg}</p>}

      <div className="space-y-2">
        {hours.map((h, i) => {
          const warn = h.active ? validateRange(h.open_time, h.close_time, h.break_start, h.break_end) : null
          return (
            <div key={h.id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={h.active} onChange={(e) => edit(i, 'active', e.target.checked)} /> {weekdayName(h.weekday)}</label>
                {h.active && h.open_time && h.close_time && (
                  <span className="font-mono text-xs text-white/60">{fmt12(h.open_time)} – {fmt12(h.close_time)}</span>
                )}
              </div>
              {warn && <p className="text-xs text-amber-400">⚠ {warn}</p>}
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {([['open_time', 'Abre'], ['close_time', 'Cierra'], ['break_start', 'Pausa desde'], ['break_end', 'Pausa hasta']] as const).map(([k, l]) => (
                  <div key={k}><label className="label">{l}</label><input type="time" className="input" value={t(h[k])} onChange={(e) => edit(i, k, e.target.value)} /></div>
                ))}
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => saveHour(h)}>Guardar</button>
            </div>
          )
        })}
      </div>

      <div className="card space-y-3">
        <h3>Horario especial o día no laboral</h3>
        <input type="date" className="input" value={sp.day} onChange={(e) => setSp({ ...sp, day: e.target.value })} />
        <label className="flex items-center gap-2"><input type="checkbox" checked={sp.closed} onChange={(e) => setSp({ ...sp, closed: e.target.checked })} /> Día cerrado</label>
        {!sp.closed && <div className="grid grid-cols-2 gap-2">
          <input type="time" className="input" value={sp.open_time} onChange={(e) => setSp({ ...sp, open_time: e.target.value })} />
          <input type="time" className="input" value={sp.close_time} onChange={(e) => setSp({ ...sp, close_time: e.target.value })} />
          <input type="time" className="input" value={sp.break_start} onChange={(e) => setSp({ ...sp, break_start: e.target.value })} />
          <input type="time" className="input" value={sp.break_end} onChange={(e) => setSp({ ...sp, break_end: e.target.value })} />
        </div>}
        <input className="input" placeholder="Nota (opcional)" value={sp.note} onChange={(e) => setSp({ ...sp, note: e.target.value })} />
        <button className="btn btn-red" onClick={addSpecial}>Guardar fecha</button>
        {special.map((s) => (
          <div key={s.day} className="flex items-center justify-between text-sm">
            <span>{s.day} · {s.closed ? 'Cerrado' : `${fmt12(s.open_time)}–${fmt12(s.close_time)}`} {s.note && `· ${s.note}`}</span>
            <button aria-label="Eliminar" className="p-2 text-brand" onClick={() => del('special_hours', 'day', s.day)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>

      <div className="card space-y-3">
        <h3>Bloquear horas</h3>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label">Desde</label><input type="datetime-local" className="input" value={bl.starts} onChange={(e) => setBl({ ...bl, starts: e.target.value })} /></div>
          <div><label className="label">Hasta</label><input type="datetime-local" className="input" value={bl.ends} onChange={(e) => setBl({ ...bl, ends: e.target.value })} /></div>
        </div>
        <input className="input" placeholder="Motivo (opcional)" value={bl.reason} onChange={(e) => setBl({ ...bl, reason: e.target.value })} />
        <button className="btn btn-red" onClick={addBlock}>Bloquear</button>
        {blocked.map((b) => (
          <div key={b.id} className="flex items-center justify-between text-sm">
            <span>{fmtDateShort(b.starts_at)} {fmtTime(b.starts_at)} → {fmtDateShort(b.ends_at)} {fmtTime(b.ends_at)} {b.reason && `· ${b.reason}`}</span>
            <button aria-label="Eliminar" className="p-2 text-brand" onClick={() => del('blocked_times', 'id', b.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}
