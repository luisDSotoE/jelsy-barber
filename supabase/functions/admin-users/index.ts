// Gestión de usuarios administradores desde el panel.
// Despliegue: supabase functions deploy admin-users --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

const sb = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

async function requireAdmin(req: Request) {
  const auth = req.headers.get('authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (!token) return null

  const { data: { user }, error } = await sb.auth.getUser(token)
  if (error || !user) return null

  const { data: profile } = await sb
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .maybeSingle()

  return profile?.is_admin ? user : null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  const caller = await requireAdmin(req)
  if (!caller) return json({ error: 'No autorizado' }, 401)

  if (req.method === 'GET') {
    const [{ data: profiles, error: pErr }, { data: authList, error: aErr }] = await Promise.all([
      sb.from('profiles').select('id, full_name, is_admin, created_at').order('created_at', { ascending: false }),
      sb.auth.admin.listUsers({ perPage: 200 }),
    ])
    if (pErr) return json({ error: pErr.message }, 500)
    if (aErr) return json({ error: aErr.message }, 500)

    const emailById = new Map((authList?.users ?? []).map((u) => [u.id, u.email ?? '']))
    const users = (profiles ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      is_admin: p.is_admin,
      email: emailById.get(p.id) ?? '',
      created_at: p.created_at,
    }))
    return json({ users })
  }

  if (req.method === 'POST') {
    const body = await req.json().catch(() => ({}))
    const fullName = String(body.full_name ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')

    if (fullName.length < 2) return json({ error: 'Ingresa el nombre completo.' }, 400)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Ingresa un correo válido.' }, 400)
    if (password.length < 6) return json({ error: 'La contraseña debe tener al menos 6 caracteres.' }, 400)

    const { data: created, error: cErr } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    })
    if (cErr) return json({ error: cErr.message }, 400)

    const { error: pErr } = await sb.from('profiles').upsert({
      id: created.user.id,
      full_name: fullName,
      is_admin: true,
    })
    if (pErr) return json({ error: pErr.message }, 500)

    return json({ user: { id: created.user.id, full_name: fullName, email, is_admin: true } }, 201)
  }

  if (req.method === 'DELETE') {
    const body = await req.json().catch(() => ({}))
    const targetId = String(body.id ?? '')
    if (!targetId) return json({ error: 'Falta el id del usuario.' }, 400)
    if (targetId === caller.id) return json({ error: 'No puedes eliminar tu propio usuario.' }, 400)

    const { error: dErr } = await sb.auth.admin.deleteUser(targetId)
    if (dErr) return json({ error: dErr.message }, 400)
    return json({ ok: true })
  }

  return json({ error: 'Método no soportado' }, 405)
})
