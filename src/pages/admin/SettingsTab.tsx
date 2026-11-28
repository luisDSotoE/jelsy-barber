import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { adminPushActive, disableAdminPush, enableAdminPush, pushSupported } from '../../lib/push'
import { errMsg } from '../../lib/utils'

const FIELDS: [string, string, boolean][] = [
  ['tagline', 'Frase comercial', false], ['about', 'Sobre nosotros', true], ['whatsapp', 'WhatsApp (con indicativo, ej. 573001234567)', false],
  ['address', 'Ubicación', false], ['schedule_text', 'Horarios de atención (texto visible)', true],
  ['instagram', 'Instagram (URL)', false], ['facebook', 'Facebook (URL)', false], ['tiktok', 'TikTok (URL)', false],
]

export default function SettingsTab({ uid }: { uid: string }) {
  const [s, setS] = useState<any>({})
  const [msg, setMsg] = useState('')
  const [push, setPush] = useState(false)

  useEffect(() => {
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => data && setS(data))
    adminPushActive().then(setPush).catch(() => {})
  }, [])

  async function save() {
    const payload: any = {}
    FIELDS.forEach(([k]) => (payload[k] = s[k] || null))
    const { error } = await supabase.from('business_settings').update(payload).eq('id', 1)
    setMsg(error ? errMsg(error) : 'Guardado')
  }

  async function togglePush() {
    try {
      if (push) { await disableAdminPush(uid); setPush(false); setMsg('Notificaciones desactivadas en este dispositivo.') }
      else { await enableAdminPush(uid); setPush(true); setMsg('Notificaciones activadas en este dispositivo.') }
    } catch (e: any) { setMsg(e.message) }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl">Ajustes</h2>
      {pushSupported() && (
        <div className="card flex items-center justify-between gap-3">
          <p className="text-sm">Notificaciones de nuevas citas y recordatorios en este dispositivo.</p>
          <button className={`btn btn-sm ${push ? 'btn-ghost' : 'btn-red'}`} onClick={togglePush}>{push ? 'Desactivar' : 'Activar'}</button>
        </div>
      )}
      <div className="card space-y-3">
        {FIELDS.map(([k, label, area]) => (
          <div key={k}><label className="label">{label}</label>
            {area ? <textarea className="input" rows={3} value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
              : <input className="input" value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} />}
          </div>
        ))}
        <button className="btn btn-red" onClick={save}>Guardar</button>
      </div>
      {msg && <p className="text-white/80">{msg}</p>}
      <button className="btn btn-ghost" onClick={() => supabase.auth.signOut().then(() => location.assign('/admin/login'))}>Cerrar sesión</button>
    </div>
  )
}
