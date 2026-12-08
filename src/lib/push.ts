import { supabase } from './supabase'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string

const urlB64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Pide permiso (solo cuando el usuario pulsa un botón) y devuelve la suscripción. */
export async function subscribePush() {
  if (!pushSupported()) throw new Error('Este navegador no admite notificaciones push.')
  if (!VAPID) throw new Error('Falta VITE_VAPID_PUBLIC_KEY.')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Permiso de notificaciones denegado.')
  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(VAPID) }))
  const j: any = sub.toJSON()
  return { endpoint: j.endpoint as string, p256dh: j.keys.p256dh as string, auth: j.keys.auth as string }
}

export async function registerClientPush(appointmentId: string, token?: string) {
  const s = await subscribePush()
  const { error } = await supabase.rpc('register_client_push', {
    p_appointment: appointmentId,
    p_endpoint: s.endpoint,
    p_p256dh: s.p256dh,
    p_auth: s.auth,
    p_token: token ?? null,
  })
  if (error) throw error
}

export async function enableAdminPush(userId: string) {
  const s = await subscribePush()
  await supabase.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
  const { error } = await supabase.from('push_subscriptions').insert({ role: 'admin', user_id: userId, ...s })
  if (error) throw error
  await supabase.from('notification_settings').upsert({ user_id: userId, reminders_enabled: true })
}

export async function disableAdminPush(userId: string) {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
  await supabase.from('notification_settings').upsert({ user_id: userId, reminders_enabled: false })
}

export async function adminPushActive() {
  if (!pushSupported()) return false
  const reg = await navigator.serviceWorker.ready
  return !!(await reg.pushManager.getSubscription())
}
