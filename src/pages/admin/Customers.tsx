import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errMsg, fmtDateShort, fmtTime, STATUS_LABEL } from '../../lib/utils'
import type { Customer } from '../../types'

export default function Customers({ isOwner }: { isOwner: boolean }) {
  const [rows, setRows] = useState<Customer[]>([])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState('')
  const [err, setErr] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    supabase.from('customers').select('*, appointments(id, starts_at, status, services(name))').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) return setErr(errMsg(error))
        setRows((data as Customer[]) || [])
      })
  }, [])

  async function removeCustomer(c: any) {
    if (!confirm(`¿Eliminar a ${c.full_name}? También se borrarán sus citas y pagos asociados.`)) return
    setErr(''); setBusyId(c.id)
    const { error: aErr } = await supabase.from('appointments').delete().eq('customer_id', c.id)
    if (aErr) { setBusyId(''); return setErr(errMsg(aErr)) }

    const { error: cErr } = await supabase.from('customers').delete().eq('id', c.id)
    setBusyId('')
    if (cErr) return setErr(errMsg(cErr))

    setRows((prev) => prev.filter((r) => r.id !== c.id))
  }

  const list = rows.filter((c) => (c.full_name + c.phone + (c.email || '')).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-4">
      <h2 className="text-2xl">Clientes</h2>
      <input className="input" placeholder="Buscar por nombre, teléfono o correo" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="text-sm text-brand">{err}</p>}
      {list.length === 0 && <p className="text-white/60">Aún no hay clientes.</p>}
      {list.map((c) => {
        const visits = c.appointments.filter((a: any) => a.status === 'completed').length
        return (
          <div key={c.id} className="card">
            <div className="flex items-center justify-between gap-3">
              <button className="flex min-w-0 flex-1 items-center justify-between text-left" onClick={() => setOpen(open === c.id ? '' : c.id)}>
                <span className="min-w-0">
                  <b className="block truncate">{c.full_name}</b>
                  <span className="block truncate text-sm text-white/60">{c.phone}{c.email ? ` · ${c.email}` : ''}</span>
                </span>
                <span className="shrink-0 pl-2 text-sm text-white/70">{visits} visitas</span>
              </button>
              {isOwner && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0 text-brand"
                  disabled={busyId === c.id}
                  onClick={() => removeCustomer(c)}
                  title="Eliminar cliente"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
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
