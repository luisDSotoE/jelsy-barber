import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { adminPushActive, disableAdminPush, enableAdminPush, pushSupported } from '../../lib/push'
import { errMsg, safeHttpUrl } from '../../lib/utils'

const FIELDS: [string, string, boolean][] = [
  ['tagline', 'Frase comercial', false], ['about', 'Sobre nosotros', true], ['whatsapp', 'WhatsApp (con indicativo, ej. 573001234567)', false],
  ['address', 'Ubicación', false], ['schedule_text', 'Horarios de atención (texto visible)', true],
  ['instagram', 'Instagram (URL)', false], ['facebook', 'Facebook (URL)', false], ['tiktok', 'TikTok (URL)', false],
]

export default function SettingsTab({ uid, isOwner }: { uid: string; isOwner: boolean }) {
  const [s, setS] = useState<any>({})
  const [msg, setMsg] = useState('')
  const [push, setPush] = useState(false)

  // Estado de verificación en 2 pasos (2FA / TOTP)
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null)
  const [mfaSetup, setMfaSetup] = useState<{ factorId: string; qrSrc: string; secret: string } | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaBusy, setMfaBusy] = useState(false)
  const [mfaMsg, setMfaMsg] = useState('')
  const [mfaErr, setMfaErr] = useState('')

  async function loadMfa() {
    const { data } = await supabase.auth.mfa.listFactors()
    const verified = data?.totp?.find((f) => f.status === 'verified')
    setMfaFactorId(verified?.id ?? null)
  }

  useEffect(() => {
    if (isOwner) {
      supabase.from('business_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => data && setS(data))
    }
    adminPushActive().then(setPush).catch(() => {})
    loadMfa().catch(() => {})
  }, [isOwner])

  async function startMfaEnroll() {
    setMfaBusy(true); setMfaErr(''); setMfaMsg('')
    // Limpiar factores TOTP previos sin verificar para evitar colisión de nombre
    const { data: existing } = await supabase.auth.mfa.listFactors()
    for (const f of existing?.totp ?? []) {
      if (f.status !== 'verified') {
        await supabase.auth.mfa.unenroll({ factorId: f.id })
      }
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Jelsy Barber',
    })
    setMfaBusy(false)
    if (error || !data) {
      setMfaErr('No se pudo iniciar la configuración de 2FA. Intenta de nuevo.')
      return
    }
    const rawQr = data.totp.qr_code
    const qrSrc = rawQr.startsWith('data:')
      ? rawQr
      : `data:image/svg+xml;utf8,${encodeURIComponent(rawQr)}`
    setMfaSetup({ factorId: data.id, qrSrc, secret: data.totp.secret })
    setMfaCode('')
  }

  async function verifyMfaEnroll(e: React.FormEvent) {
    e.preventDefault()
    if (!mfaSetup) return
    const code = mfaCode.replace(/\D/g, '')
    if (code.length !== 6) return setMfaErr('Ingresa el código de 6 dígitos.')

    setMfaBusy(true); setMfaErr(''); setMfaMsg('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: mfaSetup.factorId,
      code,
    })
    setMfaBusy(false)
    if (error) {
      setMfaErr('Código incorrecto. Verifica la hora de tu teléfono e intenta de nuevo.')
      return
    }
    setMfaSetup(null)
    setMfaCode('')
    setMfaMsg('Verificación en 2 pasos (2FA) activada correctamente.')
    await loadMfa()
  }

  async function disableMfa() {
    if (!mfaFactorId) return
    if (!confirm('¿Desactivar la verificación en 2 pasos (2FA) en tu cuenta?')) return
    setMfaBusy(true); setMfaErr(''); setMfaMsg('')
    const { error } = await supabase.auth.mfa.unenroll({ factorId: mfaFactorId })
    setMfaBusy(false)
    if (error) {
      setMfaErr('No se pudo desactivar el 2FA en este momento.')
      return
    }
    setMfaFactorId(null)
    setMfaMsg('Verificación en 2 pasos desactivada.')
  }

  async function save() {
    const payload: any = {}
    for (const [k, label] of FIELDS) {
      const v = typeof s[k] === 'string' ? s[k].trim() : s[k]
      if (['instagram', 'facebook', 'tiktok'].includes(k) && v && !safeHttpUrl(v)) {
        setMsg(`El enlace de ${label} debe empezar por https:// o http://`)
        return
      }
      payload[k] = v || null
    }
    const { error } = await supabase.from('business_settings').update(payload).eq('id', 1)
    setMsg(error ? errMsg(error) : 'Guardado')
  }

  async function togglePush() {
    try {
      if (push) { await disableAdminPush(uid); setPush(false); setMsg('Notificaciones desactivadas en este dispositivo.') }
      else { await enableAdminPush(uid); setPush(true); setMsg('Notificaciones activadas en este dispositivo.') }
    } catch (e: any) { setMsg(errMsg(e)) }
  }

  async function testPush() {
    try {
      const reg = await navigator.serviceWorker.ready
      await reg.showNotification('💈 Prueba — Jelsy Barber', {
        body: '👤 Cliente de prueba\n✂️ Corte + barba\n📅 Hoy · 🕐 3:00 p. m.',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'test-push',
      })
      setMsg('Notificación de prueba enviada en este dispositivo.')
    } catch {
      setMsg('No se pudo mostrar la notificación.')
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl">Ajustes</h2>
      {pushSupported() && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">Notificaciones de nuevas citas y recordatorios en este dispositivo.</p>
          <div className="flex gap-2">
            {push && <button type="button" className="btn btn-ghost btn-sm" onClick={testPush}>Probar</button>}
            <button className={`btn btn-sm ${push ? 'btn-ghost' : 'btn-red'}`} onClick={togglePush}>{push ? 'Desactivar' : 'Activar'}</button>
          </div>
        </div>
      )}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-brass" />
            <div>
              <p className="text-sm font-semibold">Verificación en 2 pasos (2FA)</p>
              <p className="text-xs text-white/60">
                {mfaFactorId
                  ? 'Activa: se pedirá un código temporal de 6 dígitos al iniciar sesión.'
                  : 'Protege tu cuenta con Google Authenticator, Authy o 1Password.'}
              </p>
            </div>
          </div>
          {mfaFactorId ? (
            <button type="button" className="btn btn-ghost btn-sm text-brand" disabled={mfaBusy} onClick={disableMfa}>
              Desactivar 2FA
            </button>
          ) : !mfaSetup && (
            <button type="button" className="btn btn-red btn-sm" disabled={mfaBusy} onClick={startMfaEnroll}>
              {mfaBusy ? 'Preparando…' : 'Activar 2FA'}
            </button>
          )}
        </div>

        {mfaSetup && (
          <form onSubmit={verifyMfaEnroll} className="space-y-3 border-t border-white/10 pt-3">
            <p className="text-xs text-white/75">
              1. Escanea este código QR con tu app autenticadora (o ingresa la clave manual):
            </p>
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-start">
              <img src={mfaSetup.qrSrc} alt="Código QR 2FA" className="h-40 w-40 rounded bg-white p-2" />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs text-white/60">Clave manual:</p>
                <p className="break-all rounded bg-ink px-2.5 py-1.5 font-mono text-xs text-brass select-all">{mfaSetup.secret}</p>
                <div>
                  <label className="label">2. Código de verificación (6 dígitos)</label>
                  <input
                    className="input font-mono tracking-widest"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="000000"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn btn-red btn-sm" disabled={mfaBusy}>
                    {mfaBusy ? 'Verificando…' : 'Confirmar y activar'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMfaSetup(null); setMfaErr('') }}>
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {mfaErr && <p className="text-sm text-brand">{mfaErr}</p>}
        {mfaMsg && <p className="text-sm text-emerald-400">{mfaMsg}</p>}
      </div>

      {isOwner && (
        <div className="card space-y-3">
          {FIELDS.map(([k, label, area]) => (
            <div key={k}><label className="label">{label}</label>
              {area ? <textarea className="input" rows={3} value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
                : <input className="input" value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} />}
            </div>
          ))}
          <button className="btn btn-red" onClick={save}>Guardar</button>
        </div>
      )}
      {msg && <p className="text-white/80">{msg}</p>}
      <button className="btn btn-ghost" onClick={() => supabase.auth.signOut().then(() => location.assign('/admin/login'))}>Cerrar sesión</button>
    </div>
  )
}
