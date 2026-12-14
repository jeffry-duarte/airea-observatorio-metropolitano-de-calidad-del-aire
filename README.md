# AIREA

Aplicación web de monitoreo y alertas de calidad del aire.

## Organización del proyecto

La estructura principal queda separada por responsabilidades para no mezclar frontend y backend:

```text
AIREA/
├── backend/                  # API y lógica del servidor
│   ├── airea_api/            # módulo principal del backend
│   ├── .env.example          # variables de entorno del backend
│   ├── run.py                # arranque del servidor FastAPI
│   └── requirements.txt      # dependencias Python
├── frontend/                 # aplicación React + Vite
│   ├── src/                  # código fuente del frontend
│   ├── index.html           # entrada HTML
│   ├── package.json         # dependencias y scripts del frontend
│   └── .env.example         # variables de entorno del frontend
├── data/                    # base SQLite local y archivos de runtime
├── docs/                    # documentación del proyecto y arquitectura
├── archive/                 # contenido histórico o legado fuera del flujo activo
├── tests/                   # pruebas y validación del proyecto
├── SECURITY_SETUP.md         # guía de seguridad y despliegue
├── .gitignore               # archivos ignorados por Git
└── metadata.json            # metadata del proyecto
```

## Reglas de trabajo

- `frontend/` contiene únicamente la interfaz web y assets del cliente.
- `backend/` contiene la API, lógica del negocio, autenticación, DB y servicios.
- `data/` queda para la base de datos local y archivos generados por la app.
- `archive/` guarda copias antiguas o experimentales, fuera del flujo principal.
- Los archivos de entorno (`.env`) nunca se suben al repositorio.

## Inicio rápido

Backend:

```powershell
py -3 -m pip install -r backend/requirements.txt
py -3 backend/run.py
```

For Supabase authentication, configure `SUPABASE_URL` and `SUPABASE_ANON_KEY`
in `backend/.env` using the project URL and public anon/publishable key from
Supabase. Do not use the `service_role` key. The backend also needs
`SUPABASE_DATABASE_URL` for the application profile and session tables.
For password recovery, enable email delivery in Supabase Auth and add the
Netlify and Render origins to Supabase Auth's allowed Redirect URLs. The
Render backend accepts both exact origins through `AIREA_PUBLIC_ORIGINS`.
Configure Supabase Auth email delivery/SMTP as well; recovery links return to
the same origin that requested them. The backend calls Supabase Auth directly;
automated tests mock that provider and do not verify real email delivery.

Frontend:

```powershell
cd frontend
npm ci
npm run dev
```

En desarrollo, ejecuta `npm run dev` desde `frontend` y abre `http://127.0.0.1:3000`. El navegador usa ese mismo origen para la web y la API (`/api/...`); Vite reenvía las solicitudes de API al backend interno, que escucha en el puerto `8000`. No abras el puerto interno de la API desde el navegador ni asignes el mismo puerto a ambos procesos.

## Rutas del sitio

- `/` muestra la portada.
- `/inicio` abre el inicio del observatorio.
- Las secciones del observatorio tienen rutas propias, como `/red-de-estaciones` y `/pronostico-y-salud`.

## Mantenimiento recomendado

- Mantener cada pieza en su carpeta correspondiente.
- Evitar mezclar archivos de frontend y backend en la raíz del proyecto.
- Guardar salida generada (`node_modules`, `.venv`, `dist`, base de datos local) fuera del flujo de código fuente.
- Usar `archive/` para prototipos o versiones antiguas que no formen parte de la app activa.

La aplicación continúa funcionando con esta separación de carpetas, siempre que `frontend/` y `backend/` se usen de forma independiente y se respeten sus rutas y variables de entorno.

## Licencia
Este proyecto se distribuye bajo la Licencia Apache 2.0. Consulta el archivo [LICENSE](./LICENSE) para más detalles.
