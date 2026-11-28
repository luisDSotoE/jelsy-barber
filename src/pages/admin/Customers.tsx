import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { fmtDateShort, fmtTime, STATUS_LABEL } from '../../lib/utils'

export default function Customers() {
  const [rows, setRows] = useState<any[]>([])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState('')

  useEffect(() => {
    supabase.from('customers').select('*, appointments(id, starts_at, status, services(name))').order('created_at', { ascending: false })
      .then(({ data }) => setRows(data || []))
  }, [])

  const list = rows.filter((c) => (c.full_name + c.phone + (c.email || '')).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-4">
      <h2 className="text-2xl">Clientes</h2>
      <input className="input" placeholder="Buscar por nombre, teléfono o correo" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 && <p className="text-white/60">Aún no hay clientes.</p>}
      {list.map((c) => {
        const visits = c.appointments.filter((a: any) => a.status === 'completed').length
        return (
          <div key={c.id} className="card">
            <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === c.id ? '' : c.id)}>
              <span><b>{c.full_name}</b><br /><span className="text-sm text-white/60">{c.phone}{c.email ? ` · ${c.email}` : ''}</span></span>
              <span className="text-sm text-white/70">{visits} visitas</span>
            </button>
            {open === c.id && (
              <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm text-white/80">
                {[...c.appointments].sort((a: any, b: any) => b.starts_at.localeCompare(a.starts_at)).map((a: any) => (
                  <li key={a.id}>{fmtDateShort(a.starts_at)} {fmtTime(a.starts_at)} · {a.services?.name} · {STATUS_LABEL[a.status]}</li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}
