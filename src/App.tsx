import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'

const Booking = lazy(() => import('./pages/Booking'))
const AppointmentStatus = lazy(() => import('./pages/AppointmentStatus'))
const Login = lazy(() => import('./pages/Login'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Admin = lazy(() => import('./pages/admin/Admin'))

export default function App() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ink p-6 text-sm text-white/60">Cargando…</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/reservar" element={<Booking />} />
        <Route path="/cita/:id" element={<AppointmentStatus />} />
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/reset-password" element={<ResetPassword />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
