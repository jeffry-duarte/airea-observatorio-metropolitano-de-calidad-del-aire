# Proyecto de grado AIREA

## Integrantes

- Jeffry Duarte
- María Paula Padilla
- Luna Hernández
- Duvan Rodríguez
- Valentina (colaboradora)

## Descripción

API FastAPI del sitio web AIREA para consulta de calidad del aire. La interfaz mantiene los endpoints `/api`; las cuentas, perfiles, sesiones e invitaciones se guardan en Supabase Postgres. Cambio de ejemplo.

## Configurar Supabase

1. Crea un proyecto de Supabase. Configura `SUPABASE_URL` y `SUPABASE_ANON_KEY` con los datos de **Project Settings > API**, y copia la cadena PostgreSQL desde **Project Settings > Database**.
2. Usa el mismo proyecto para `SUPABASE_URL` y `SUPABASE_DATABASE_URL` (o `DATABASE_URL`). Supabase Auth guarda las credenciales; los perfiles que aparecen en el panel administrativo se guardan en la tabla `users` de esa base PostgreSQL. Un usuario que ya existe en Auth pero no tiene perfil local se incorpora al iniciar sesión correctamente.
3. Copia `.env.example` como `.env` junto a este README y configura `SUPABASE_DATABASE_URL`. No pongas la contraseña de la base en variables `VITE_`, no la subas a Git ni la compartas por chat.
4. Genera un valor criptográficamente aleatorio de al menos 32 bytes y guárdalo como `AIREA_JWT_SECRET` en el mismo `.env`. Mantén este secreto privado y estable entre reinicios.
5. Instala dependencias e inicia la API desde la raíz del proyecto. Al arrancar, Alembic aplica las migraciones, actualiza las tablas necesarias y activa Row Level Security sin políticas de acceso público. La conexión a la base ocurre solo en el backend.

Para aplicar manualmente las migraciones de una base de datos que ya tiene el esquema anterior, ejecuta desde la raíz:

```powershell
python -m alembic -c backend/alembic.ini upgrade head
```

`SUPABASE_DATABASE_URL` es obligatoria tanto en desarrollo como en producción; el backend no vuelve silenciosamente a SQLite. SQLite queda disponible solo para la migración única de datos y pruebas explícitamente habilitadas con `AIREA_TEST_MODE=1` y `AIREA_TEST_DATABASE_URL`.

En desarrollo local, el backend acepta los orígenes `127.0.0.1` y `localhost` en los puertos `8000` (backend) y `3000` (frontend). Si usas otro host o puerto, agrega su origen exacto a `AIREA_PUBLIC_ORIGINS`, separado por comas; no configures comodines.

## Configurar el asistente de IA

El endpoint prioriza Gemini cuando `GEMINI_API_KEY` está configurada y, si no, usa OpenAI con `OPENAI_API_KEY`. Configura la clave elegida en `backend/airea_api/.env` (copiado de `backend/airea_api/.env.example`) y reinicia o vuelve a desplegar la API. `GEMINI_MODEL` y `OPENAI_MODEL` son opcionales; por defecto se usan `gemini-flash-lite-latest` y `gpt-4o-mini`, respectivamente. Las claves nunca deben ir en el frontend, en variables `VITE_` ni en el repositorio.

Si el asistente informa falta de cuota, confirma que la clave corresponda al proyecto que estás revisando, que la facturación de la API esté activa y que el límite de gasto del proyecto no se haya alcanzado. El uso de ChatGPT y el de la API se facturan por separado. Si informa un límite temporal de solicitudes, espera y vuelve a intentarlo; si persiste, revisa los límites del proyecto y del modelo.

## Administracion del sitio

Al iniciar, la API crea las tablas de avisos, ajustes de estaciones y umbrales en Supabase, con RLS habilitado y acceso de escritura solo desde el backend.

La cuenta asociada a `duartecarrascal42@gmail.com` recibe automáticamente el rol superadministrador al registrarse/iniciar sesión; la migración existente también actualiza una cuenta ya creada. Este rol está protegido contra eliminación y cambios de rol. Los administradores comunes ya no ven controles de estaciones ni umbrales y esas rutas de escritura requieren autorización de superadministrador.

Para habilitar el panel:

