// send-reminders — Web Push + Brevo email
// Cron: cada minuto.  Deploy: supabase functions deploy send-reminders --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const sb = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)

const BREVO_API_KEY    = Deno.env.get('BREVO_API_KEY')    ?? ''
const BREVO_FROM_NAME  = Deno.env.get('BREVO_FROM_NAME')  ?? 'Jelsy Barber'
const BREVO_FROM_EMAIL = Deno.env.get('BREVO_FROM_EMAIL') ?? ''
const ADMIN_EMAIL      = Deno.env.get('ADMIN_EMAIL')      ?? ''
const APP_URL          = (Deno.env.get('APP_URL') ?? '').replace(/\/+$/, '')
const MAX_ATTEMPTS     = 5

// ─── Helpers ────────────────────────────────────────────────────────────────
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder()
  const ba = enc.encode(a)
  const bb = enc.encode(b)
  if (ba.length !== bb.length) return false
  let diff = 0
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i]
  return diff === 0
}

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' })

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', {
    timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long',
  })

const validEmail = (e: unknown): e is string =>
  typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

const escapeHtml = (s: unknown) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

function manageLinkHtml(appointmentId: string, token?: string | null) {
  if (!APP_URL || !token) return ''
  const href = `${APP_URL}/cita/${encodeURIComponent(appointmentId)}?token=${encodeURIComponent(token)}`
  return `<p style="margin-top:16px"><a href="${href}" style="display:inline-block;padding:10px 16px;background:#b91c1c;color:#fff;text-decoration:none;border-radius:4px;font-weight:600;font-size:14px">Ver o cancelar mi cita</a></p>`
}

