// Procesa notification_queue y envía Web Push + Correo electrónico (Resend).
// Lo invoca Supabase Cron cada minuto.
// Despliegue: supabase functions deploy send-reminders --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const RESEND_FROM = Deno.env.get('RESEND_FROM') || 'Jelsy Barber <onboarding@resend.dev>'
const ADMIN_EMAIL = Deno.env.get('ADMIN_EMAIL') ?? ''

const MAX_ATTEMPTS = 5
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' })
const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long' })

function compose(job: any, a: any) {
  const h = hora(a.starts_at)
  const f = fecha(a.starts_at)
  const cliente = a.customers?.full_name ?? 'Cliente'
  const servicio = a.services?.name ?? 'Servicio'
  const mins = Math.max(1, Math.round((new Date(a.starts_at).getTime() - Date.now()) / 60_000))
  const lapso = mins >= 55 ? '60 minutos' : mins === 1 ? '1 minuto' : `${mins} minutos`

  if (job.kind === 'new_booking' && job.recipient === 'admin') {
    return {
      title: 'Nueva cita',
      body: `${cliente} · ${servicio} · ${f} a las ${h}`,
      url: '/admin',
      html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:8px">
        <h2 style="margin:0 0 12px;color:#b91c1c">Nueva cita en Jelsy Barber</h2>
        <p><strong>Cliente:</strong> ${cliente}</p>
        <p><strong>Servicio:</strong> ${servicio}</p>
        <p><strong>Fecha:</strong> ${f}</p>
        <p><strong>Hora:</strong> ${h}</p>
      </div>`,
    }
  }

  if (job.kind === 'new_booking' && job.recipient === 'client') {
    return {
      title: '¡Cita registrada en Jelsy Barber!',
      body: `Hola ${cliente}, registramos tu cita de ${servicio} para el ${f} a las ${h}.`,
      url: '/',
      html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:8px">
        <h2 style="margin:0 0 12px;color:#b91c1c">¡Cita registrada!</h2>
        <p>Hola <strong>${cliente}</strong>, hemos recibido tu reserva en <strong>Jelsy Barber</strong>:</p>
        <p><strong>Servicio:</strong> ${servicio}</p>
        <p><strong>Fecha:</strong> ${f}</p>
        <p><strong>Hora:</strong> ${h}</p>
        <p style="color:#6b7280;font-size:13px">Tu cita queda pendiente de confirmación por el barbero. También te enviaremos un recordatorio 60 minutos antes.</p>
      </div>`,
    }
  }

  if (job.recipient === 'admin') {
    return {
      title: 'Recordatorio de cita',
      body: `Tienes una cita en ${lapso}. Cliente: ${cliente}. Servicio: ${servicio}. Hora: ${h}.`,
      url: '/admin',
      html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:8px">
        <h2 style="margin:0 0 12px;color:#b91c1c">Recordatorio de cita (${lapso})</h2>
        <p><strong>Cliente:</strong> ${cliente}</p>
        <p><strong>Servicio:</strong> ${servicio}</p>
        <p><strong>Hora:</strong> ${h}</p>
      </div>`,
    }
  }

  return {
    title: '¡Tu cita está próxima!',
    body: `Te recordamos que tienes una cita en Jelsy Barber dentro de ${lapso}. Servicio: ${servicio}. Hora: ${h}.`,
    url: '/',
    html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:8px">
      <h2 style="margin:0 0 12px;color:#b91c1c">¡Tu cita está próxima!</h2>
      <p>Hola <strong>${cliente}</strong>, te recordamos que tienes una cita en <strong>Jelsy Barber</strong> dentro de <strong>${lapso}</strong>.</p>
      <p><strong>Servicio:</strong> ${servicio}</p>
      <p><strong>Hora:</strong> ${h}</p>
      <p style="color:#6b7280;font-size:13px">¡Te esperamos!</p>
    </div>`,
  }
}

async function sendEmail(to: string, subject: string, html: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: RESEND_FROM, to: [to], subject, html }),
  })
  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`Resend ${res.status}: ${txt}`)
  }
}

Deno.serve(async (req) => {
  if (req.headers.get('authorization') !== `Bearer ${Deno.env.get('CRON_SECRET')}`) return new Response('forbidden', { status: 403 })

  const { data: jobs, error } = await sb
    .from('notification_queue')
    .select('*, appointments(starts_at, status, customers(full_name, email), services(name))')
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
    let ok = 0, lastErr = ''

    // 1. Web Push (si hay suscripciones; para client/new_booking no es necesario push)
    const shouldPush = !(job.recipient === 'client' && job.kind === 'new_booking')
    let subs: any[] = []
    if (shouldPush) {
      let q = sb.from('push_subscriptions').select('*')
      q = job.recipient === 'admin' ? q.eq('role', 'admin') : q.eq('appointment_id', job.appointment_id)
      const { data: subsAll } = await q
      subs = (subsAll ?? []).filter((s: any) => !(s.user_id && disabled.has(s.user_id)))
      for (const s of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title: msg.title, body: msg.body, url: msg.url }),
          )
          ok++
        } catch (e: any) {
          lastErr = `${e.statusCode ?? ''} ${e.body ?? e.message}`
          if (e.statusCode === 404 || e.statusCode === 410) await sb.from('push_subscriptions').delete().eq('id', s.id)
        }
      }
    }

    // 2. Correo electrónico (Resend)
    const targetEmail = job.recipient === 'client' ? a.customers?.email : ADMIN_EMAIL
    const canEmail = Boolean(RESEND_API_KEY && targetEmail)
    if (canEmail) {
      try {
        await sendEmail(targetEmail, msg.title, msg.html)
        ok++
      } catch (e: any) {
        lastErr = e.message ?? String(e)
      }
    }

    if (!subs.length && !canEmail) {
      await sb.from('notification_queue').update({ status: 'failed', error: 'Sin suscripciones push ni correo configurado', message: msg.body }).eq('id', job.id)
      failed++
      continue
    }

    if (ok > 0) {
      await sb.from('notification_queue').update({ status: 'sent', sent_at: new Date().toISOString(), message: msg.body, attempts: job.attempts + 1 }).eq('id', job.id)
      sent++
    } else {
      const attempts = job.attempts + 1
      await sb.from('notification_queue').update({
        attempts, error: lastErr, status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        run_at: new Date(Date.now() + attempts * 2 * 60_000).toISOString(),
      }).eq('id', job.id)
      failed++
    }
  }
  return Response.json({ processed: jobs?.length ?? 0, sent, failed })
})
