# Jelsy Barber

Reservas de citas, panel de administración, finanzas, gestión de usuarios y recordatorios Web Push + Correo electrónico (Brevo).
Stack: React + Vite + TypeScript + Tailwind, Supabase (Postgres, Auth, Storage, Edge Functions, Cron), Vercel.

## 1. Arrancar en local

```bash
npm install
cp .env.example .env.local     # y completa los valores
npm run dev
```

## 2. Supabase (plan Free)

1. Crea un proyecto en supabase.com.
2. En **SQL Editor**, ejecuta en orden:
   - `supabase/migrations/001_init.sql`
   - `supabase/migrations/003_email_notifications.sql`
   - `supabase/migrations/004_improvements.sql`
   - `supabase/migrations/005_security.sql`
   - `supabase/migrations/006_audit_logs.sql`
   - `supabase/migrations/007_security_hardening.sql`
   - `supabase/migrations/008_roles_and_security.sql`
3. Authentication → Users → **Add user** (tu correo y contraseña). Luego, en el SQL Editor:
   ```sql
   insert into profiles(id, full_name, is_admin)
   select id, 'Jelsy', true from auth.users where email = 'TU_CORREO';
   ```
4. En **Authentication → URL Configuration**, agrega `https://TU-APP.vercel.app/admin/reset-password` a **Redirect URLs** para que funcione la recuperación de contraseña.
5. Settings → API: copia **Project URL** y **anon key** a `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
6. Entra a `/admin/login`. En **Horarios** configura los días y en **Ajustes** completa WhatsApp, ubicación y redes. Desde **Usuarios** puedes crear o eliminar administradores.

## 3. Claves VAPID (notificaciones Web Push)

```bash
npx web-push generate-vapid-keys
```
- La clave **pública** va en `.env.local` como `VITE_VAPID_PUBLIC_KEY`.
- La **privada** NUNCA va en el frontend: solo como secreto de la Edge Function.

## 4. Edge Functions y Cron (Brevo + Web Push)

```bash
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase secrets set \
  VAPID_PUBLIC_KEY=... \
  VAPID_PRIVATE_KEY=... \
  VAPID_SUBJECT=mailto:tu@correo.com \
  CRON_SECRET=cadena-larga-aleatoria \
  BREVO_API_KEY=xkeysib-... \
  BREVO_FROM_EMAIL=tu-remitente@gmail.com \
  BREVO_FROM_NAME="Jelsy Barber" \
  ADMIN_EMAIL=tu-correo-admin@gmail.com \
  APP_URL=https://TU-APP.vercel.app
npx supabase functions deploy send-reminders --no-verify-jwt
npx supabase functions deploy admin-users --no-verify-jwt
```

Luego edita `supabase/migrations/002_cron.sql` (reemplaza `<PROJECT_REF>` y `<CRON_SECRET>`) y ejecútalo en el SQL Editor.
Cron llama a `send-reminders` cada minuto para enviar avisos de nueva cita, confirmación, cancelación y recordatorios de 60 minutos antes por Web Push y correo (Brevo).

## 5. Despliegue en Vercel

1. Sube el repo a GitHub e impórtalo en Vercel (framework: Vite).
2. Variables de entorno: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`.
3. `vercel.json` ya redirige todas las rutas a `index.html` e incluye cabeceras de seguridad (`HSTS`, `CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).

## 6. Operación, roles, 2FA y respaldos

- **Reglas de seguridad para IA**: [AGENTS.md](./AGENTS.md) y [CLAUDE.md](./CLAUDE.md) fijan las reglas permanentes de seguridad del proyecto.
- **Roles (`owner` vs `barber`)**: El dueño gestiona finanzas, gastos, catálogo, horarios, ajustes, usuarios y borrados definitivos; el barbero opera agenda y clientes sin acceso a finanzas ni borrados.
- **Verificación en 2 pasos (2FA)**: Cada administrador o barbero puede activar TOTP desde **Admin → Ajustes → Verificación en 2 pasos (2FA)**.
- **CORS en desarrollo local**: `admin-users` solo permite `APP_URL` en producción. Si pruebas `admin-users` desde `localhost:5173`, define el secreto `ALLOW_LOCAL_ORIGIN=true` temporalmente en Supabase.
- **Respaldos diarios automatizados**: `.github/workflows/backup.yml` genera un `pg_dump` diario comprimido (`.sql.gz`), verifica su integridad con `gzip -t` y lo guarda 30 días como artefacto privado de GitHub Actions. Para activarlo, agrega el secreto `SUPABASE_DB_URL` (Session Pooler URI de solo lectura o conexión directa desde Supabase → Connect) en **GitHub → Settings → Secrets and variables → Actions**.
- **Dependencias**: `.github/dependabot.yml` revisa semanalmente actualizaciones de seguridad de `npm` y GitHub Actions.
