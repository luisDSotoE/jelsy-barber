import { useEffect, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { LayoutDashboard, CalendarDays, Scissors, Clock, Users, Wallet, Package, Image, Settings as Cog, ShieldCheck, LogOut } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Dashboard from './Dashboard'
import Agenda from './Agenda'
import Crud from './Crud'
import Schedule from './Schedule'
import Customers from './Customers'
import Finance from './Finance'
import SettingsTab from './SettingsTab'
import UsersTab from './UsersTab'

const TABS = [
  ['resumen', 'Resumen', LayoutDashboard], ['agenda', 'Agenda', CalendarDays], ['servicios', 'Servicios', Scissors],
  ['horarios', 'Horarios', Clock], ['clientes', 'Clientes', Users], ['finanzas', 'Finanzas', Wallet],
  ['productos', 'Productos', Package], ['galeria', 'Galería', Image], ['usuarios', 'Usuarios', ShieldCheck], ['ajustes', 'Ajustes', Cog],
] as const

export default function Admin() {
  const [state, setState] = useState<'loading' | 'out' | 'denied' | 'ok'>('loading')
  const [uid, setUid] = useState('')
  const [tab, setTab] = useState<string>('resumen')

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user
      if (!u) return setState('out')
      const { data: p } = await supabase.from('profiles').select('is_admin').eq('id', u.id).maybeSingle()
      setUid(u.id)
      setState(p?.is_admin ? 'ok' : 'denied')
    })
  }, [])

  if (state === 'loading') return <p className="p-6 text-white/60">Cargando…</p>
  if (state === 'out') return <Navigate to="/admin/login" replace />
  if (state === 'denied')
    return (
      <div className="p-6">
        <p>Tu cuenta no tiene permisos de administrador.</p>
        <button className="btn btn-ghost mt-4" onClick={() => supabase.auth.signOut().then(() => location.reload())}>Cerrar sesión</button>
      </div>
    )

  return (
    <div className="min-h-screen bg-ink bg-grain">
      <div className="h-[3px] w-full barber-pole-horizontal opacity-85" />
      <div className="mx-auto max-w-6xl px-3 pb-24 pt-3 md:flex md:gap-6 md:px-4 md:pb-6">
      <aside className="hidden w-52 shrink-0 md:block">
        <Link to="/" className="mb-4 flex items-center gap-2"><img src="/logo-jb.png" className="h-10 w-10 rounded" alt="" /><span className="font-display">JELSY</span></Link>
        {TABS.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`mb-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left ${tab === id ? 'bg-brand' : 'hover:bg-white/10'}`}>
            <Icon size={18} /> {label}
          </button>
        ))}
        <button onClick={() => supabase.auth.signOut().then(() => location.assign('/admin/login'))} className="mt-4 flex items-center gap-2 px-3 py-2 text-white/60"><LogOut size={18} /> Salir</button>
      </aside>

      <main className="min-w-0 flex-1">{
        tab === 'resumen' ? <Dashboard /> :
        tab === 'agenda' ? <Agenda /> :
        tab === 'servicios' ? <Crud title="Servicios" table="services" order="sort" fields={[
          { key: 'name', label: 'Nombre', type: 'text', req: true }, { key: 'description', label: 'Descripción', type: 'textarea' },
          { key: 'price', label: 'Precio (COP)', type: 'number', req: true }, { key: 'sunday_price', label: 'Precio domingo (opcional)', type: 'number' },
          { key: 'duration_min', label: 'Duración (min)', type: 'number', req: true }, { key: 'active', label: 'Activo', type: 'bool', def: true },
          { key: 'sort', label: 'Orden', type: 'number', def: 0 }]} /> :
        tab === 'horarios' ? <Schedule /> :
        tab === 'clientes' ? <Customers /> :
        tab === 'finanzas' ? <Finance /> :
        tab === 'productos' ? <Crud title="Productos" table="products" order="created_at" fields={[
          { key: 'name', label: 'Nombre', type: 'text', req: true }, { key: 'image_url', label: 'Foto', type: 'image' },
          { key: 'description', label: 'Descripción', type: 'textarea' }, { key: 'price', label: 'Precio (COP)', type: 'number' },
          { key: 'available', label: 'Disponible', type: 'bool', def: true }]} /> :
        tab === 'galeria' ? <Crud title="Galería" table="gallery" order="sort" fields={[
          { key: 'image_url', label: 'Foto', type: 'image', req: true }, { key: 'caption', label: 'Descripción (opcional)', type: 'text' },
          { key: 'sort', label: 'Orden', type: 'number', def: 0 }]} /> :
        tab === 'usuarios' ? <UsersTab uid={uid} /> :
        <SettingsTab uid={uid} />
      }</main>

      {/* Navegación móvil */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-white/10 bg-ink md:hidden">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex min-w-[64px] flex-1 flex-col items-center gap-0.5 px-2 py-2 text-[11px] ${tab === id ? 'text-brand' : 'text-white/70'}`}>
            <Icon size={20} />{label}
          </button>
        ))}
      </nav>
      </div>
    </div>
  )
}
