# Reglas de Seguridad y Arquitectura — Jelsy Barber

Estas reglas son obligatorias para cualquier agente de IA o desarrollador que modifique este repositorio.

## Stack y arquitectura
- **Frontend**: React + Vite + TypeScript + Tailwind CSS (desplegado en Vercel).
- **Backend**: Supabase (PostgreSQL con RLS, Supabase Auth con MFA/TOTP, Storage bucket `media`, Edge Functions en Deno).
- **Notificaciones**: Web Push (VAPID) y Brevo (correo).

## Seguridad (obligatorio)
1. **Validación siempre en backend**: La validación en React es solo UX. Toda regla de negocio (disponibilidad, precios, formatos, longitudes, límites anti-abuso) debe validarse en PostgreSQL (RPC/constraints/triggers) o en Edge Functions.
2. **Consultas parametrizadas**: Usa el SDK de Supabase o parámetros PL/pgSQL. Nunca concatenes entrada de usuario en SQL dinámico (`EXECUTE` con variables sin `format(%L)`).
3. **Secretos fuera del código y de Git**:
   - Nunca escribas claves, tokens ni contraseñas en el código fuente, migraciones ni documentación.
   - Solo variables `VITE_*` públicas van al frontend.
   - `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `BREVO_API_KEY` y `CRON_SECRET` viven únicamente como secretos de Supabase Edge Functions.
   - Mantén `.env` y `.env.*` en `.gitignore` (`!.env.example`).
4. **Control de acceso (Zero Trust + Mínimo privilegio + Separación de funciones)**:
   - Toda tabla nueva en PostgreSQL **debe** tener `ENABLE ROW LEVEL SECURITY` y políticas explícitas en la misma migración.
   - Nunca confíes solo en el frontend para ocultar botones: aplica permisos con `is_admin()` (staff operativo) e `is_owner()` (dueño: finanzas, gastos, usuarios, configuración, borrados definitivos, `audit_logs`).
   - Las cuentas nuevas deben crearse con el rol mínimo (`barber`) por defecto; nunca eleves privilegios sin verificación en backend.
   - Al actualizar funciones SQL con nuevos parámetros, elimina explícitamente la firma anterior (`DROP FUNCTION IF EXISTS ...`) para no dejar sobrecargas vulnerables.
   - Cada Edge Function debe validar autenticación (`getUser` + rol en `profiles`, o `CRON_SECRET` con comparación en tiempo constante `safeEqual`).
5. **Autenticación y contraseñas**:
   - Delega el almacenamiento de contraseñas a Supabase Auth (bcrypt). Nunca guardes contraseñas propias.
   - Exige mínimo **8 caracteres** y mantén soporte de verificación en 2 pasos (**2FA / TOTP**, nivel `aal2`) en `/admin`.
6. **Sin XSS ni fugas de errores internos**:
   - Prohibido `dangerouslySetInnerHTML`, `innerHTML`, `eval` y `document.write`.
   - Escapa cualquier dato de usuario en plantillas HTML de correos (`escapeHtml`) y valida enlaces externos con `safeHttpUrl`.
   - Nunca devuelvas `error.message` crudo de Postgres/Supabase al usuario final: registra el detalle en `console.error` (servidor) y muestra mensajes seguros en español (`errMsg`).
7. **Cabeceras, CORS y Storage**:
   - Conserva `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy` en `vercel.json`.
   - CORS en Edge Functions solo debe permitir `APP_URL` en producción (nunca `*` ni `localhost` fijo).
   - Toda subida de archivos debe restringir tamaño y MIME tanto en cliente como en `storage.buckets` (solo imágenes raster, nunca `.svg`).
8. **Auditoría inmutable**:
   - `audit_logs` es de solo lectura para `owner` (`FOR SELECT`); ningún usuario puede modificar ni borrar logs.
9. **Cadena de suministro (anti-slopsquatting)**:
   - Antes de instalar cualquier paquete npm o import Deno, confirma que existe oficialmente y justifica su necesidad.
   - Ejecuta `npm run typecheck`, `npm test` y `npm run build` antes de hacer commit.

## Clasificación de datos
- **Públicos**: `services` (activos), `products` (disponibles), `gallery`, `business_settings`, `business_hours`, `special_hours`, bucket `media`.
- **Internos**: `appointments`, `payments`, `expenses`, `blocked_times`, `notification_queue`, `notifications`, `audit_logs`.
- **Sensibles**: `customers` (teléfono/correo), `push_subscriptions` (`p256dh`/`auth`), `appointments.manage_token`, secretos de servidor.
