# Jelsy Barber

Reservas de citas, panel de administración, finanzas y recordatorios Web Push (PWA).
Stack: React + Vite + TypeScript + Tailwind, Supabase (Postgres, Auth, Storage, Edge Functions, Cron), Vercel.

## 1. Arrancar en local

```bash
npm install
cp .env.example .env.local     # y completa los valores (ver pasos 2 a 4)
npm run dev
```

## 2. Supabase (plan Free)

1. Crea un proyecto en supabase.com.
2. SQL Editor → pega y ejecuta `supabase/migrations/001_init.sql`.
3. Authentication → Users → **Add user** (tu correo y contraseña). Luego, en el SQL Editor:
   ```sql
   insert into profiles(id, full_name, is_admin)
   select id, 'Jelsy', true from auth.users where email = 'TU_CORREO';
   ```
4. Settings → API: copia **Project URL** y **anon key** a `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
5. Entra a `/admin/login`. En **Horarios** configura los días (vienen desactivados: sin horario nadie puede reservar) y en **Ajustes** completa WhatsApp, ubicación y redes.

## 3. Claves VAPID (notificaciones)

```bash
npx web-push generate-vapid-keys
```
- La clave **pública** va en `.env.local` como `VITE_VAPID_PUBLIC_KEY`.
- La **privada** NUNCA va en el frontend: solo como secreto de la Edge Function.

## 4. Edge Function y Cron (recordatorios Push + Correo)

```bash
npm i -g supabase
supabase login && supabase link --project-ref TU_PROJECT_REF
supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:tu@correo.com CRON_SECRET=cadena-larga-aleatoria RESEND_API_KEY=re_... ADMIN_EMAIL=tu@correo.com
supabase functions deploy send-reminders --no-verify-jwt
```
Luego edita `supabase/migrations/002_cron.sql` (reemplaza `<PROJECT_REF>` y `<CRON_SECRET>`) y ejecútalo en el SQL Editor.
Cron llama a la función cada minuto; esta envía lo pendiente de `notification_queue` con reintentos (máx. 5), elimina suscripciones expiradas y cancela recordatorios de citas canceladas o reprogramadas.

Notas:
- Los push solo funcionan en HTTPS (Vercel) o `localhost`, y con la app construida (`npm run build && npm run preview`); el service worker está desactivado en `dev`.
- iPhone: las notificaciones solo funcionan si la app se **instala en la pantalla de inicio** (iOS 16.4+).
- Web Push no garantiza entrega (permisos, conexión, sistema operativo).
- El cliente activa su recordatorio con un botón después de reservar (no se pide permiso al entrar).

## 5. Despliegue en Vercel

1. Sube el repo a GitHub e impórtalo en Vercel (framework: Vite).
2. Variables de entorno: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`.
3. `vercel.json` ya redirige todas las rutas a `index.html`.
Nota: el plan Hobby de Vercel es solo para uso no comercial; para un negocio revisa sus condiciones vigentes (alternativas gratuitas: Cloudflare Pages, Netlify).

## Cómo funciona la seguridad de reservas
- Disponibilidad calculada en PostgreSQL (`get_available_slots`) según horarios, pausas, bloqueos y duración real.
- `create_appointment` revalida en el servidor y una restricción `EXCLUDE` impide citas superpuestas aun con reservas simultáneas.
- RLS: el público solo lee servicios, productos, galería y horarios; clientes y citas solo las ve el administrador.
- Ingresos = solo pagos registrados al completar la cita.

## Pendiente por definir (no se inventó)
Horarios, WhatsApp, ubicación, redes, texto "Sobre nosotros" y precios de domingo: se configuran desde el panel.
