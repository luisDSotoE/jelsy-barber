import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { BarberPole } from '../components/BarberIcons'

export default function ResetPassword() {
  const nav = useNavigate()
  const [ready, setReady] = useState(false)
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    if (pass.length < 8) return setErr('La contraseña debe tener al menos 8 caracteres.')
    if (pass !== confirm) return setErr('Las contraseñas no coinciden.')

    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pass })
    setBusy(false)
    if (error) return setErr('No se pudo actualizar la contraseña. Solicita un nuevo enlace e intenta de nuevo.')
    setDone(true)
    setTimeout(() => nav('/admin'), 1500)
  }

  return (
    <div className="min-h-screen bg-ink bg-grain">
      <div className="h-[3px] w-full barber-pole-horizontal opacity-85" />
      <div className="mx-auto flex min-h-[calc(100vh-3px)] max-w-sm flex-col justify-center px-4">
        <div className="mb-6 flex items-center justify-center gap-3">
          <BarberPole className="h-14 w-2.5" />
          <img src="/logo-jb.png" alt="Jelsy Barber" className="h-20 w-20 rounded-sm border border-white/15 object-cover" />
          <BarberPole className="h-14 w-2.5" />
        </div>

        <div className="card space-y-3">
          <h1 className="text-xl">Nueva contraseña</h1>
          {done ? (
            <p className="text-sm text-emerald-400">Contraseña actualizada. Redirigiendo al panel…</p>
          ) : !ready ? (
            <p className="text-sm text-white/70">
              Abre este enlace desde el correo de recuperación que te enviamos, o solicita uno nuevo en el login.
            </p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="label">Nueva contraseña</label>
                <input className="input" type="password" required minLength={8} value={pass} onChange={(e) => setPass(e.target.value)} />
              </div>
              <div>
                <label className="label">Confirmar contraseña</label>
                <input className="input" type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              {err && <p className="text-sm text-brand">{err}</p>}
              <button className="btn btn-red w-full" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          )}
        </div>

        <Link to="/admin/login" className="mt-4 text-center text-sm text-white/60 hover:text-white">
          Ir al inicio de sesión
        </Link>
      </div>
    </div>
  )
}