1. Si la base no tiene una cuenta administradora, configura temporalmente un valor aleatorio y privado en `AIREA_ADMIN_SETUP_TOKEN` en el `.env` del backend.
2. Desde el modal de acceso del sitio, elige **Configurar administrador** e ingresa ese token para crear la primera cuenta. No compartas el token ni lo guardes en el frontend.
3. Borra el token del `.env` después de crear la cuenta. Las siguientes cuentas administrativas se crean desde **Admin > Invitaciones**; el código de un solo uso se debe compartir privadamente y vence en siete días.
4. Inicia sesión con la cuenta administradora y abre **Admin** en la barra superior.

El panel permite consultar y editar perfiles y roles de usuario, revocar invitaciones, redactar avisos públicos, cambiar el nombre/zona/visibilidad de estaciones y ajustar umbrales de avisos. Protege la última cuenta administradora y la última estación activa. Los cambios de estaciones no modifican coordenadas ni mediciones de fuentes externas; los umbrales solo afectan las opciones informativas de alerta y no reemplazan normas sanitarias.

## Migrar datos existentes

Antes de cambiar un despliegue que tenga cuentas, haz una copia de seguridad del archivo SQLite. Configura `SUPABASE_DATABASE_URL` en el `.env` ignorado por Git y ejecuta desde la raíz del workspace:

```powershell
python -m backend.airea_api.db.migrate_sqlite_to_supabase --source data/airea.sqlite
```

La migración copia cuentas (incluidos sus hashes de contraseña), perfiles, sesiones e invitaciones, y solo imprime cantidades de registros. Los roles asociados se crean en la tabla `roles`; los hashes Scrypt antiguos se convierten a Bcrypt al iniciar sesión, sin requerir las contraseñas actuales. Se puede repetir después de una migración exitosa. No borres la copia SQLite hasta verificar el acceso a la base Supabase.

El inicio de sesión usa JWT HS256 en una cookie `HttpOnly`; la sesión sigue siendo revocable en la base de datos y el rol se compara con el valor actual almacenado. Las personas deberán iniciar sesión de nuevo al desplegar el cambio desde los tokens de sesión anteriores.

## Recuperación de contraseña

La recuperación no usa una simulación: el backend solicita el correo a `POST /auth/v1/recover` y actualiza la contraseña en `PUT /auth/v1/user` con el token de recuperación que Supabase devuelve al abrir el enlace. Las pruebas automatizadas simulan las respuestas HTTP de Supabase; no envían correos reales.

Para producción:

1. En Render, configura `SUPABASE_URL` y `SUPABASE_ANON_KEY` con valores del mismo proyecto que `SUPABASE_DATABASE_URL`. Usa la clave pública `anon`/publishable, nunca `service_role`.
2. En **Supabase > Authentication > URL Configuration**, configura el **Site URL** y agrega como **Redirect URLs** los orígenes exactos `https://airea-jeffry-duarte.netlify.app`, `https://airea-observatorio-metropolitano-de.onrender.com` y `https://airea-observatorio.onrender.com`. Agrega también los orígenes locales que uses en desarrollo. No uses comodines.
3. En **Supabase > Authentication > Providers > Email**, habilita el proveedor de correo. Configura SMTP propio y un remitente verificado para entregar mensajes a cuentas reales; el SMTP de prueba de Supabase tiene restricciones de destinatarios y frecuencia.
4. El `render.yaml` permite esos tres orígenes en `AIREA_PUBLIC_ORIGINS`. Si cambias los dominios, actualiza tanto esa variable como la lista de Redirect URLs en Supabase.

El enlace vuelve al mismo origen desde el que se solicitó la recuperación. Si la API responde `403`, revisa `AIREA_PUBLIC_ORIGINS`; si la solicitud se acepta pero no llega el correo, revisa el proveedor Email, SMTP, el remitente y las Redirect URLs de Supabase.

El inicio de sesión limita a ocho intentos por dirección IP cada 15 minutos. Si se alcanza el límite, la API responde `429` e indica cuánto esperar en la cabecera `Retry-After`.

## Instalar y ejecutar

Desde la raiz del workspace:

```powershell
Copy-Item backend/airea_api/.env.example backend/airea_api/.env
python -m pip install -r backend/requirements.txt
python backend/run.py
python -m uvicorn backend.airea_api.main:app --reload
```
