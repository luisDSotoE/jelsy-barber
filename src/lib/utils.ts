// Bogotá es UTC-5 todo el año (sin horario de verano).
export const TZ = 'America/Bogota'

export const cop = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0)

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' })

export const fmtDateShort = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { timeZone: TZ, day: 'numeric', month: 'short' })

/** YYYY-MM-DD en hora de Bogotá */
export const bogotaDate = (d: Date | string = new Date()) =>
  new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })

export const isBogotaSunday = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, weekday: 'short' }) === 'Sun'

export const effectivePrice = (svc: { price: number; sunday_price?: number | null }, iso?: string) =>
  iso && svc.sunday_price != null && isBogotaSunday(iso) ? svc.sunday_price : svc.price

export const addDays = (ymd: string, n: number) => {
  const d = new Date(ymd + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const dayStart = (ymd: string) => new Date(ymd + 'T00:00:00-05:00').toISOString()

/** Convierte el valor de <input type="datetime-local"> (hora Bogotá) a ISO */
export const localToIso = (v: string) => new Date(v + ':00-05:00').toISOString()

export const weekdayName = (i: number) => ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][i]

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente', confirmed: 'Confirmada', cancelled: 'Cancelada', completed: 'Completada', no_show: 'No asistió',
}

/** Enlace wa.me con mensaje preparado: el usuario debe pulsar "enviar" manualmente. */
export const waLink = (phone: string, text: string) =>
  `https://wa.me/${(phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`

export const safeHttpUrl = (url?: string | null) =>
  url && /^https?:\/\//i.test(url.trim()) ? url.trim() : ''

export const errMsg = (e: any) => {
  const m = e?.message || String(e)
  if (m.includes('slot_unavailable')) return 'Ese horario ya no está disponible. Elige otro.'
  if (m.includes('invalid_email')) return 'Ingresa un correo electrónico válido.'
  if (m.includes('invalid_data')) return 'Revisa tu nombre y teléfono.'
  if (m.includes('too_many_bookings')) return 'Ya tienes el máximo de 3 citas activas pendientes. Cancela o completa una para agendar otra.'
  if (m.includes('too_many_requests')) return 'Demasiadas solicitudes en poco tiempo. Espera unos minutos e intenta de nuevo.'
  if (m.includes('invalid_push')) return 'No se pudo registrar el recordatorio en este navegador.'
  if (m.includes('file_too_large')) return 'La imagen supera el límite permitido de 5 MB.'
  if (m.includes('invalid_file_type')) return 'Solo se permiten imágenes JPG, PNG, WebP o AVIF.'
  if (m.includes('Permiso de notificaciones denegado')) return 'Permiso de notificaciones denegado.'
  if (m.includes('no admite notificaciones push')) return 'Este navegador no admite notificaciones push.'
  if (m.includes('not_found')) return 'No encontramos esa cita o el enlace no es válido.'
  if (m.includes('cannot_cancel')) return 'Esta cita ya no se puede cancelar.'
  if (m.includes('past_appointment')) return 'No puedes cancelar una cita cuya hora ya pasó.'
  if (m.includes('violates foreign key')) return 'Está en uso por otros registros. Desactívalo en lugar de eliminarlo.'
  return 'Ocurrió un error inesperado. Intenta de nuevo.'
}
