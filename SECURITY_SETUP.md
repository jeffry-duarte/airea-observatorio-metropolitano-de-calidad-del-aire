# Configuración segura de AIREA

## Desarrollo local

1. Copia la carpeta completa del proyecto. No es necesario enviar `node_modules`, `.venv` ni `frontend/dist`; se reconstruyen localmente.
2. Instala Python 3.11 o posterior y Node.js 22.12 o posterior.
3. Instala las dependencias bloqueadas del backend y frontend:

   ```powershell
   py -3 -m pip install -r backend/requirements.txt
   cd frontend
   npm ci
   cd ..
   ```

4. Copia `backend/.env.example` a `backend/.env` y `frontend/.env.example` a `frontend/.env`. No compartas ni subas esos archivos `.env`; contienen la configuración local.
5. Genera una clave de configuración de administrador en PowerShell:

   ```powershell
   [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
   ```

6. Guarda el resultado como `AIREA_ADMIN_SETUP_TOKEN` en `backend/.env`. Genera otro valor aleatorio de 32 bytes con el mismo comando y guárdalo como `AIREA_JWT_SECRET`. No reutilices el token de configuración administrativa como secreto JWT.
7. Inicia ambos servicios desde `frontend` con `npm run dev`. Abre `http://127.0.0.1:3000`; el navegador usa ese mismo origen para la web y las solicitudes `/api/...`. Vite las reenvía al backend interno, que escucha por defecto en el puerto `8000`. Los dos procesos no pueden escuchar directamente en el mismo puerto. Por seguridad, el frontend escucha solo en este equipo de forma predeterminada. Para probarlo desde otro dispositivo de la misma red, establece `AIREA_DEV_HOST=0.0.0.0` antes de iniciarlo.
8. En AIREA, abre **Administrador** e ingresa el código una sola vez para crear la primera cuenta administrativa. Después, elimina `AIREA_ADMIN_SETUP_TOKEN` de `backend/.env` y reinicia el servidor.
9. La persona administradora puede crear invitaciones de un solo uso para personas designadas. Cada invitación está vinculada a un correo y vence en siete días.

La ubicación GPS es opcional: solo aparece en el mapa después de iniciar sesión y requiere que la persona pulse **Ubicarme con GPS** y conceda permiso al navegador. Se mantiene durante la sesión, se detiene al cerrar sesión y no se guarda en el perfil. La búsqueda usa OpenStreetMap Nominatim, prioriza geográficamente Cundinamarca y permite confirmar entre varias coincidencias antes de centrar el mapa. Al elegir un lugar, el backend consulta Open-Meteo/CAMS para sus coordenadas y presenta su pronóstico horario como estimación de modelo, nunca como lectura directa de una estación. La serie del lugar seleccionado sigue la hora elegida en la línea de tiempo del mapa.

### Asistente de IA

El asistente de AIREA necesita una clave de API de Gemini configurada únicamente en `backend/.env`:

```dotenv
GEMINI_API_KEY=tu_clave_privada
GEMINI_MODEL=gemini-flash-lite-latest
```

Reinicia el backend después de agregarla. Nunca pongas la clave en `frontend/.env`, en variables `VITE_` ni en el código del navegador. Si la clave no está configurada, el asistente indicará que no está disponible. Solo las personas con sesión iniciada pueden activar la ubicación GPS; requiere permiso explícito y, mientras está activa, las coordenadas exactas se envían a Gemini junto con cada pregunta. No se guardan en el perfil y dejan de compartirse al apagar el GPS, cerrar el chat o cerrar sesión.

`backend/requirements.txt` instala el backend FastAPI/Uvicorn y sus dependencias Python fijadas. `frontend/package.json` junto con `frontend/package-lock.json` instala y fija el frontend React/Vite y sus herramientas. Ambos conjuntos son independientes.

Para cambiar el puerto de desarrollo, establece `AIREA_DEV_PORT` (por defecto `3000`). En PowerShell:

```powershell
$env:AIREA_DEV_PORT = "5173"
npm run dev:frontend
```

Detén una instancia anterior con `Ctrl+C` antes de iniciar otra. Si el puerto solicitado ya está ocupado, el servidor ahora termina con un mensaje claro en lugar de cambiar silenciosamente a otro puerto.

En VS Code, para compartir acceso con compañeros sin enlazar el servidor a toda la red local, usa **Ports: Forward a Port** y reenvía el puerto mostrado al iniciar. Si el túnel genera un error 403, agrega el origen HTTPS exacto que VS Code asignó al puerto a la lista permitida antes de iniciar AIREA:

```powershell
$env:AIREA_PUBLIC_ORIGINS = "https://tu-dominio-de-reenvio"
py -3 backend/run.py
```

