import { useEffect, useState } from 'react'
import { Pencil, Trash2, Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errMsg } from '../../lib/utils'

export type Field = { key: string; label: string; type: 'text' | 'number' | 'textarea' | 'bool' | 'image' | 'date'; req?: boolean; def?: any }

/** Tabla CRUD genérica (servicios, productos, galería, gastos). */
export default function Crud({ title, table, fields, order }: { title: string; table: string; fields: Field[]; order: string }) {
  const empty = () => Object.fromEntries(fields.map((f) => [f.key, f.def ?? (f.type === 'bool' ? false : '')]))
  const [rows, setRows] = useState<any[]>([])
  const [form, setForm] = useState<any | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => supabase.from(table).select('*').order(order, { ascending: order !== 'created_at' && order !== 'spent_on' }).then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [table])

  async function upload(file: File, key: string) {
    setBusy(true)
    const path = `${table}/${Date.now()}-${file.name.replace(/[^\w.]+/g, '_')}`
    const { error } = await supabase.storage.from('media').upload(path, file)
    setBusy(false)
    if (error) return setErr(error.message)
    setForm((f: any) => ({ ...f, [key]: supabase.storage.from('media').getPublicUrl(path).data.publicUrl }))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    const payload: any = {}
    for (const f of fields) {
      const v = form[f.key]
      payload[f.key] = f.type === 'number' ? (v === '' || v == null ? null : Number(v)) : f.type === 'bool' ? !!v : v === '' ? null : v
    }
    const q = form.id ? supabase.from(table).update(payload).eq('id', form.id) : supabase.from(table).insert(payload)
    const { error } = await q
    setBusy(false)
    if (error) return setErr(errMsg(error))
    setForm(null); load()
  }

  async function remove(r: any) {
    if (!confirm('¿Eliminar este registro? No se puede deshacer.')) return
    const { error } = await supabase.from(table).delete().eq('id', r.id)
    if (error) return setErr(errMsg(error))
    load()
  }

  const show = (r: any, f: Field) => f.type === 'bool' ? (r[f.key] ? 'Sí' : 'No') : f.type === 'image' ? '' : r[f.key] ?? ''

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-2xl">{title}</h2>
        <button className="btn btn-red btn-sm" onClick={() => setForm(empty())}><Plus size={16} /> Agregar</button></div>
      {err && <p className="text-brand">{err}</p>}

      {form && (
        <form onSubmit={save} className="card space-y-3">
          {fields.map((f) => (
            <div key={f.key}>
              {f.type === 'bool' ? (
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.checked })} /> {f.label}</label>
              ) : (
                <>
                  <label className="label">{f.label}</label>
                  {f.type === 'textarea' ? <textarea className="input" rows={3} value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                  : f.type === 'image' ? (
                    <div className="space-y-2">
                      {form[f.key] && <img src={form[f.key]} alt="" className="h-24 rounded" />}
                      <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], f.key)} />
                    </div>
                  ) : <input className="input" type={f.type} required={f.req} value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />}
                </>
              )}
            </div>
          ))}
          <div className="flex gap-2">
            <button className="btn btn-red" disabled={busy || (fields.some((f) => f.type === 'image' && f.req) && !form[fields.find((f) => f.type === 'image')!.key])}>{busy ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </form>
      )}

      {rows.length === 0 && <p className="text-white/60">Aún no hay registros. Pulsa «Agregar».</p>}
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="card flex items-center gap-3">
            {fields.find((f) => f.type === 'image') && r[fields.find((f) => f.type === 'image')!.key] && (
              <img src={r[fields.find((f) => f.type === 'image')!.key]} alt="" className="h-14 w-14 rounded object-cover" />
            )}
            <div className="min-w-0 flex-1 text-sm">
              {fields.filter((f) => f.type !== 'image').map((f, i) => (
                <div key={f.key} className={i === 0 ? 'font-bold' : 'truncate text-white/60'}>{i > 0 && `${f.label}: `}{String(show(r, f))}</div>
              ))}
            </div>
            <button aria-label="Editar" className="p-2" onClick={() => setForm({ ...r })}><Pencil size={18} /></button>
            <button aria-label="Eliminar" className="p-2 text-brand" onClick={() => remove(r)}><Trash2 size={18} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}
