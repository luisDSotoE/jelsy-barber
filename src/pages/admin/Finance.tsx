import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { addDays, bogotaDate, cop, dayStart } from '../../lib/utils'
import Bars from '../../components/Bars'
import Crud from './Crud'

export default function Finance() {
  const today = bogotaDate()
  const [from, setFrom] = useState(today.slice(0, 8) + '01')
  const [to, setTo] = useState(today)
  const [pays, setPays] = useState<any[]>([])
  const [exp, setExp] = useState<any[]>([])

  useEffect(() => {
    supabase.from('payments').select('amount, method, paid_at, appointments(services(name))')
      .gte('paid_at', dayStart(from)).lt('paid_at', dayStart(addDays(to, 1))).then(({ data }) => setPays(data || []))
    supabase.from('expenses').select('amount').gte('spent_on', from).lte('spent_on', to).then(({ data }) => setExp(data || []))
  }, [from, to])

  const income = pays.reduce((a, p) => a + p.amount, 0)
  const spent = exp.reduce((a, e) => a + e.amount, 0)
  const byService: Record<string, { n: number; total: number }> = {}
  const byMethod: Record<string, { n: number; total: number }> = {}
  pays.forEach((p) => {
    const k = p.appointments?.services?.name || 'Otro'
    ;(byService[k] ||= { n: 0, total: 0 }); byService[k].n++; byService[k].total += p.amount
    const m = p.method || 'otro'
    ;(byMethod[m] ||= { n: 0, total: 0 }); byMethod[m].n++; byMethod[m].total += p.amount
  })
  const days: Record<string, number> = {}
  pays.forEach((p) => { const k = bogotaDate(p.paid_at); days[k] = (days[k] || 0) + p.amount })
  const bars = Object.keys(days).sort().slice(-14).map((k) => ({ label: k.slice(5), value: days[k] }))

  return (
    <div className="space-y-4">
      <h2 className="text-2xl">Finanzas</h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div><label className="label">Desde</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label">Hasta</label><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card"><p className="text-xs text-white/60">Ingresos</p><p className="font-display text-xl">{cop(income)}</p></div>
        <div className="card"><p className="text-xs text-white/60">Gastos</p><p className="font-display text-xl">{cop(spent)}</p></div>
        <div className="card"><p className="text-xs text-white/60">Utilidad aprox.</p><p className="font-display text-xl">{cop(income - spent)}</p></div>
        <div className="card"><p className="text-xs text-white/60">Citas pagadas</p><p className="font-display text-xl">{pays.length}</p></div>
      </div>
      <div className="card"><p className="mb-3 text-sm text-white/70">Ingresos por día</p>{bars.length ? <Bars data={bars} /> : <p className="text-white/60">Sin pagos en este periodo.</p>}</div>
      <div className="card">
        <p className="mb-2 text-sm text-white/70">Por método de pago</p>
        {Object.entries(byMethod).sort((a, b) => b[1].total - a[1].total).map(([k, v]) => (
          <div key={k} className="flex justify-between border-t border-white/10 py-1 text-sm capitalize"><span>{k} · {v.n}</span><b>{cop(v.total)}</b></div>
        ))}
      </div>
      <div className="card">
        <p className="mb-2 text-sm text-white/70">Por servicio (más solicitados primero)</p>
        {Object.entries(byService).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => (
          <div key={k} className="flex justify-between border-t border-white/10 py-1 text-sm"><span>{k} · {v.n}</span><b>{cop(v.total)}</b></div>
        ))}
      </div>
      <Crud title="Gastos" table="expenses" order="spent_on" fields={[
        { key: 'description', label: 'Descripción', type: 'text', req: true }, { key: 'amount', label: 'Monto (COP)', type: 'number', req: true },
        { key: 'spent_on', label: 'Fecha', type: 'date', req: true, def: today }]} />
    </div>
  )
}
