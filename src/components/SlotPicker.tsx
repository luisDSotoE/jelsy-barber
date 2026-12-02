import { useEffect, useMemo, useRef, useState } from 'react'
import { animate, stagger } from 'animejs'
import { supabase } from '../lib/supabase'
import { addDays, bogotaDate, errMsg, fmtDateShort, fmtTime } from '../lib/utils'
import { MOTION, ms, prefersReduced } from '../motion/tokens'

/** Elige fecha y hora usando la disponibilidad real calculada por la base de datos. */
export default function SlotPicker({ serviceId, onPick, picked }: { serviceId: string; onPick: (iso: string) => void; picked?: string }) {
  const today = bogotaDate()
  const [date, setDate] = useState(today)
  const [slots, setSlots] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [hours, setHours] = useState<Record<number, boolean>>({})
  const [special, setSpecial] = useState<Record<string, boolean>>({})
  const gridRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    supabase.from('business_hours').select('weekday, active').then(({ data, error }) => {
      if (error) return setErr(errMsg(error))
      const m: Record<number, boolean> = {}
      ;(data || []).forEach((h) => { m[h.weekday] = !!h.active })
      setHours(m)
    })
    supabase.from('special_hours').select('day, closed').gte('day', today).then(({ data, error }) => {
      if (error) return setErr(errMsg(error))
      const m: Record<string, boolean> = {}
      ;(data || []).forEach((s) => { m[s.day] = !s.closed })
      setSpecial(m)
    })
  }, [today])

  const isDayOpen = (ymd: string) => {
    if (ymd in special) return special[ymd]
    const dow = new Date(ymd + 'T12:00:00Z').getUTCDay()
    return !!hours[dow]
  }

  const openDays = useMemo(() => {
    const out: string[] = []
    for (let i = 0; i < 14 && out.length < 7; i++) {
      const d = addDays(today, i)
      if (isDayOpen(d)) out.push(d)
    }
    return out
  }, [today, hours, special])

  useEffect(() => {
    if (openDays.length > 0 && !isDayOpen(date)) setDate(openDays[0])
  }, [openDays])

  useEffect(() => {
    if (!serviceId) return
    setLoading(true); setErr('')
    supabase.rpc('get_available_slots', { p_service: serviceId, p_date: date }).then(({ data, error }) => {
      setLoading(false)
      if (error) { setSlots([]); return setErr(errMsg(error)) }
      setSlots((data || []).map((r: any) => (typeof r === 'string' ? r : r.slot)))
    })
  }, [serviceId, date])

  useEffect(() => {
    if (!slots.length || prefersReduced() || !gridRef.current) return
    const btns = gridRef.current.querySelectorAll('button')
    if (!btns.length) return
    const a = animate(btns, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: ms(MOTION.dur.fast),
      delay: stagger(28),
      ease: MOTION.ease.razor,
    })
    return () => { a.revert() }
  }, [slots])

  const dayOpen = Object.keys(hours).length === 0 || isDayOpen(date)

  return (
    <div className="space-y-4">
      {openDays.length > 0 && (
        <div>
          <label className="label">Próximos días disponibles</label>
          <div className="flex flex-wrap gap-2">
            {openDays.map((d) => (
              <button key={d} type="button" onClick={() => setDate(d)}
                className={`rounded-sm border px-3 py-1.5 font-mono text-xs font-bold transition ${date === d ? 'border-brand bg-brand text-white' : 'border-white/20 hover:border-white'}`}>
                {d === today ? 'Hoy' : fmtDateShort(d + 'T12:00:00-05:00')}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <label className="label">Otra fecha</label>
        <input type="date" className="input" min={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </div>
      {err ? <p className="text-sm text-brand">{err}</p> : loading ? <p className="font-mono text-xs uppercase tracking-wider text-white/60">Buscando horarios…</p> : !dayOpen ? (
        <p className="text-white/60">No hay atención este día.</p>
      ) : slots.length === 0 ? (
        <p className="text-white/60">No hay horarios disponibles ese día.</p>
      ) : (
        <div ref={gridRef} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {slots.map((s) => (
            <button key={s} type="button" onClick={() => onPick(s)}
              className={`rounded-sm border px-2 py-2.5 font-mono text-sm font-bold transition ${picked === s ? 'border-brand bg-brand text-white' : 'border-white/20 hover:border-white'}`}>
              {fmtTime(s)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
