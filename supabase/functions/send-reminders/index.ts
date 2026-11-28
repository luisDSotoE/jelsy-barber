// Procesa notification_queue y envía Web Push. Lo invoca Supabase Cron cada minuto.
// Despliegue: supabase functions deploy send-reminders --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

const MAX_ATTEMPTS = 5
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' })

function compose(job: any, a: any) {
  const h = hora(a.starts_at)
  const cliente = a.customers?.full_name ?? 'Cliente'
  const servicio = a.services?.name ?? 'Servicio'
  const mins = Math.max(1, Math.round((new Date(a.starts_at).getTime() - Date.now()) / 60_000))
  const lapso = mins >= 55 ? '60 minutos' : mins === 1 ? '1 minuto' : `${mins} minutos`
  if (job.kind === 'new_booking')
    return { title: 'Nueva cita', body: `${cliente} · ${servicio} · ${h}`, url: '/admin' }
  if (job.recipient === 'admin')
    return { title: 'Recordatorio de cita', body: `Tienes una cita en ${lapso}. Cliente: ${cliente}. Servicio: ${servicio}. Hora: ${h}.`, url: '/admin' }
  return { title: '¡Tu cita está próxima!', body: `Te recordamos que tienes una cita en Jelsy Barber dentro de ${lapso}. Servicio: ${servicio}. Hora: ${h}.`, url: '/' }
}

Deno.serve(async (req) => {
  if (req.headers.get('authorization') !== `Bearer ${Deno.env.get('CRON_SECRET')}`) return new Response('forbidden', { status: 403 })

  const { data: jobs, error } = await sb
    .from('notification_queue')
    .select('*, appointments(starts_at, status, customers(full_name), services(name))')
    .eq('status', 'pending').lte('run_at', new Date().toISOString()).lt('attempts', MAX_ATTEMPTS).limit(50)
  if (error) return new Response(error.message, { status: 500 })

  const { data: off } = await sb.from('notification_settings').select('user_id').eq('reminders_enabled', false)
  const disabled = new Set((off ?? []).map((r: any) => r.user_id))
  let sent = 0, failed = 0

  for (const job of jobs ?? []) {
    const a = job.appointments
    if (!a || !['pending', 'confirmed'].includes(a.status)) {
      await sb.from('notification_queue').update({ status: 'cancelled' }).eq('id', job.id)
      continue
    }
    const msg = compose(job, a)
    let q = sb.from('push_subscriptions').select('*')
    q = job.recipient === 'admin' ? q.eq('role', 'admin') : q.eq('appointment_id', job.appointment_id)
    const { data: subsAll } = await q
    const subs = (subsAll ?? []).filter((s: any) => !(s.user_id && disabled.has(s.user_id)))

    if (!subs.length) {
      await sb.from('notification_queue').update({ status: 'failed', error: 'Sin suscripciones activas', message: msg.body }).eq('id', job.id)
      failed++; continue
    }
    let ok = 0, lastErr = ''
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg))
        ok++
      } catch (e: any) {
        lastErr = `${e.statusCode ?? ''} ${e.body ?? e.message}`
        if (e.statusCode === 404 || e.statusCode === 410) await sb.from('push_subscriptions').delete().eq('id', s.id) // expirada
      }
    }
    if (ok > 0) {
      await sb.from('notification_queue').update({ status: 'sent', sent_at: new Date().toISOString(), message: msg.body, attempts: job.attempts + 1 }).eq('id', job.id)
      sent++
    } else {
      const attempts = job.attempts + 1
      await sb.from('notification_queue').update({
        attempts, error: lastErr, status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        run_at: new Date(Date.now() + attempts * 2 * 60_000).toISOString(), // reintento con espera creciente
      }).eq('id', job.id)
      failed++
    }
  }
  return Response.json({ processed: jobs?.length ?? 0, sent, failed })
})
