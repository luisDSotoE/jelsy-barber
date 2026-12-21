import { useEffect, useState } from 'react'
import { Pencil, Trash2, Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errMsg } from '../../lib/utils'

export type Field = { key: string; label: string; type: 'text' | 'number' | 'textarea' | 'bool' | 'image' | 'date'; req?: boolean; def?: any }

function storagePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const marker = '/storage/v1/object/public/media/'
  const idx = url.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(url.slice(idx + marker.length))
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

async function compressImage(file: File): Promise<{ blob: Blob; ext: string; type: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) throw new Error('invalid_file_type')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('file_too_large')
  const fallbackExt = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : file.type === 'image/avif' ? 'avif' : 'jpg'
  if (typeof createImageBitmap !== 'function') {
    return { blob: file, ext: fallbackExt, type: file.type }
  }
  const bmp = await createImageBitmap(file)
  const maxDim = 1400
  const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) { bmp.close(); return { blob: file, ext: fallbackExt, type: file.type } }
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84))
  if (!blob) return { blob: file, ext: fallbackExt, type: file.type }
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('file_too_large')
  return { blob, ext: 'webp', type: 'image/webp' }
}

/** Tabla CRUD genérica (servicios, productos, galería, gastos). */
export default function Crud({ title, table, fields, order }: { title: string; table: string; fields: Field[]; order: string }) {
  const empty = () => Object.fromEntries(fields.map((f) => [f.key, f.def ?? (f.type === 'bool' ? false : '')]))
  const [rows, setRows] = useState<any[]>([])
  const [form, setForm] = useState<any | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () =>
    supabase.from(table).select('*').order(order, { ascending: order !== 'created_at' && order !== 'spent_on' })
      .then(({ data, error }) => {
        if (error) return setErr(errMsg(error))
        setRows(data || [])
      })
  useEffect(() => { load() }, [table])

  async function upload(file: File, key: string) {
    setErr(''); setBusy(true)
    try {
      const { blob, ext, type } = await compressImage(file)
      const base = file.name.replace(/\.[^.]+$/, '').replace(/[^\w]+/g, '_')
      const path = `${table}/${Date.now()}-${base}.${ext}`
      const { error } = await supabase.storage.from('media').upload(path, blob, { contentType: type })
      if (error) { setBusy(false); return setErr(errMsg(error)) }
      const oldPath = storagePathFromUrl(form?.[key])
      if (oldPath) await supabase.storage.from('media').remove([oldPath])
      setForm((f: any) => ({ ...f, [key]: supabase.storage.from('media').getPublicUrl(path).data.publicUrl }))
    } catch (e: any) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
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
    const imgField = fields.find((f) => f.type === 'image')
    const path = imgField ? storagePathFromUrl(r[imgField.key]) : null
    if (path) await supabase.storage.from('media').remove([path])
    load()
  }

  const show = (r: any, f: Field) => f.type === 'bool' ? (r[f.key] ? 'Sí' : 'No') : f.type === 'image' ? '' : r[f.key] ?? ''

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-2xl">{title}</h2>
        <button className="btn btn-red btn-sm" onClick={() => setForm(empty())}><Plus size={16} /> Agregar</button></div>
      {err && <p className="text-sm text-brand">{err}</p>}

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
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="w-full max-w-full text-sm text-white/75" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], f.key)} />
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
