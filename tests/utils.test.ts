import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addDays,
  bogotaDate,
  dayStart,
  effectivePrice,
  errMsg,
  isBogotaSunday,
  localToIso,
  safeHttpUrl,
  waLink,
  weekdayName,
} from '../src/lib/utils.ts'

test('bogotaDate y dayStart usan UTC-5 correctamente', () => {
  // 2026-12-02T03:00:00Z son las 22:00 del 1 de dic en Bogotá (UTC-5)
  assert.equal(bogotaDate('2026-12-02T03:00:00Z'), '2026-12-01')
  assert.equal(dayStart('2026-12-01'), '2026-12-01T05:00:00.000Z')
  assert.equal(localToIso('2026-12-01T14:30'), '2026-12-01T19:30:00.000Z')
})

test('addDays y weekdayName calculan días sin desfase', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01')
  assert.equal(addDays('2026-12-01', -1), '2026-11-30')
  assert.equal(weekdayName(0), 'Domingo')
  assert.equal(weekdayName(6), 'Sábado')
})

test('effectivePrice aplica sunday_price solo los domingos en hora de Bogotá', () => {
  const svc = { price: 15000, sunday_price: 18000 }
  // 2026-12-06 es domingo en Bogotá; 2026-12-07T04:00Z sigue siendo domingo 11pm en Bogotá
  assert.equal(isBogotaSunday('2026-12-06T15:00:00Z'), true)
  assert.equal(isBogotaSunday('2026-12-07T04:00:00Z'), true)
  assert.equal(effectivePrice(svc, '2026-12-06T15:00:00Z'), 18000)

  // 2026-12-01 es martes en Bogotá
  assert.equal(isBogotaSunday('2026-12-01T15:00:00Z'), false)
  assert.equal(effectivePrice(svc, '2026-12-01T15:00:00Z'), 15000)
  assert.equal(effectivePrice({ price: 12000, sunday_price: null }, '2026-12-06T15:00:00Z'), 12000)
})

test('waLink limpia caracteres no numéricos del teléfono', () => {
  assert.equal(
    waLink('+57 (300) 123-4567', 'Hola Jelsy'),
    'https://wa.me/573001234567?text=Hola%20Jelsy',
  )
})

test('errMsg traduce códigos de negocio de PostgreSQL', () => {
  assert.match(errMsg({ message: 'slot_unavailable' }), /ya no está disponible/i)
  assert.match(errMsg({ message: 'invalid_email' }), /correo electrónico válido/i)
  assert.match(errMsg({ message: 'too_many_bookings' }), /máximo de 3 citas/i)
  assert.match(errMsg({ message: 'too_many_requests' }), /demasiadas solicitudes/i)
  assert.match(errMsg({ message: 'invalid_push' }), /no se pudo registrar el recordatorio/i)
  assert.match(errMsg({ message: 'file_too_large' }), /5 MB/i)
  assert.match(errMsg({ message: 'invalid_file_type' }), /JPG, PNG, WebP o AVIF/i)
  assert.match(errMsg({ message: 'cannot_cancel' }), /no se puede cancelar/i)
  assert.match(errMsg({ message: 'past_appointment' }), /ya pasó/i)
  assert.equal(errMsg({ message: 'pg_internal_stack_trace_123' }), 'Ocurrió un error inesperado. Intenta de nuevo.')
})

test('safeHttpUrl solo permite enlaces http/https', () => {
  assert.equal(safeHttpUrl('https://instagram.com/jelsy'), 'https://instagram.com/jelsy')
  assert.equal(safeHttpUrl('javascript:alert(1)'), '')
  assert.equal(safeHttpUrl(null), '')
})
