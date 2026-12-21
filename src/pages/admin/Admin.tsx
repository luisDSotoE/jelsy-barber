import { useEffect, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Scissors, Clock, Users, Wallet,
  Package, Image, Settings as Cog, ShieldCheck, LogOut, Menu, X, ExternalLink,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Dashboard from './Dashboard'
import Agenda from './Agenda'
import Crud from './Crud'
import Schedule from './Schedule'
import Customers from './Customers'
import Finance from './Finance'
import SettingsTab from './SettingsTab'
import UsersTab from './UsersTab'
import type { StaffRole } from '../../types'

const TABS = [
  ['resumen', 'Resumen', LayoutDashboard, false],
  ['agenda', 'Agenda', CalendarDays, false],
  ['servicios', 'Servicios', Scissors, true],
  ['horarios', 'Horarios', Clock, true],
  ['clientes', 'Clientes', Users, false],
  ['finanzas', 'Finanzas', Wallet, true],
  ['productos', 'Productos', Package, true],
  ['galeria', 'Galería', Image, true],
  ['usuarios', 'Usuarios', ShieldCheck, true],
  ['ajustes', 'Ajustes', Cog, false],
] as const

export default function Admin() {
  const [state, setState] = useState<'loading' | 'out' | 'denied' | 'ok'>('loading')
  const [uid, setUid] = useState('')
  const [role, setRole] = useState<StaffRole>('barber')
  const [tab, setTab] = useState<string>('resumen')
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    let active = true
    async function verify(userId?: string) {
      if (!userId) {
        if (active) { setUid(''); setState('out') }
        return
      }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (!active) return
      if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
        setState('out')
        return
      }

      let isAdmin = false
      let staffRole: StaffRole = 'owner'
      const { data: p, error: pErr } = await supabase.from('profiles').select('is_admin, role').eq('id', userId).maybeSingle()
      if (pErr) {
        // Compatibilidad si la migración 008 aún no se ha aplicado en Supabase
        const { data: fallback } = await supabase.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
        isAdmin = !!fallback?.is_admin
      } else {
        isAdmin = !!p?.is_admin
        staffRole = p?.role === 'barber' ? 'barber' : 'owner'
      }
      if (!active) return
      setUid(userId)
      setRole(staffRole)
      setState(isAdmin ? 'ok' : 'denied')
    }

    supabase.auth.getSession().then(({ data }) => verify(data.session?.user?.id))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      verify(session?.user?.id)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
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

  const isOwner = role === 'owner'
  const visibleTabs = TABS.filter(([, , , ownerOnly]) => isOwner || !ownerOnly)
  const activeTab = visibleTabs.some(([id]) => id === tab) ? tab : 'resumen'
  const primaryMobile = (isOwner ? ['resumen', 'agenda', 'horarios', 'clientes'] : ['resumen', 'agenda', 'clientes', 'ajustes']) as readonly string[]
  const currentTab = visibleTabs.find(([id]) => id === activeTab)
  const isSecondary = !primaryMobile.includes(activeTab)
  const pickTab = (id: string) => { setTab(id); setMoreOpen(false) }

  return (
    <div className="min-h-screen overflow-x-clip bg-ink bg-grain">
      <div className="h-[3px] w-full barber-pole-horizontal opacity-85" />

      {/* Encabezado móvil */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-ink/95 px-3 py-2.5 backdrop-blur md:hidden">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo-jb.png" className="h-8 w-8 rounded object-cover" alt="Jelsy Barber" />
          <span className="font-display text-sm">{currentTab?.[1] || 'JELSY'}</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="btn btn-ghost btn-sm !px-2.5 !py-1.5 text-xs"
            aria-label="Abrir menú de secciones"
          >
            {moreOpen ? <X size={16} /> : <Menu size={16} />} Secciones
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-3 pb-24 pt-3 md:flex md:gap-6 md:px-4 md:pb-6 md:pt-4">
        <aside className="hidden w-52 shrink-0 md:block">
          <Link to="/" className="mb-4 flex items-center gap-2">
            <img src="/logo-jb.png" className="h-10 w-10 rounded" alt="" />
            <span className="font-display">JELSY</span>
          </Link>
          {visibleTabs.map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={`mb-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left ${activeTab === id ? 'bg-brand' : 'hover:bg-white/10'}`}>
              <Icon size={18} /> {label}
            </button>
          ))}
          <button onClick={() => supabase.auth.signOut().then(() => location.assign('/admin/login'))} className="mt-4 flex items-center gap-2 px-3 py-2 text-white/60 hover:text-white">
            <LogOut size={18} /> Salir
          </button>
        </aside>

        <main className="min-w-0 flex-1">{
          activeTab === 'resumen' ? <Dashboard isOwner={isOwner} /> :
          activeTab === 'agenda' ? <Agenda isOwner={isOwner} /> :
          activeTab === 'servicios' && isOwner ? <Crud title="Servicios" table="services" order="sort" fields={[
            { key: 'name', label: 'Nombre', type: 'text', req: true }, { key: 'description', label: 'Descripción', type: 'textarea' },
            { key: 'price', label: 'Precio (COP)', type: 'number', req: true }, { key: 'sunday_price', label: 'Precio domingo (opcional)', type: 'number' },
            { key: 'duration_min', label: 'Duración (min)', type: 'number', req: true }, { key: 'active', label: 'Activo', type: 'bool', def: true },
            { key: 'sort', label: 'Orden', type: 'number', def: 0 }]} /> :
          activeTab === 'horarios' && isOwner ? <Schedule /> :
          activeTab === 'clientes' ? <Customers isOwner={isOwner} /> :
          activeTab === 'finanzas' && isOwner ? <Finance /> :
          activeTab === 'productos' && isOwner ? <Crud title="Productos" table="products" order="created_at" fields={[
            { key: 'name', label: 'Nombre', type: 'text', req: true }, { key: 'image_url', label: 'Foto', type: 'image' },
            { key: 'description', label: 'Descripción', type: 'textarea' }, { key: 'price', label: 'Precio (COP)', type: 'number' },
            { key: 'available', label: 'Disponible', type: 'bool', def: true }]} /> :
          activeTab === 'galeria' && isOwner ? <Crud title="Galería" table="gallery" order="sort" fields={[
            { key: 'image_url', label: 'Foto', type: 'image', req: true }, { key: 'caption', label: 'Descripción (opcional)', type: 'text' },
            { key: 'sort', label: 'Orden', type: 'number', def: 0 }]} /> :
          activeTab === 'usuarios' && isOwner ? <UsersTab uid={uid} /> :
          <SettingsTab uid={uid} isOwner={isOwner} />
        }</main>
      </div>

      {/* Menú desplegable de todas las secciones en móvil */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-black/75 md:hidden" onClick={() => setMoreOpen(false)}>
          <div
            className="fixed inset-x-0 bottom-0 rounded-t-lg border-t border-white/15 bg-coal p-4 pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-brass">Panel administrativo</span>
              <button type="button" onClick={() => setMoreOpen(false)} className="p-1 text-white/70"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {visibleTabs.map(([id, label, Icon]) => (
                <button
                  key={id}
                  onClick={() => pickTab(id)}
                  className={`flex items-center gap-2 rounded-sm border px-3 py-2.5 text-left text-sm ${activeTab === id ? 'border-brand bg-brand text-white' : 'border-white/10 bg-ink text-white/85'}`}
                >
                  <Icon size={16} /> <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
              <Link to="/" className="btn btn-ghost btn-sm w-full" onClick={() => setMoreOpen(false)}>
                <ExternalLink size={14} /> Ver sitio
              </Link>
              <button
                type="button"
                onClick={() => supabase.auth.signOut().then(() => location.assign('/admin/login'))}
                className="btn btn-ghost btn-sm w-full text-brand"
              >
                <LogOut size={14} /> Salir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navegación móvil fija (5 espacios, sin scroll horizontal) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/10 bg-ink/95 backdrop-blur md:hidden">
        {primaryMobile.map((pid) => {
          const [, label, Icon] = visibleTabs.find(([id]) => id === pid)!
          return (
            <button
              key={pid}
              onClick={() => pickTab(pid)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] ${activeTab === pid ? 'text-brand' : 'text-white/70'}`}
            >
              <Icon size={19} />
              <span className="truncate">{label}</span>
            </button>
          )
        })}
        <button
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] ${isSecondary ? 'text-brand' : 'text-white/70'}`}
        >
          <Menu size={19} />
          <span>Más</span>
        </button>
      </nav>
    </div>
  )
}
