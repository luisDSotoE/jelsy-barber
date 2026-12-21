# CLAUDE.md — Jelsy Barber

Antes de planear o escribir código en este repositorio, lee y cumple estrictamente [AGENTS.md](./AGENTS.md).

## Seguridad (obligatorio)
- Valida toda entrada y regla de negocio en el backend (PostgreSQL RLS/RPC o Edge Functions), nunca solo en el frontend.
- Usa consultas parametrizadas (SDK de Supabase / parámetros PL/pgSQL); nunca concatenes SQL con entrada de usuario.
- Nunca escribas claves ni secretos en el código: usa `.env` (ignorado en `.gitignore`) y secretos de Supabase/Vercel.
- Contraseñas gestionadas por Supabase Auth (bcrypt, mínimo 8 caracteres) con soporte de 2FA (TOTP / `aal2`) en `/admin`.
- Verifica autenticación y rol (`is_owner()` / `is_admin()`) en cada tabla (RLS), RPC y Edge Function. Mantén separación de funciones entre `owner` y `barber`.
- Al cambiar la firma de una función SQL, haz `DROP FUNCTION IF EXISTS` de la firma anterior para evitar sobrecargas inseguras.
- No muestres errores internos (`error.message`) ni stack traces al usuario; usa mensajes seguros (`errMsg`).
- Nunca uses `dangerouslySetInnerHTML`, `innerHTML` ni `eval`; escapa HTML en correos (`escapeHtml`) y valida URLs (`safeHttpUrl`).
- Restringe subidas de archivos por tamaño y tipo MIME en cliente y servidor (sin SVG).
- Confirma que cualquier paquete npm/Deno existe oficialmente antes de instalarlo (prevención de slopsquatting).
- Ejecuta `npm run typecheck`, `npm test` y `npm run build` antes de confirmar cambios.
