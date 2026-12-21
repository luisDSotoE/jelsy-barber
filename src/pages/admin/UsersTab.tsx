import { useEffect, useState } from 'react'
import { Trash2, UserPlus, KeyRound } from 'lucide-react'
import { supabase } from '../../lib/supabase'

import type { StaffRole } from '../../types'

type AdminUser = {
  id: string
  full_name: string | null
  email: string
  is_admin: boolean
  role?: StaffRole
  created_at: string
}

export default function UsersTab({ uid }: { uid: string }) {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<StaffRole>('barber')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [passMsg, setPassMsg] = useState('')
  const [passErr, setPassErr] = useState('')
  const [passBusy, setPassBusy] = useState(false)

  async function loadUsers() {
    setLoading(true)
    const { data, error } = await supabase.functions.invoke('admin-users', { method: 'GET' })
    setLoading(false)
    if (error) setErr('No se pudo cargar la lista de administradores.')
    else setUsers(data?.users ?? [])
  }

  useEffect(() => { loadUsers() }, [])

  async function createUser(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(''); setMsg('')
    const { data, error } = await supabase.functions.invoke('admin-users', {
      method: 'POST',
      body: { full_name: name, email, password, role },
    })
    setBusy(false)
    if (error || data?.error) {
      setErr(data?.error || 'No se pudo crear el usuario.')
      return
    }
    setName(''); setEmail(''); setPassword(''); setRole('barber')
    setMsg(`Usuario ${data.user.email} creado correctamente.`)
    loadUsers()
  }

  async function deleteUser(u: AdminUser) {
    if (!confirm(`¿Eliminar el acceso de ${u.email || u.full_name}?`)) return
    setErr(''); setMsg('')
    const { data, error } = await supabase.functions.invoke('admin-users', {
      method: 'DELETE',
      body: { id: u.id },
    })
    if (error || data?.error) {
      setErr(data?.error || 'No se pudo eliminar el usuario.')
      return
    }
    setMsg('Usuario eliminado.')
    loadUsers()
  }

  async function changeOwnPassword(e: React.FormEvent) {
    e.preventDefault()
    setPassErr(''); setPassMsg('')
    if (newPass.length < 8) return setPassErr('La contraseña debe tener al menos 8 caracteres.')
    if (newPass !== confirmPass) return setPassErr('Las contraseñas no coinciden.')

    setPassBusy(true)
    const { error } = await supabase.auth.updateUser({ password: newPass })
    setPassBusy(false)
    if (error) return setPassErr('No se pudo actualizar la contraseña. Intenta de nuevo.')
    setNewPass(''); setConfirmPass('')
    setPassMsg('Tu contraseña ha sido actualizada.')
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl">Usuarios y accesos</h2>

      <form onSubmit={createUser} className="card space-y-3">
        <div className="flex items-center gap-2">
          <UserPlus size={18} className="text-brand" />
          <h3 className="text-lg">Agregar usuario administrador</h3>
        </div>
        <div>
          <label className="label">Nombre completo</label>
          <input className="input" required minLength={2} placeholder="Ej. Jelsy Barber" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label">Correo electrónico</label>
          <input className="input" type="email" required placeholder="usuario@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label">Contraseña</label>
          <input className="input" type="password" required minLength={8} placeholder="Mínimo 8 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <label className="label">Rol de acceso</label>
          <select className="input" value={role} onChange={(e) => setRole(e.target.value === 'owner' ? 'owner' : 'barber')}>
            <option value="barber">Barbero (agenda y clientes, sin finanzas ni borrados)</option>
            <option value="owner">Dueño (acceso completo al sistema)</option>
          </select>
        </div>
        {err && <p className="text-sm text-brand">{err}</p>}
        {msg && <p className="text-sm text-emerald-400">{msg}</p>}
        <button className="btn btn-red" disabled={busy}>
          {busy ? 'Creando…' : 'Crear usuario'}
        </button>
      </form>

      <div className="card space-y-3">
        <h3 className="text-lg">Administradores registrados</h3>
        {loading && <p className="text-sm text-white/60">Cargando usuarios…</p>}
        {!loading && users.length === 0 && <p className="text-sm text-white/60">No hay usuarios registrados.</p>}
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between gap-3 rounded-sm border border-white/10 bg-ink px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {u.full_name || 'Sin nombre'}
                  <span className={`ml-2 rounded px-1.5 py-0.5 font-mono text-[11px] ${u.role === 'barber' ? 'bg-white/10 text-white/75' : 'bg-brass/20 text-brass'}`}>
                    {u.role === 'barber' ? 'Barbero' : 'Dueño'}
                  </span>
                  {u.id === uid && <span className="ml-2 rounded bg-brand/20 px-1.5 py-0.5 font-mono text-[11px] text-brand">Tú</span>}
                </p>
                <p className="truncate text-sm text-white/60">{u.email}</p>
              </div>
              {u.id !== uid && (
                <button
                  type="button"
                  onClick={() => deleteUser(u)}
                  className="btn btn-ghost btn-sm text-brand"
                  title="Eliminar usuario"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={changeOwnPassword} className="card space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound size={18} className="text-brass" />
          <h3 className="text-lg">Cambiar mi contraseña</h3>
        </div>
        <div>
          <label className="label">Nueva contraseña</label>
          <input className="input" type="password" required minLength={8} value={newPass} onChange={(e) => setNewPass(e.target.value)} />
        </div>
        <div>
          <label className="label">Confirmar nueva contraseña</label>
          <input className="input" type="password" required minLength={8} value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} />
        </div>
        {passErr && <p className="text-sm text-brand">{passErr}</p>}
        {passMsg && <p className="text-sm text-emerald-400">{passMsg}</p>}
        <button className="btn btn-ghost" disabled={passBusy}>
          {passBusy ? 'Actualizando…' : 'Actualizar contraseña'}
        </button>
      </form>
    </div>
  )
}
