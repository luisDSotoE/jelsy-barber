import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

import { BarberPole } from '../components/BarberIcons'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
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
        <h1 className="text-xl">Panel de administración</h1>
        <div><label className="label">Correo</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label">Contraseña</label><input className="input" type="password" required value={pass} onChange={(e) => setPass(e.target.value)} /></div>
        {err && <p className="text-brand text-sm">{err}</p>}
        <button className="btn btn-red w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <Link to="/" className="mt-4 text-center text-sm text-white/60 hover:text-white">Volver al sitio</Link>
      </div>
    </div>
  )
}
