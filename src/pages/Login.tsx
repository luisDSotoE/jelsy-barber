import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

import { BarberPole } from '../components/BarberIcons'

export default function Login() {
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'forgot' | 'mfa'>('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [mfaFactorId, setMfaFactorId] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function checkMfaChallenge(): Promise<boolean> {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
      const { data: factors } = await supabase.auth.mfa.listFactors()
      const totp = factors?.totp?.find((f) => f.status === 'verified')
      if (totp) {
        setMfaFactorId(totp.id)
        setMode('mfa')
        return true
      }
    }
    return false
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      await checkMfaChallenge()
    })
  }, [])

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

    if (mode === 'mfa') {
      const code = mfaCode.replace(/\D/g, '')
      if (code.length !== 6) {
        setBusy(false)
        setErr('Ingresa el código de 6 dígitos de tu app autenticadora.')
        return
      }
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code,
      })
      setBusy(false)
      if (error) setErr('Código incorrecto o expirado. Intenta de nuevo.')
      else nav('/admin')
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
    if (error) {
      setBusy(false)
      setErr('Correo o contraseña incorrectos.')
      return
    }

    const needsMfa = await checkMfaChallenge()
    setBusy(false)
    if (!needsMfa) nav('/admin')
  }

  async function cancelMfa() {
    await supabase.auth.signOut()
    setMfaCode('')
    setMfaFactorId('')
    setErr('')
    setMode('login')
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
          <h1 className="text-xl">
            {mode === 'login' ? 'Panel de administración' : mode === 'mfa' ? 'Verificación en 2 pasos' : 'Recuperar contraseña'}
          </h1>
          {mode === 'mfa' ? (
            <div>
              <label className="label">Código de 6 dígitos</label>
              <input
                className="input font-mono text-center text-lg tracking-widest"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                placeholder="000000"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <p className="mt-1 text-xs text-white/60">Abre tu app autenticadora e ingresa el código temporal.</p>
            </div>
          ) : (
            <>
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
            </>
          )}
          {err && <p className="text-sm text-brand">{err}</p>}
          {msg && <p className="text-sm text-emerald-400">{msg}</p>}
          <button className="btn btn-red w-full" disabled={busy}>
            {busy
              ? (mode === 'login' ? 'Entrando…' : mode === 'mfa' ? 'Verificando…' : 'Enviando…')
              : (mode === 'login' ? 'Entrar' : mode === 'mfa' ? 'Verificar y entrar' : 'Enviar enlace de recuperación')}
          </button>
          {mode === 'mfa' ? (
            <button
              type="button"
              className="w-full pt-1 text-center text-xs text-white/65 hover:text-white"
              onClick={cancelMfa}
            >
              Usar otra cuenta
            </button>
          ) : (
            <button
              type="button"
              className="w-full pt-1 text-center text-xs text-white/65 hover:text-white"
              onClick={() => { setMode(mode === 'login' ? 'forgot' : 'login'); setErr(''); setMsg('') }}
            >
              {mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver al inicio de sesión'}
            </button>
          )}
        </form>

        <Link to="/" className="mt-4 text-center text-sm text-white/60 hover:text-white">Volver al sitio</Link>
      </div>
    </div>
  )
}
