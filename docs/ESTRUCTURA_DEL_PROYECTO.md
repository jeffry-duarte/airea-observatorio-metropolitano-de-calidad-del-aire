# Estructura del proyecto AIREA

## Objetivo

Mantener una separación clara entre la capa cliente, la capa servidor y los artefactos generados para que la app siga funcionando sin depender de archivos mezclados en la raíz.

## Estructura activa

```text
AIREA/
├── backend/
│   ├── airea_api/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── repositories/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── README.md
│   │   └── .env.example
│   ├── .env.example
│   ├── requirements.txt
│   ├── run.py
│   └── run-python.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── data/
│   │   ├── types/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── public/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
├── data/
├── tests/
├── docs/
├── archive/
├── README.md
├── SECURITY_SETUP.md
└── .gitignore
```

## Convenciones

- El frontend no debe contener lógica del backend ni base de datos.
- El backend no debe depender de archivos del frontend para funcionar.
- Los archivos temporales, `node_modules`, `.venv`, `dist` y la base SQLite se mantienen fuera del código fuente principal.
- Todo contenido antiguo o prototipo va en `archive/`.

## Regla de mantenimiento

Cuando agregues archivos, asegúrate de que entren en la carpeta correcta:

- UI, componentes y estilos → `frontend/src/`
- Endpoints, servicios, modelos, repositorios y autenticación → `backend/airea_api/`
- Configuración local y secretos → `.env` dentro de cada carpeta, nunca formados en Git
- Documentación → `docs/`
- Versiones viejas → `archive/`

Esto mantiene el proyecto ordenado y evita conflictos de rutas, dependencias y despliegue.
