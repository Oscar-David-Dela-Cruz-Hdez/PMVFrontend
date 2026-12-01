# Frontend de ReparaYa — PMV E1 (Angular)

Aplicación Angular del PMV de ReparaYa: panel del reparador con login de demostración, seguimiento público por token y pantallas del experimento E1 (registro por reparación, resumen agregado e incidencias). **No afirma que E1 se haya ejecutado o validado**; solo implementa la infraestructura de medición.

## Tecnologías y requisitos

- Angular 22 (standalone, zoneless, SSR), Tailwind 4, TypeScript 6.
- Node.js 20.12+ / npm.
- Backend en producción (Render); la URL está en `src/environments/environment.ts` (`apiUrl`: `https://pmvbackend.onrender.com/api`, `frontendUrl`: `https://pmv-frontend.vercel.app`). No se usa localhost.

## Instalación y arranque

```bash
npm install
npm start        # ng serve → http://localhost:4200
npm run build    # build de producción en dist/PMV
```

## Cuentas de demostración (ficticias, solo local)

| Cuenta | Contraseña | Rol |
| --- | --- | --- |
| `E1-T01`, `E1-T02`, `E1-T03` (código de taller) | `demo1234` | reparador |
| `investigador` (usuario) | `demo1234` | administrador / equipo investigador |

En la pantalla de login hay botones para autocompletar estas cuentas demo.

## Rutas

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/login` | público | Inicio de sesión demo (token firmado del backend, guardado en `localStorage`). |
| `/` | sesión de taller | Panel del reparador: lista/filtros/búsqueda de reparaciones del taller autenticado, alta (modal), detalle (modal con pestañas: Historial, Actualizar, Falla adicional, **Registro E1**). |
| `/seguimiento/:token` | público | Vista de solo lectura para el cliente: folio, equipo, falla, diagnóstico, estado en español, fecha estimada, historial sin notas internas, cambios de presupuesto y última actualización. **Sin alias, token, IDs internos, notas internas ni datos del reparador.** Estados: cargando, enlace inválido/inexistente (404) y error de red. |
| `/resumen-e1` | solo `investigador` | Tabla por taller y agregada con las métricas E1 y etiqueta `pendiente` / `no interpretable` / `apoyo exploratorio` / `no cumple` / `detención`. |
| `/incidencias` | sesión | Lista de incidencias (taller propio; el admin ve todos) y formulario de registro. |

## Flujo de demostración

1. Backend arriba (`cd Backend && npm run dev`) y frontend (`npm start`).
2. Entra con `E1-T01` / `demo1234`.
3. Crea una reparación, cambia su estado, registra una falla adicional.
4. En el detalle, pestaña **Registro E1**: jornada, elegibilidad, eventos, captura (o registro manual de caso no capturado), nivel de ayuda y observaciones anonimizadas. Si ya existe registro, el formulario carga y actualiza (PATCH).
5. Copia el enlace público del detalle (`/seguimiento/<token>`) y ábrelo sin sesión.
6. Entra como `investigador` / `demo1234` para ver **Resumen E1** e **Incidencias**.

## Seguridad y privacidad

- El token de sesión viaja en `Authorization: Bearer …` (interceptor HTTP); ante un 401 se redirige a `/login`.
- El backend deriva taller y reparador de la sesión; el frontend nunca envía `workshopId`.
- Campos sensibles (IMEI, teléfonos, contraseñas, contactos…) se rechazan en backend con 400 y no se muestran en la vista pública.
- `.env` está en `.gitignore` (junto con `node_modules`, `dist`, logs); nunca se imprime ni se envía al cliente.

## Operación, exportación, respaldos, pausa y cierre

- Operación manual desde el panel; sin procesos automáticos.
- Exportación anonimizada de E1: formato en `../../ejemplos/ejemplo_exportacion_E1.csv`; datos demo en `../../ejemplos/datos_demo.json`.
- Respaldos con `mongodump` sobre una base de desarrollo identificada (nunca producción).
- Pausa: dejar de usar el panel. Cierre: dejar de recolectar, exportar y archivar; el PMV no elimina datos.

## Limitaciones del mecanismo de autenticación (PMV)

Token stateless firmado con HMAC-SHA256 (expira en 8 h), sin revocación server-side, secreto por defecto solo para local (`PMV_SESSION_SECRET` en el backend lo endurece), contraseñas demo hasheadas sin salt. **No es un sistema de producción.**

## Verificación

- `npm run build` → build de producción sin errores (salida estática en `dist/PMV/browser`).
- `npm start` → `http://localhost:4200` (el backend debe estar arriba para ver datos).

## Despliegue en Vercel (frontend estático)

La app compila a estático (CSR): `npm run build` genera `dist/PMV/browser/index.html`.

En Vercel → **New Project** importando el repo del frontend:

| Campo | Valor |
| --- | --- |
| Root Directory | `./` (raíz del repo; **no** `src`) |
| Application Preset | Angular (se detecta solo) |
| Build Command | dejar `npm run build` |
| Output Directory | `dist/PMV/browser` |
| Install Command | dejar por defecto |

- `vercel.json` incluye el rewrite SPA (`/(.*)` → `/index.html`) para que `/seguimiento/:token` funcione.
- **URL del backend en producción:** edita `src/environments/environment.prod.ts` (se usa vía `fileReplacements` en el build de producción) con la URL pública del backend y haz commit + push. Nunca pongas credenciales ahí.
- No definas secretos en "Environment Variables" de Vercel para este frontend; la API del backend es pública por diseño (rutas públicas + sesión demo firmada).

## Despliegue del backend (pendiente de publicación)

`server.js` usa `app.listen()` (servidor persistente), así que **Vercel no es el destino ideal**: publícalo en Render/Railway con las variables `MONGO_URI`, `MONGODB_DB_NAME`, `PORT`, `ALLOWED_ORIGINS=https://<tu-app>.vercel.app` y `PMV_SESSION_SECRET=<aleatorio>`. En Vercel para el backend haría falta envolver Express en un handler `api/` (pendiente).

## Publicación en GitHub

Repos separados (ej. `PMVFrontend`, `PMVBackend`): `git init` en cada carpeta, `git add -A`, verifica que `.env` no aparezca (`git status --short | grep -i .env` → vacío), `git commit`, `git remote add origin <url>`, `git push -u origin main`.