// ─── Composición de mensajes ─────────────────────────────────────────────────
function compose(job: any, a: any) {
  const h           = hora(a.starts_at)
  const f           = fecha(a.starts_at)
  const clienteRaw  = a.customers?.full_name ?? 'Cliente'
  const servicioRaw = a.services?.name ?? 'Servicio'
  const cliente     = escapeHtml(clienteRaw)
  const servicio    = escapeHtml(servicioRaw)
  const mins        = Math.max(1, Math.round((new Date(a.starts_at).getTime() - Date.now()) / 60_000))
  const lapso       = mins >= 55 ? '60 minutos' : mins === 1 ? '1 minuto' : `${mins} minutos`
  const manageBlock = manageLinkHtml(job.appointment_id, a.manage_token)

  if (job.kind === 'new_booking' && job.recipient === 'admin') {
    return {
      push : { title: '💈 Nueva cita — Jelsy Barber', body: `👤 ${clienteRaw}\n✂️ ${servicioRaw}\n📅 ${f} · 🕐 ${h}`, url: '/admin', tag: `new-${job.appointment_id}` },
      email: {
        subject: '📋 Nueva cita — Jelsy Barber',
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
          <h2 style="margin:0 0 16px;color:#b91c1c">Nueva cita registrada</h2>
          <table style="width:100%;border-collapse:collapse;font-size:15px">
            <tr><td style="padding:6px 0;color:#6b7280;width:110px">Cliente</td>  <td style="padding:6px 0;font-weight:600">${cliente}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Servicio</td> <td style="padding:6px 0">${servicio}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Fecha</td>    <td style="padding:6px 0;text-transform:capitalize">${f}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
          </table>
          <p style="margin-top:20px;font-size:13px;color:#9ca3af">Estado: pendiente de confirmación.</p>
        </div>`,
      },
    }
  }

  if (job.kind === 'new_booking' && job.recipient === 'client') {
    return {
      push : null,
      email: {
        subject: '✅ ¡Cita registrada en Jelsy Barber!',
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
          <h2 style="margin:0 0 16px;color:#b91c1c">¡Cita registrada!</h2>
          <p style="margin:0 0 16px">Hola <strong>${cliente}</strong>, recibimos tu reserva en <strong>Jelsy Barber</strong>:</p>
          <table style="width:100%;border-collapse:collapse;font-size:15px">
            <tr><td style="padding:6px 0;color:#6b7280;width:110px">Servicio</td><td style="padding:6px 0;font-weight:600">${servicio}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Fecha</td>    <td style="padding:6px 0;text-transform:capitalize">${f}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
          </table>
          ${manageBlock}
          <p style="margin-top:20px;font-size:13px;color:#9ca3af">Tu cita queda pendiente de confirmación por el barbero. También te avisaremos 60 minutos antes. ¡Te esperamos!</p>
        </div>`,
      },
    }
  }

  if (job.kind === 'booking_confirmed' && job.recipient === 'client') {
    return {
      push : { title: '✅ ¡Cita confirmada!', body: `✂️ ${servicioRaw}\n📅 ${f} · 🕐 ${h}\nJelsy Barber`, url: '/', tag: `conf-${job.appointment_id}` },
      email: {
        subject: '💈 ¡Tu cita fue confirmada! — Jelsy Barber',
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
          <h2 style="margin:0 0 16px;color:#15803d">¡Tu cita está confirmada!</h2>
          <p style="margin:0 0 16px">Hola <strong>${cliente}</strong>, el barbero confirmó tu cita en <strong>Jelsy Barber</strong>:</p>
          <table style="width:100%;border-collapse:collapse;font-size:15px">
            <tr><td style="padding:6px 0;color:#6b7280;width:110px">Servicio</td><td style="padding:6px 0;font-weight:600">${servicio}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Fecha</td>    <td style="padding:6px 0;text-transform:capitalize">${f}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
          </table>
          ${manageBlock}
          <p style="margin-top:20px;font-size:13px;color:#9ca3af">¡Te esperamos puntual!</p>
        </div>`,
      },
    }
  }

  if (job.kind === 'booking_cancelled' && job.recipient === 'client') {
    return {
      push : { title: '❌ Cita cancelada', body: `✂️ ${servicioRaw}\n📅 ${f} · 🕐 ${h}`, url: '/reservar', tag: `canc-${job.appointment_id}` },
      email: {
        subject: '❌ Cita cancelada — Jelsy Barber',
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
          <h2 style="margin:0 0 16px;color:#b91c1c">Cita cancelada</h2>
          <p style="margin:0 0 16px">Hola <strong>${cliente}</strong>, te informamos que tu cita en <strong>Jelsy Barber</strong> fue cancelada:</p>
          <table style="width:100%;border-collapse:collapse;font-size:15px">
            <tr><td style="padding:6px 0;color:#6b7280;width:110px">Servicio</td><td style="padding:6px 0;font-weight:600">${servicio}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Fecha</td>    <td style="padding:6px 0;text-transform:capitalize">${f}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
          </table>
          <p style="margin-top:20px;font-size:13px;color:#9ca3af">Puedes volver a agendar otro horario cuando gustes.</p>
        </div>`,
      },
    }
  }

  if (job.kind === 'booking_cancelled' && job.recipient === 'admin') {
    return {
      push : { title: '❌ Cita cancelada', body: `👤 ${clienteRaw}\n✂️ ${servicioRaw}\n📅 ${f} · 🕐 ${h}`, url: '/admin', tag: `canc-adm-${job.appointment_id}` },
      email: {
        subject: '❌ Cita cancelada — Jelsy Barber',
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
          <h2 style="margin:0 0 16px;color:#b91c1c">Cita cancelada</h2>
          <table style="width:100%;border-collapse:collapse;font-size:15px">
            <tr><td style="padding:6px 0;color:#6b7280;width:110px">Cliente</td>  <td style="padding:6px 0;font-weight:600">${cliente}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Servicio</td> <td style="padding:6px 0">${servicio}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Fecha</td>    <td style="padding:6px 0;text-transform:capitalize">${f}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
          </table>
          <p style="margin-top:20px;font-size:13px;color:#9ca3af">El horario quedó libre nuevamente.</p>
        </div>`,
      },
    }
  }

  if (job.recipient === 'admin') {
    return {
      push : { title: `⏰ Cita en ${lapso}`, body: `👤 ${clienteRaw}\n✂️ ${servicioRaw}\n🕐 ${h}`, url: '/admin', tag: `rem-adm-${job.appointment_id}` },
      email: {
        subject: `⏰ Recordatorio: cita en ${lapso}`,
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
          <h2 style="margin:0 0 16px;color:#b91c1c">Recordatorio de cita (${lapso})</h2>
          <table style="width:100%;border-collapse:collapse;font-size:15px">
            <tr><td style="padding:6px 0;color:#6b7280;width:110px">Cliente</td>  <td style="padding:6px 0;font-weight:600">${cliente}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Servicio</td> <td style="padding:6px 0">${servicio}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
          </table>
        </div>`,
      },
    }
  }

  // cliente - reminder_60
  return {
    push : { title: `⏰ ¡Tu cita es en ${lapso}!`, body: `✂️ ${servicioRaw}\n🕐 Hoy a las ${h} en Jelsy Barber`, url: '/', tag: `rem-cli-${job.appointment_id}` },
    email: {
      subject: `⏰ Tu cita es en ${lapso} — Jelsy Barber`,
      html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
        <h2 style="margin:0 0 16px;color:#b91c1c">¡Tu cita está próxima!</h2>
        <p style="margin:0 0 16px">Hola <strong>${cliente}</strong>, tienes una cita en <strong>Jelsy Barber</strong> dentro de <strong>${lapso}</strong>:</p>
        <table style="width:100%;border-collapse:collapse;font-size:15px">
          <tr><td style="padding:6px 0;color:#6b7280;width:110px">Servicio</td><td style="padding:6px 0;font-weight:600">${servicio}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Hora</td>     <td style="padding:6px 0">${h}</td></tr>
        </table>
        ${manageBlock}
        <p style="margin-top:20px;font-size:13px;color:#9ca3af">¡Te esperamos!</p>
      </div>`,
    },
  }
}

// ─── Brevo ───────────────────────────────────────────────────────────────────
async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method : 'POST',
    headers: {
      'accept'      : 'application/json',
      'api-key'     : BREVO_API_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender     : { name: BREVO_FROM_NAME, email: BREVO_FROM_EMAIL },
      to         : [{ email: to }],
      subject,
      htmlContent: html,
    }),
  })
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`)
}

// ─── Handler principal ───────────────────────────────────────────────────────
Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? ''
  const auth = req.headers.get('authorization') ?? ''
  if (!secret || !safeEqual(auth, `Bearer ${secret}`))
    return new Response('forbidden', { status: 403 })

  const { data: jobs, error } = await sb
    .from('notification_queue')
    .select('*, appointments(starts_at, status, manage_token, customers(full_name, email), services(name))')
    .eq('status', 'pending')
    .lte('run_at', new Date().toISOString())
    .lt('attempts', MAX_ATTEMPTS)
    .limit(50)

  if (error) {
    console.error('send-reminders notification_queue error:', error)
    return new Response('internal_error', { status: 500 })
  }

  const { data: off } = await sb.from('notification_settings').select('user_id').eq('reminders_enabled', false)
  const disabled = new Set((off ?? []).map((r: any) => r.user_id))

  let sent = 0, failed = 0
  const log: any[] = []

  for (const job of jobs ?? []) {
    const a = job.appointments
    const validStatus = job.kind === 'booking_cancelled'
      ? a?.status === 'cancelled'
      : a && ['pending', 'confirmed'].includes(a.status)

    if (!a || !validStatus) {
      await sb.from('notification_queue').update({ status: 'cancelled' }).eq('id', job.id)
      continue
    }

    const msg     = compose(job, a)
    let   ok      = 0
    let   lastErr = ''

    const clientEmail: string | null = a.customers?.email ?? null
    const toEmail = job.recipient === 'client'
      ? (validEmail(clientEmail) ? clientEmail!.trim().toLowerCase() : null)
      : (validEmail(ADMIN_EMAIL) ? ADMIN_EMAIL.trim().toLowerCase() : null)

    log.push({ job_id: job.id, recipient: job.recipient, kind: job.kind, hasEmail: !!toEmail })

    // ── Web Push ──────────────────────────────────────────────────────────
    if (msg.push) {
      let q = sb.from('push_subscriptions').select('*')
      q = job.recipient === 'admin'
        ? q.eq('role', 'admin')
        : q.eq('appointment_id', job.appointment_id)
      const { data: subsAll } = await q
      const subs = (subsAll ?? []).filter((s: any) => !(s.user_id && disabled.has(s.user_id)))

      for (const s of subs) {
        if (typeof s.endpoint !== 'string' || !/^https:\/\/[^/\s]+/i.test(s.endpoint) || /^https:\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[::1\])/i.test(s.endpoint)) {
          await sb.from('push_subscriptions').delete().eq('id', s.id)
          continue
        }
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify(msg.push),
          )
          ok++
        } catch (e: any) {
          lastErr = `push: ${e.statusCode ?? ''} ${e.body ?? e.message}`
          if (e.statusCode === 404 || e.statusCode === 410)
            await sb.from('push_subscriptions').delete().eq('id', s.id)
        }
      }
    }

    // ── Correo vía Brevo ──────────────────────────────────────────────────
    if (BREVO_API_KEY && BREVO_FROM_EMAIL && msg.email) {
      if (toEmail) {
        try {
          await sendEmail(toEmail, msg.email.subject, msg.email.html)
          ok++
        } catch (e: any) {
          lastErr = `email: ${e.message ?? String(e)}`
        }
      } else if (job.recipient === 'client') {
        ok++
      }
    }

    // ── Resultado ─────────────────────────────────────────────────────────
    if (ok > 0) {
      await sb.from('notification_queue').update({
        status  : 'sent',
        sent_at : new Date().toISOString(),
        message : msg.push?.body ?? msg.email?.subject ?? '',
        error   : lastErr || null,
        attempts: job.attempts + 1,
      }).eq('id', job.id)
      sent++
    } else {
      const attempts = job.attempts + 1
      await sb.from('notification_queue').update({
        attempts,
        error : lastErr || 'Sin canal disponible',
        status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        run_at: new Date(Date.now() + attempts * 2 * 60_000).toISOString(),
      }).eq('id', job.id)
      failed++
    }
  }

  return Response.json({ processed: jobs?.length ?? 0, sent, failed, log })
})