Reemplaza el ejemplo por el origen exacto mostrado en **Ports** (solo esquema y dominio, sin ruta). Configura el valor en `AIREA_PUBLIC_ORIGINS` tanto en `backend/.env` como en `frontend/.env`; así se permite ese dominio en la API y en Vite sin desactivar la protección de hosts ni aceptar cualquier origen. Si el dominio del túnel cambia, actualiza ambos archivos y reinicia ambos servidores. El reenvío es para desarrollo; no publiques el servidor de desarrollo directamente en Internet. Si compartes el reenvío, cualquier persona con acceso a la URL podría interactuar con la aplicación.

En **Ports**, cambia la visibilidad del puerto reenviado a la opción autorizada para tus compañeros (por ejemplo, **Organization** en Codespaces de organización). Un dominio permitido por AIREA no anula los permisos de acceso del túnel. Mantén el reenvío privado o limitado a la organización; evita **Public** para una aplicación de desarrollo.

Si el puerto interno `8000` ya está ocupado por otra instancia, puedes elegir otro puerto para la API; Vite seguirá enviando las solicitudes internamente:

```powershell
$env:AIREA_API_PORT = "8010"
npm run dev:frontend
```

Para un entorno Python aislado, crea y activa un virtualenv antes de instalar los paquetes:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r backend/requirements.txt
```

En macOS/Linux usa `python3 -m venv .venv`, activa con `source .venv/bin/activate` e instala con `python -m pip install -r backend/requirements.txt`.

Las cuentas nuevas almacenan contraseñas con Bcrypt. Las cuentas existentes con hashes Scrypt se conservan y se actualizan automáticamente a Bcrypt cuando inician sesión. El navegador recibe un JWT firmado en una cookie `HttpOnly`, `SameSite=Strict`; el servidor valida firma, vencimiento, sesión revocable y rol actual en la base de datos. Al cambiar desde las sesiones anteriores, las personas deberán iniciar sesión de nuevo. Los perfiles y sesiones se almacenan en la base configurada, que está excluida de Git.

Al iniciar, Alembic aplica las migraciones. La migración de roles conserva los roles actuales y los enlaza con la nueva tabla `roles`; no elimina las cuentas ni sus hashes.

## Fuentes de datos y claves

- El mapa usa OpenStreetMap y mosaicos de Esri sin claves API. Se muestran sus atribuciones en el mapa. Para sitios con mucho tráfico, usa un proveedor de mosaicos con un plan y límites adecuados; el servicio público de mosaicos de OpenStreetMap no es un CDN de uso ilimitado.
- Las estimaciones de aire se consultan desde Open-Meteo/CAMS a través del endpoint del servidor `/api/air-quality`. Sin `OPEN_METEO_API_KEY`, el backend usa el endpoint público gratuito, sujeto a límites por IP y solo para uso no comercial. Render puede alcanzar esos límites antes por compartir IP de salida. El frontend conserva un respaldo directo al proveedor cuando el proxy no está disponible.
- Para uso comercial o límites más altos, suscríbete a un plan en [Open-Meteo Pricing](https://open-meteo.com/en/pricing); la clave se emite tras completar el pago. Configura `OPEN_METEO_API_KEY` como secreto en Render. El backend usa entonces `customer-api.open-meteo.com`; nunca añadas la clave al frontend ni a variables `VITE_`. Las respuestas se guardan en caché en memoria por 5 minutos (actuales) y 1 hora (pronóstico); ante fallos temporales se puede reutilizar la última respuesta por hasta 1 hora o 6 horas, respectivamente. La caché se pierde al reiniciar el servicio.
- La Secretaría Distrital de Ambiente publica mediante su servicio ArcGIS la ubicación y metadatos de estaciones RMCAB: [servicio oficial de estaciones](https://mapas.ambientebogota.gov.co/server/rest/services/Calidad_aire/Estacion_calidad_aire/MapServer/0). Ese servicio no publica lecturas actuales de contaminantes. Por ello AIREA no presenta sus valores de modelo como mediciones oficiales de estaciones.

## Despliegue

El backend es FastAPI servido por Uvicorn; el frontend se compila por separado con Vite. Instala dependencias del backend con `py -3 -m pip install -r backend/requirements.txt` (Windows) o `python3 -m pip install -r backend/requirements.txt` (Linux), y las del frontend desde `frontend` con `npm ci`. Compila con `npm run build` desde `frontend`. Arranca el backend con `py -3 backend/run.py --production` (Windows) o `python3 backend/run.py --production` (Linux); el servidor entrega los archivos compilados desde `frontend/dist` y la API. Define `SUPABASE_DATABASE_URL` con la conexión PostgreSQL persistente de Supabase, `PORT` según el proveedor, `AIREA_PUBLIC_ORIGIN` con el origen público HTTPS exacto (por ejemplo, `https://airea.ejemplo.com`), `AIREA_JWT_SECRET` con al menos 32 bytes aleatorios y `AIREA_SECURE_COOKIES=true`. `AIREA_DB_PATH` solo aplica a SQLite local; producción exige `SUPABASE_DATABASE_URL` y no usa ese archivo como fallback. No expongas el servidor de desarrollo.

