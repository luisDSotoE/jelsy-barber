import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

import { BarberPole } from '../components/BarberIcons'

export default function Login() {
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(''); setMsg('')
    if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/admin/reset-password`,
      })
      setBusy(false)
      if (error) setErr('No pudimos enviar el enlace en este momento. Intenta de nuevo en unos minutos.')
      else setMsg('Te enviamos un enlace a tu correo para restablecer la contraseña.')
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
    setBusy(false)
    if (error) setErr('Correo o contraseña incorrectos.')
    else nav('/admin')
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

        <form onSubmit={submit} className="card space-y-3">
          <h1 className="text-xl">{mode === 'login' ? 'Panel de administración' : 'Recuperar contraseña'}</h1>
          <div>
            <label className="label">Correo</label>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          {mode === 'login' && (
            <div>
              <label className="label">Contraseña</label>
              <input className="input" type="password" required value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
            </div>
          )}
          {err && <p className="text-sm text-brand">{err}</p>}
          {msg && <p className="text-sm text-emerald-400">{msg}</p>}
          <button className="btn btn-red w-full" disabled={busy}>
            {busy ? (mode === 'login' ? 'Entrando…' : 'Enviando…') : (mode === 'login' ? 'Entrar' : 'Enviar enlace de recuperación')}
          </button>
          <button
            type="button"
            className="w-full pt-1 text-center text-xs text-white/65 hover:text-white"
            onClick={() => { setMode(mode === 'login' ? 'forgot' : 'login'); setErr(''); setMsg('') }}
          >
            {mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver al inicio de sesión'}
          </button>
        </form>

        <Link to="/" className="mt-4 text-center text-sm text-white/60 hover:text-white">Volver al sitio</Link>
      </div>
    </div>
  )
}
