import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errMsg, fmtDateShort, fmtTime, localToIso, weekdayName } from '../../lib/utils'

const t = (v: string | null) => (v ? v.slice(0, 5) : '')

export default function Schedule() {
  const [hours, setHours] = useState<any[]>([])
  const [special, setSpecial] = useState<any[]>([])
  const [blocked, setBlocked] = useState<any[]>([])
  const [sp, setSp] = useState<any>({ day: '', closed: true, open_time: '', close_time: '', break_start: '', break_end: '', note: '' })
  const [bl, setBl] = useState<any>({ starts: '', ends: '', reason: '' })
  const [msg, setMsg] = useState('')

  const load = () => {
    supabase.from('business_hours').select('*').order('weekday').then(({ data }) => setHours(data || []))
    supabase.from('special_hours').select('*').order('day', { ascending: false }).then(({ data }) => setSpecial(data || []))
    supabase.from('blocked_times').select('*').order('starts_at', { ascending: false }).then(({ data }) => setBlocked(data || []))
  }
  useEffect(load, [])

  const nul = (v: string) => v || null
  async function saveHour(h: any) {
    const { error } = await supabase.from('business_hours').update({
      open_time: nul(h.open_time), close_time: nul(h.close_time), break_start: nul(h.break_start), break_end: nul(h.break_end), active: h.active,
    }).eq('id', h.id)
    setMsg(error ? errMsg(error) : `${weekdayName(h.weekday)} guardado`)
  }
  const edit = (i: number, k: string, v: any) => setHours(hours.map((h, j) => (j === i ? { ...h, [k]: v } : h)))

  async function addSpecial() {
    if (!sp.day) return
    const { error } = await supabase.from('special_hours').upsert({
      day: sp.day, closed: sp.closed, open_time: sp.closed ? null : nul(sp.open_time), close_time: sp.closed ? null : nul(sp.close_time),
      break_start: sp.closed ? null : nul(sp.break_start), break_end: sp.closed ? null : nul(sp.break_end), note: nul(sp.note),
    })
    if (error) return setMsg(errMsg(error)); setMsg(''); load()
  }
  async function addBlock() {
    if (!bl.starts || !bl.ends) return
    const { error } = await supabase.from('blocked_times').insert({ starts_at: localToIso(bl.starts), ends_at: localToIso(bl.ends), reason: nul(bl.reason) })
    if (error) return setMsg(errMsg(error)); setBl({ starts: '', ends: '', reason: '' }); setMsg(''); load()
  }
  const del = async (table: string, key: string, val: string) => {
    if (!confirm('¿Eliminar?')) return
    await supabase.from(table).delete().eq(key, val); load()
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl">Horarios</h2>
      <p className="text-sm text-white/60">Los días están desactivados hasta que configures tu horario. Sin horario activo, nadie puede reservar.</p>
      {msg && <p className="text-brand">{msg}</p>}

      <div className="space-y-2">
        {hours.map((h, i) => (
          <div key={h.id} className="card space-y-2">
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={h.active} onChange={(e) => edit(i, 'active', e.target.checked)} /> {weekdayName(h.weekday)}</label>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {([['open_time', 'Abre'], ['close_time', 'Cierra'], ['break_start', 'Pausa desde'], ['break_end', 'Pausa hasta']] as const).map(([k, l]) => (
                <div key={k}><label className="label">{l}</label><input type="time" className="input" value={t(h[k])} onChange={(e) => edit(i, k, e.target.value)} /></div>
              ))}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => saveHour(h)}>Guardar</button>
          </div>
        ))}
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
            <span>{s.day} · {s.closed ? 'Cerrado' : `${t(s.open_time)}–${t(s.close_time)}`} {s.note && `· ${s.note}`}</span>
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