En producción, termina HTTPS en un proxy inverso administrado (por ejemplo, Caddy, Nginx o el proxy TLS de la plataforma), fuerza allí la redirección HTTP→HTTPS y reenvía `Host` y `X-Forwarded-Proto`; mantén Uvicorn inaccesible desde Internet directamente. En plataformas que enrutan al proceso por una interfaz de red, establece `HOST=0.0.0.0`; reserva `HOST=127.0.0.1` para un proxy que se ejecute en la misma máquina. Configura `FORWARDED_ALLOW_IPS` solo con las IP de los proxies de confianza. Para servir TLS directamente desde Uvicorn, configura ambos `TLS_CERT_FILE` y `TLS_KEY_FILE` con rutas a certificados válidos; nunca guardes claves privadas en el repositorio.

SQLite se usa únicamente en desarrollo y pruebas; producción requiere PostgreSQL de Supabase. El arranque ejecuta inicialización del esquema y migraciones Alembic, así que la conexión inicial debe tener permisos DDL suficientes. Antes del primer despliegue, prueba la migración y la restauración de un backup en un entorno de staging; configura backups y recuperación en Supabase y monitoriza `/api/health`, que verifica la conexión a la base de datos. El limitador de solicitudes actual guarda contadores en memoria del proceso: para escalar a varias instancias o workers, añade límites compartidos en el proxy/WAF o un backend de rate limiting distribuido; no dependas del límite local como única protección contra abuso.

### Despliegue en Render

El archivo `render.yaml` crea un servicio web de Render con plan gratuito y Docker. El [Dockerfile](./Dockerfile) instala las dependencias fijadas, valida y compila el frontend, y ejecuta FastAPI para servir la web y la API bajo el mismo dominio. Render proporciona `PORT` y la URL pública; la aplicación usa esa URL para validar el origen, sin depender de `localhost`. Si añades un dominio propio, define `AIREA_PUBLIC_ORIGIN` en Render con su origen HTTPS exacto.

La aplicación admite ambos modelos: por defecto, el frontend llama a rutas relativas `/api`; en Netlify, `frontend/public/_redirects` las reenvía al backend de Render, y en el despliegue combinado las atiende el mismo servicio. Configura `VITE_API_URL` solo si necesitas que el frontend llame directamente a un backend separado; en ese caso, configura también `FRONTEND_URL` para CORS. El backend habilita credenciales CORS solo para los orígenes configurados; nunca usa `allow_origins=["*"]`. El archivo `_redirects` también permite recargas SPA y queda incluido en `frontend/dist` al compilar. No se encontraron endpoints que guarden archivos subidos en el disco efímero del servicio. En Render se activa Swagger en `/docs` y OpenAPI en `/openapi.json` para la verificación solicitada por la guía; esos esquemas quedan públicos, pero no conceden acceso a endpoints protegidos.

Para desplegar:

1. Sube el proyecto a un repositorio Git y crea un **Blueprint** en Render conectado a ese repositorio, usando la raíz del proyecto como raíz del servicio. Este workspace actualmente no tiene metadatos Git, así que primero tendrás que publicarlo o conectarlo a un repositorio.
2. Al sincronizar el Blueprint, introduce los valores de `SUPABASE_DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `GEMINI_API_KEY` directamente en Render. Usa la clave anon/publishable de Supabase, nunca `service_role`; la URL PostgreSQL debe permitir ejecutar las migraciones. No envíes ni guardes estos valores en el repositorio.
3. Render genera `AIREA_JWT_SECRET` automáticamente. Para crear la primera cuenta administradora, agrega temporalmente `AIREA_ADMIN_SETUP_TOKEN` como variable privada en el panel de Render, despliega, crea la cuenta desde **Configurar administrador** y luego elimina esa variable y vuelve a desplegar.
4. Comprueba el despliegue con `/api/health`. El plan gratuito puede suspender el servicio cuando está inactivo, así que la primera solicitud después de una pausa puede tardar. El plan puede cambiarse en Render si necesitas disponibilidad continua.

El Blueprint no configura un dominio personalizado ni almacena secretos en el repositorio. La URL pública `onrender.com` se detecta automáticamente; con dominio propio, configura `AIREA_PUBLIC_ORIGIN` en el panel.

## Estructura del backend

- `backend/airea_api/api/routes/`: endpoints HTTP por área funcional.
- `backend/airea_api/schemas/`: validación de solicitudes.
- `backend/airea_api/services/`: reglas de autenticación, perfiles e invitaciones.
- `backend/airea_api/repositories/`: consultas y persistencia de perfiles, sesiones y datos del sitio.
- `backend/airea_api/core/`: configuración, seguridad y middleware transversal.
- `backend/airea_api/db/`: conexión e inicialización de base de datos.

Ejecuta las pruebas del backend con `py -3 -m unittest discover -s tests -v` en Windows o `python3 -m unittest discover -s tests -v` en Linux.
