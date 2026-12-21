import { useEffect, useRef, useState } from 'react'
import { animate, stagger } from 'animejs'
import { supabase } from '../../lib/supabase'
import { addDays, bogotaDate, cop, dayStart, fmtDate, fmtTime } from '../../lib/utils'
import Bars from '../../components/Bars'
import { MOTION, ms, prefersReduced } from '../../motion/tokens'

const Stat = ({ label, value }: { label: string; value: any }) => (
  <div className="jb-stat card">
    <p className="font-mono text-[11px] uppercase tracking-wider text-white/55">{label}</p>
    <p className="mt-1 font-display text-xl">{value}</p>
  </div>
)

export default function Dashboard({ isOwner }: { isOwner: boolean }) {
  const [d, setD] = useState<any>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => { (async () => {
    const today = bogotaDate()
    const dow = new Date(today + 'T12:00:00Z').getUTCDay()
    const weekStart = addDays(today, -((dow + 6) % 7))
    const monthStart = today.slice(0, 8) + '01'
    const from = [monthStart, addDays(today, -6), weekStart].sort()[0]
    const [paysRes, { count: todayCount }, { count: pending }, { count: done }, { data: next }] = await Promise.all([
      isOwner
        ? supabase.from('payments').select('amount, paid_at').gte('paid_at', dayStart(from))
        : Promise.resolve({ data: [] as any[] }),
      supabase.from('appointments').select('*', { count: 'exact', head: true }).in('status', ['pending', 'confirmed', 'completed']).gte('starts_at', dayStart(today)).lt('starts_at', dayStart(addDays(today, 1))),
      supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('status', 'pending').gte('starts_at', new Date().toISOString()),
      supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('status', 'completed').gte('starts_at', dayStart(monthStart)),
      supabase.from('appointments').select('starts_at, customers(full_name), services(name)').in('status', ['pending', 'confirmed']).gte('starts_at', new Date().toISOString()).order('starts_at').limit(1),
    ])
    const pays = paysRes.data || []
    const sum = (min: string) => pays.filter((p: any) => bogotaDate(p.paid_at) >= min).reduce((a: number, p: any) => a + p.amount, 0)
    const bars = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6)
      return { label: day.slice(5), value: pays.filter((p: any) => bogotaDate(p.paid_at) === day).reduce((a: number, p: any) => a + p.amount, 0) }
    })
    setD({ todayCount, pending, done, next: next?.[0], day: sum(today), week: sum(weekStart), month: sum(monthStart), bars })
  })() }, [isOwner])

  useEffect(() => {
    if (!d || prefersReduced() || !gridRef.current) return
    const items = gridRef.current.querySelectorAll('.jb-stat')
    const a = animate(items, {
      opacity: [0, 1],
      translateY: [14, 0],
      duration: ms(MOTION.dur.fast),
      delay: stagger(35),
      ease: MOTION.ease.razor,
    })
    return () => { a.revert() }
  }, [d])

  if (!d) return <p className="text-white/60">Cargando…</p>
  return (
    <div className="space-y-4">
      <h2 className="text-2xl">Resumen</h2>
      <div ref={gridRef} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Citas de hoy" value={d.todayCount} />
        <Stat label="Pendientes por confirmar" value={d.pending} />
        <Stat label="Completadas este mes" value={d.done} />
        <Stat label="Próxima cita" value={d.next ? `${fmtTime(d.next.starts_at)}` : '—'} />
        {isOwner && (
          <>
            <Stat label="Ingresos hoy" value={cop(d.day)} />
            <Stat label="Ingresos semana" value={cop(d.week)} />
            <Stat label="Ingresos mes" value={cop(d.month)} />
          </>
        )}
      </div>
      {d.next && <p className="text-sm text-white/70">Próxima: {d.next.customers?.full_name} · {d.next.services?.name} · {fmtDate(d.next.starts_at)}</p>}
      {isOwner && <div className="card"><p className="mb-3 text-sm text-white/70">Ingresos de los últimos 7 días (solo pagos registrados)</p><Bars data={d.bars} /></div>}
    </div>
  )
}
