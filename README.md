# PowerUp

Aplicación web fullstack para planificar, registrar y seguir entrenamientos físicos.

**Trabajo Final Integrador · Tecnicatura Universitaria en Programación · Grupo 8**

| Integrante      | Legajo |
| --------------- | ------ |
| Conrado Lanusse | 22952  |
| Vladimir Kozik  | 23024  |
| Jano Rodríguez  | 22996  |

## Enlaces

| Servicio           | URL                                  |
| ------------------ | ------------------------------------ |
| Frontend (Vercel)  | https://power-app.online             |
| API (Vercel)       | https://api.power-app.online/api     |
| Health de la API   | https://api.power-app.online/api/health |
| Tablero Kanban     | https://trello.com/b/E1dQvGQA/powerup |
| Datos de prueba    | [docs/datos-de-prueba.md](docs/datos-de-prueba.md) |
| Diagrama entidad-relación | [docs/der.md](docs/der.md) |
| Colección de Postman | [docs/PowerUp.postman_collection.json](docs/PowerUp.postman_collection.json) (+ environments local y producción) |

## Índice

- [Funcionalidades](#funcionalidades)
- [Perfiles y permisos](#perfiles-y-permisos)
- [Arquitectura](#arquitectura)
- [Modelo de datos](#modelo-de-datos)
- [Listados: búsqueda, orden, paginación y exportación](#listados-búsqueda-orden-paginación-y-exportación)
- [Ejecución local](#ejecución-local)
- [Cuentas de prueba](#cuentas-de-prueba)
- [Testing](#testing)
- [API REST](#api-rest)
- [Despliegue](#despliegue)
- [Decisiones técnicas](#decisiones-técnicas)

## Funcionalidades

Cada módulo corresponde a una sección de la propuesta técnica.

### Acceso y cuenta (3.1)

- Registro con Google reCAPTCHA y verificación del correo con un código de 6 dígitos (vence a los 15 minutos, 5 intentos).
- Inicio de sesión con reCAPTCHA y JWT (vigencia de 24 h). Una cuenta sin verificar no puede entrar hasta confirmar el código.
- Recuperación de contraseña con un link por correo (vence a los 30 minutos y sirve una sola vez).
- Rutas protegidas en el frontend y en la API.
- Consulta y edición del perfil (nombre y correo) y cambio de contraseña.
- Si la sesión vence, la aplicación vuelve al login automáticamente.

### Dashboard (3.2)

- Entrenamientos, series, repeticiones y volumen de la semana en curso.
- Actividad por día (lunes a domingo), agrupada según la zona horaria del usuario.
- Plan en curso con su porcentaje de cumplimiento y acceso directo para registrar la próxima sesión.
- Últimas sesiones registradas.

### Ejercicios y grupos musculares (3.3)

- Catálogo global precargado y recursos personales de cada usuario.
- Búsqueda en la base (sin distinguir mayúsculas ni acentos) y filtros por dificultad y grupo muscular.
- Alta, edición y baja de ejercicios personales asociados a grupos musculares.
- Gestión de grupos musculares personales, con control de nombres duplicados.

### Rutinas (3.4)

- Rutinas reutilizables con ejercicios ordenados y parámetros objetivo: repeticiones, peso, RIR y RPE.
- La rutina y sus ejercicios se guardan en una única operación transaccional.
- Rutinas generales de PowerUp disponibles para todos.

### Planes de entrenamiento (3.5)

- Programas de varias semanas, incluidas semanas de descarga.
- Sesiones programadas por día de la semana o por fecha, asociadas a una rutina.
- Cumplimiento por semana y por plan: sesiones programadas contra realizadas.
- Desde cada sesión pendiente se abre el registro con la rutina precargada.

### Registro de actividad (3.6)

- Entrenamientos libres, basados en una rutina o vinculados a una sesión del plan.
- Series con ejercicio, repeticiones, peso y, opcionalmente, RIR y RPE.
- Registro retroactivo con fecha y hora (no se permiten fechas futuras).
- Historial completo paginado y filtrable por fechas.
- Detalle de cada entrenamiento: resumen, series agrupadas por ejercicio, 1RM estimado, edición y baja.

### Progreso (3.7)

- Indicadores del período: volumen, entrenamientos, series y RPE promedio.
- Evolución del peso máximo y del 1RM estimado por ejercicio.
- Volumen por día y volumen por grupo muscular.

### Administración

- Alta, edición, baja y cambio de rol de las cuentas (exclusivo del administrador), con búsqueda por nombre o email y filtro por rol.
- El administrador mantiene el catálogo global: ejercicios, grupos musculares, rutinas y planes.

## Perfiles y permisos

| Perfil      | Puede                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| **Usuario** | Consultar los recursos generales y administrar sus recursos personales, entrenamientos y métricas.       |
| **Admin**   | Todo lo anterior, además de crear y modificar recursos globales y asignar roles a otras cuentas.          |

```txt
userId = null      recurso global (catálogo PowerUp)
userId = <id>      recurso personal de ese usuario
```

Reglas:

- **Lectura:** cada usuario ve los recursos globales y los propios. Un recurso personal ajeno responde `404`, para no revelar que existe.
- **Escritura:** el propietario modifica lo suyo. Los recursos globales solo los modifica un admin (en otro caso responde `403`).
- **Coherencia:** un recurso global solo puede referenciar recursos globales. Por ejemplo, una rutina global no puede incluir un ejercicio personal.
- **Privacidad:** los entrenamientos y las métricas son siempre del usuario. El admin solo ve, de cada cuenta, la cantidad de entrenamientos.
- El rol se consulta en la base en cada request: un cambio de rol tiene efecto inmediato.
- Toda cuenta nueva se registra como `usuario`; el rol nunca se toma del body.

La política está centralizada en [`backend/src/utils/permissions.ts`](backend/src/utils/permissions.ts) y tiene tests unitarios.

## Arquitectura

Arquitectura cliente-servidor con una API REST.

```txt
Frontend (React + Vite)                        Backend (Node.js + Express + TypeScript)
page → hook → service → fetch  ── HTTP/JSON ──▶ route → middlewares/validators → controller
                                                   → service → repository → Sequelize → PostgreSQL
```

| Capa del backend | Responsabilidad                                                                 |
| ---------------- | ------------------------------------------------------------------------------- |
| `routes`         | Método, URL, autenticación, rol requerido y validadores                         |
| `middlewares`    | JWT, roles, rate limit, validación y manejo centralizado de errores             |
| `validators`     | Reglas de `express-validator` para body, params y query                         |
| `controllers`    | Traducen `req`/`res` y delegan en los servicios                                 |
| `services`       | Reglas de negocio, permisos, transacciones y cálculos                           |
| `repositories`   | Consultas con Sequelize                                                         |
| `models`         | Tablas y asociaciones                                                           |
| `utils`          | Funciones puras: permisos, métricas, fechas                                     |

### Tecnologías

| Tecnología                         | Uso                                                 |
| ---------------------------------- | --------------------------------------------------- |
| React 19, React Router, Vite       | Interfaz y navegación                               |
| CSS                                | Estilos                                             |
| Chart.js                           | Gráficos de progreso                                |
| Node.js, Express, TypeScript       | API REST                                            |
| Sequelize, PostgreSQL              | Persistencia                                        |
| JWT, bcryptjs                      | Autenticación y contraseñas                         |
| express-validator, helmet, express-rate-limit | Validación y seguridad                   |
| Vitest, Supertest, Testing Library, MSW, Playwright | Testing                            |
| Docker, Docker Compose             | Entorno local                                       |
| GitHub Actions                     | Integración continua                                |
| Vercel, Neon, Resend, reCAPTCHA    | Despliegue, base gestionada, correo y captcha       |

### Estructura del repositorio

```txt
.
├── .github/workflows/         integración continua y "Reiniciar demo"
├── backend/
│   ├── migrations/            esquema de la base (sequelize-cli)
│   ├── api/                   entrada de la API en Vercel
│   ├── seeders/               catálogo global, plan, cuentas y datos de demostración
│   ├── scripts/               utilidades (base de tests, reset, migraciones en Vercel)
│   ├── src/                   código de la API
│   └── tests/                 unit/ e integration/ (Vitest)
├── frontend/
│   ├── src/                   código de la interfaz y tests (Vitest)
│   └── e2e/                   tests end-to-end (Playwright)
├── docs/                      datos de prueba, DER y colección de Postman
└── docker-compose.yml
```

## Modelo de datos

```mermaid
erDiagram
    USER ||--o{ EXERCISE : "crea (personal)"
    USER ||--o{ MUSCLE_GROUP : "crea (personal)"
    USER ||--o{ WORKOUT_TEMPLATE : "crea (personal)"
    USER ||--o{ TRAINING_PROGRAM : "crea (personal)"
    USER ||--o{ WORKOUT : registra
    EXERCISE }o--o{ MUSCLE_GROUP : "exercise_muscle_groups"
    WORKOUT_TEMPLATE ||--o{ WORKOUT_TEMPLATE_EXERCISE : contiene
    EXERCISE ||--o{ WORKOUT_TEMPLATE_EXERCISE : "se planifica en"
    TRAINING_PROGRAM ||--o{ PROGRAM_WEEK : "se divide en"
    PROGRAM_WEEK ||--o{ SCHEDULED_WORKOUT : programa
    WORKOUT_TEMPLATE ||--o{ SCHEDULED_WORKOUT : "se usa en"
    SCHEDULED_WORKOUT |o--o{ WORKOUT : "se cumple con"
    WORKOUT_TEMPLATE |o--o{ WORKOUT : "se basa en"
    WORKOUT ||--o{ WORKOUT_SET : contiene
    EXERCISE ||--o{ WORKOUT_SET : "se registra en"

    USER { int id string nombre string email string password string rol }
    EXERCISE { int id string nombre string dificultad int userId "null = global" }
    WORKOUT_TEMPLATE_EXERCISE { int orden int repeticiones float peso int rirObjetivo float rpeObjetivo }
    WORKOUT { int id datetime timestamp string nombre int scheduledWorkoutId "opcional" }
    WORKOUT_SET { int repeticiones float peso int rir float rpe }
```

| Entidad                   | Responsabilidad                                     |
| ------------------------- | --------------------------------------------------- |
| `User`                    | Cuenta, rol y propietario de los recursos personales |
| `Exercise`                | Ejercicio global o personal                          |
| `MuscleGroup`             | Grupo muscular global o personal                     |
| `WorkoutTemplate`         | Rutina reutilizable                                  |
| `WorkoutTemplateExercise` | Ejercicio planificado con sus objetivos              |
| `TrainingProgram`         | Plan de varias semanas                               |
| `ProgramWeek`             | Semana del plan (normal o de descarga)               |
| `ScheduledWorkout`        | Sesión programada que usa una rutina                 |
| `Workout`                 | Entrenamiento realizado                              |
| `WorkoutSet`              | Serie realizada                                      |

**Integridad del historial:** borrar un ejercicio con series registradas, o una rutina programada en un plan, responde `409` con una explicación. La base también lo impide (claves foráneas `NO ACTION`). Borrar un plan o una rutina conserva los entrenamientos realizados: el vínculo pasa a `null`.

## Listados: búsqueda, orden, paginación y exportación

Todos los listados (Planes, Ejercicios, Grupos musculares, Rutinas, Historial y Usuarios) tienen búsqueda, orden y paginación resueltos en la base de datos, y su formulario de alta, edición y baja. El texto, los filtros, el orden y la página viajan como parámetros (`?q=`, los filtros de cada tabla, `sort`, `order`, `page` y `limit`): la vista nunca filtra, ordena ni corta el listado completo en el navegador. El buscador espera 300 ms sin cambios antes de consultar (hook `useDebounce`), así escribir rápido dispara una sola consulta. La búsqueda no distingue mayúsculas ni acentos (extensión `unaccent` de PostgreSQL). Las páginas son de 10 registros (8 en el gestor de grupos musculares).

Cada tabla exporta a **PDF** (jsPDF, cargado recién al exportar) y **CSV** (UTF-8 con BOM y separador `;`, para Excel en español): "Resultados" con los filtros activos o "Todo" sin filtros. Los datos se piden siempre al backend; en Historial se recorren todas las páginas.

| Tabla | Quién | Filtros | Orden (`sort`) | Columnas exportadas |
| --- | --- | --- | --- | --- |
| Planes | todos | `q` (nombre), `estado` | nombre, estado, fechaInicio, createdAt | nombre, tipo, estado, inicio, fin, objetivo |
| Ejercicios | todos | `q` (nombre o descripción), `dificultad`, `muscleGroupId` | nombre, dificultad, createdAt | nombre, grupos, dificultad, tipo, descripción |
| Grupos musculares | todos | `q` (nombre) | nombre, createdAt | — |
| Rutinas | todos | `q` (nombre) | nombre, tiempoEstimado, createdAt | nombre, tipo, ejercicios, grupo, dificultad, duración, descripción |
| Historial | todos | `q` (nombre), `from`, `to` | timestamp, nombre | fecha, entrenamiento, rutina, grupo, series, volumen |
| Usuarios | admin | `q` (nombre o email), `rol` | nombre, email, rol, createdAt, workoutCount | nombre, email, rol, verificada, entrenamientos, alta |

Con `page` o `limit` la respuesta incluye `pagination: { page, limit, total, totalPages }`. Sin ninguno de los dos se devuelve el listado completo: lo usan los selectores de los formularios y la exportación.

## Ejecución local

### Requisitos

- Docker y Docker Compose.
- Node.js 20.19 o superior (recomendado 22).

### Opción rápida: todo con Docker

```bash
docker compose up -d --build      # base, API (con migraciones y seeders) y pgAdmin
cd frontend && cp sample.env .env && npm ci && npm run dev
```

Al arrancar, el contenedor de la API corre `npm run db:setup` (migraciones y seeders pendientes): la base queda lista para probar. Reiniciarlo no duplica datos. Los correos se imprimen en el log: `docker compose logs -f backend`.

### Opción por partes

1. Base de datos:

   ```bash
   docker compose up -d database
   ```

2. Backend:

   ```bash
   cd backend
   cp sample.env .env
   npm ci
   npm run db:setup     # migraciones + seeders
   npm run dev          # http://localhost:3001/api
   ```

3. Frontend:

   ```bash
   cd frontend
   cp sample.env .env
   npm ci
   npm run dev          # http://localhost:5173
   ```

| Servicio | Dirección                        |
| -------- | -------------------------------- |
| Frontend | http://localhost:5173            |
| API      | http://localhost:3001/api        |
| Health   | http://localhost:3001/api/health |
| pgAdmin  | http://localhost:5050 (`admin@admin.com` / `admin`) |

### Variables de entorno

Backend (`backend/.env`):

| Variable                                                  | Descripción                                                                        |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Conexión local                                                                     |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DB_SSL`         | Conexión por URL (Neon: *pooled* para la app, directa para migrar)                 |
| `JWT_SECRET`                                              | Clave de los tokens. **Obligatoria en producción**: sin ella el servidor no inicia |
| `CORS_ORIGIN`                                             | URL del frontend; admite varias, separadas por coma, y `*` como comodín             |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`                           | Cuenta administradora del seeder (ver abajo)                                       |
| `EMAIL_TRANSPORT`, `RESEND_API_KEY`, `EMAIL_FROM`         | Correo: `console` en local, `resend` en producción                                 |
| `FRONTEND_URL`                                            | URL del frontend para el link de recuperación de contraseña                        |
| `RECAPTCHA_SECRET_KEY`                                    | Clave secreta de reCAPTCHA. Sin ella, fuera de producción, no se exige el captcha  |

Frontend (`frontend/.env`):

| Variable                  | Descripción                                                  |
| ------------------------- | ------------------------------------------------------------ |
| `VITE_API_URL`            | URL de la API (por defecto `http://localhost:3001/api`)      |
| `VITE_RECAPTCHA_SITE_KEY` | Clave pública de reCAPTCHA v2. Sin ella el widget no se muestra |

Los valores de ejemplo están en `backend/sample.env` y `frontend/sample.env`.

No se deben subir archivos `.env`, contraseñas reales, `DATABASE_URL` ni `JWT_SECRET`.

### Reiniciar la base local

```bash
cd backend && npm run db:reset    # borra la base y la vuelve a crear con datos
```

## Cuentas de prueba

| Cuenta | Email               | Contraseña   | Contenido                                                       |
| ------ | ------------------- | ------------ | --------------------------------------------------------------- |
| Demo   | `demo@powerup.com`  | `Demo1234!`  | Tres planes (uno activo, uno finalizado y uno pausado) y unos 35 entrenamientos en 10 semanas |
| Admin  | `admin@powerup.com` | `Admin1234!` | Administración del catálogo global y de las cuentas            |
| Otras  | `*@example.com`     | `Powerup1234!` | 10 cuentas para probar Usuarios (2 sin verificar, 1 admin más) |

El detalle de lo que cargan los seeders y qué probar con cada cuenta está en [docs/datos-de-prueba.md](docs/datos-de-prueba.md).

- Las fechas de la actividad se calculan a partir de la semana actual cada vez que corren los seeders. La última sesión del plan en curso nunca se carga como hecha: la demo siempre tiene una próxima sesión para registrar.
- En **producción**, la cuenta admin solo se crea si se define `ADMIN_PASSWORD` (y opcionalmente `ADMIN_EMAIL`), para no publicar una contraseña conocida. Si la cuenta ya existe, el seeder solo le asegura el rol.
- Los seeders quedan registrados en la tabla `SequelizeData`: volver a desplegar o reiniciar el contenedor no los repite.

## Testing

| Nivel                  | Herramientas                         | Ubicación                         | Qué cubre                                                                                                                                                          |
| ---------------------- | ------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unitario (backend)     | Vitest, Supertest                    | `backend/tests/unit`              | Fórmulas de métricas, permisos, configuración, traducción de errores, rutas sin base de datos                                                                      |
| Integración (backend)  | Vitest, Supertest, PostgreSQL        | `backend/tests/integration`       | Cada endpoint contra una base real: autenticación, verificación y recuperación por correo, roles, usuarios, búsquedas, catálogo, rutinas, planes, entrenamientos, métricas y datos de demostración |
| Unitario (frontend)    | Vitest                               | `frontend/src/**/*.test.js`       | Fechas locales, líneas de ejercicios, permisos, resúmenes, cliente HTTP                                                                                            |
| Integración (frontend) | Vitest, Testing Library, jsdom, MSW  | `frontend/src/test/integracion`   | Cada pantalla completa con respuestas simuladas: acceso, búsqueda con debounce, exportación y CRUD de usuarios                                                       |
| End-to-end             | Playwright                           | `frontend/e2e`                    | Flujos reales en el navegador contra la API y la base de tests: alta con código, recuperación, búsquedas y descargas                                                 |

```bash
docker compose up -d database   # requerido por los tests de integración y e2e

cd backend
npm test                 # unitarios + integración
npm run test:unit        # solo unitarios (no requieren base)
npm run coverage         # con cobertura (~95 % de líneas)
npm run typecheck

cd ../frontend
npm test
npm run coverage
npm run lint
npm run test:e2e         # levanta API (puerto 4000) y frontend (5174) automáticamente
```

- Los tests de integración usan `app_database_test`. Se crea si no existe, se revierten y reaplican todas las migraciones (así también se prueban los `down`) y cada test parte de una base vacía. Un resguardo impide vaciar una base cuyo nombre no termine en `_test`.
- Los e2e recrean y siembran esa misma base: no conviene correrlos a la vez que la integración del backend. En modo test los correos quedan en memoria y `GET /api/test/last-email?to=` devuelve el último (esa ruta no existe fuera de los tests).
- GitHub Actions ejecuta todo en cada push y pull request ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## API REST

Base: `http://localhost:3001/api`. Las rutas privadas requieren `Authorization: Bearer <token>`.

| Recurso            | Endpoints                                                                                                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| Health             | `GET /health`                                                                                               |
| Auth               | `POST /auth/register`, `POST /auth/login`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET`/`PUT /auth/perfil`, `PUT /auth/password` |
| Usuarios (admin)   | `GET /users[?q=&rol=]`, `POST /users`, `GET`/`PUT`/`DELETE /users/:id`, `PATCH /users/:id/rol`              |
| Ejercicios         | `GET /exercises[?q=&dificultad=&muscleGroupId=]`, `POST /exercises`, `GET`/`PUT`/`DELETE /exercises/:id`    |
| Grupos musculares  | `GET`, `POST /muscle-groups`; `GET`, `PUT`, `DELETE /muscle-groups/:id`                                     |
| Rutinas            | `GET /workout-templates[?q=]`, `POST`; `GET`, `PUT`, `DELETE /workout-templates/:id`                        |
| Ejercicios de rutina | `GET /workout-template-exercises?workoutTemplateId=`, `POST`; `GET`, `PUT`, `DELETE /:id`                 |
| Planes             | `GET /training-programs[?q=&estado=]`, `POST`; `GET`, `PUT`, `DELETE /training-programs/:id`                |
| Semanas            | `GET /program-weeks?trainingProgramId=`, `POST`; `GET`, `PUT`, `DELETE /program-weeks/:id`                  |
| Sesiones           | `GET /scheduled-workouts?programWeekId=`, `POST`; `GET`, `PUT`, `DELETE /scheduled-workouts/:id`            |
| Entrenamientos     | `GET /workouts?q=&page=&limit=&from=&to=`, `POST /workouts`; `GET`, `PUT`, `DELETE /workouts/:id`           |
| Métricas           | `GET /metrics/summary`, `/activity-heatmap`, `/exercise-progress?exerciseId=`, `/muscle-group-volume`, `/program-adherence[?trainingProgramId=]` |

- Los listados aceptan `sort`, `order` (`asc` | `desc`), `page` y `limit` (1 a 100). Ver [Listados](#listados-búsqueda-orden-paginación-y-exportación).
- Las métricas aceptan `from` y `to` (ISO 8601). `activity-heatmap` acepta además `tz` (zona horaria IANA, por ejemplo `America/Argentina/Buenos_Aires`).
- Un admin crea recursos globales enviando `"global": true` en el `POST` de ejercicios, grupos, rutinas y planes.
- `register`, `login` y `forgot-password` reciben `recaptchaToken` (el token del widget). Con `RECAPTCHA_SECRET_KEY` configurada, sin un token válido responden `400` con `code: "RECAPTCHA_INVALID"`.
- `register` no devuelve token: la sesión empieza con `verify-email`. El login de una cuenta sin verificar responde `403` con `code: "EMAIL_NOT_VERIFIED"`.
- `resend-verification` y `forgot-password` responden siempre lo mismo, exista o no la cuenta.

### Ejemplos

Rutina con sus ejercicios (una sola transacción; en `PUT`, `ejercicios` reemplaza la lista):

```json
POST /workout-templates
{
  "nombre": "Piernas",
  "tiempoEstimado": 60,
  "ejercicios": [
    { "exerciseId": 3, "repeticiones": 5, "peso": 100, "rirObjetivo": 2, "rpeObjetivo": 8 },
    { "exerciseId": 7, "repeticiones": 12 }
  ]
}
```

Entrenamiento vinculado a una sesión del plan (la rutina se toma de la sesión):

```json
POST /workouts
{
  "nombre": "Piernas realizado",
  "timestamp": "2026-11-10T21:30:00.000Z",
  "scheduledWorkoutId": 3,
  "series": [{ "exerciseId": 3, "repeticiones": 10, "peso": 60, "rir": 2, "rpe": 8 }]
}
```

Historial paginado:

```json
GET /workouts?page=2&limit=10
{ "workouts": [ ... ], "pagination": { "page": 2, "limit": 10, "total": 25, "totalPages": 3 } }
```

### Códigos de respuesta

| Código | Cuándo                                                                                      |
| ------ | ------------------------------------------------------------------------------------------- |
| 400    | Datos inválidos (con `details` por campo), JSON mal formado, fecha futura                    |
| 401    | Sin token, token inválido o vencido, o cuenta inexistente                                    |
| 403    | Sin permiso: recurso global sin rol admin, ruta de administración, o cuenta sin verificar (`EMAIL_NOT_VERIFIED`) |
| 404    | Recurso inexistente o personal de otro usuario                                               |
| 409    | Conflicto: email registrado, nombre o número de semana duplicado, recurso con historial      |
| 429    | Demasiados intentos en las rutas de acceso (login, registro, verificación, recuperación)       |

## Despliegue

Todo corre en Vercel desde `main`: dos proyectos sobre el mismo repositorio y la base en Neon.

### Base en Neon y API en Vercel

1. Crear un proyecto de Vercel con `Root Directory: backend`. `backend/vercel.json` define el build (`npm run vercel-build`) y redirige todas las rutas a `api/index.ts`, que exporta la app de Express sin `app.listen`.
2. En Storage, agregar **Neon** y conectarlo al proyecto: carga `DATABASE_URL` (*pooled*) y `DATABASE_URL_UNPOOLED` (directa).
3. Configurar las variables:

   ```env
   NODE_ENV=production
   JWT_SECRET=<clave larga y aleatoria>
   CORS_ORIGIN=https://<frontend>.vercel.app,https://<frontend>-*.vercel.app
   FRONTEND_URL=https://<frontend>.vercel.app
   ADMIN_EMAIL=<email del administrador>
   ADMIN_PASSWORD=<contraseña segura>
   RESEND_API_KEY=<clave de Resend>
   EMAIL_FROM=PowerUp <no-reply@<dominio verificado en Resend>>
   RECAPTCHA_SECRET_KEY=<clave secreta de reCAPTCHA>
   ```

En el deploy de producción, `scripts/vercel-migrate.js` aplica las migraciones y los seeders pendientes con la conexión directa. Los previews no tocan la base.

> Resend solo envía a cualquier destinatario desde un **dominio verificado**. Con `onboarding@resend.dev` solo llegan correos al email del dueño de la cuenta.

### Frontend en Vercel

`Root Directory: frontend`, `Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`.

```env
VITE_API_URL=https://<api>.vercel.app/api
VITE_RECAPTCHA_SITE_KEY=<clave pública de reCAPTCHA v2>
```

`frontend/vercel.json` redirige todas las rutas a `index.html`, así que recargar `/planes` no devuelve 404.

### Refrescar la demo

El workflow manual **Reiniciar demo** ([`.github/workflows/reset-demo.yml`](.github/workflows/reset-demo.yml)) vuelve a correr los seeders de actividad sobre Neon con fechas actuales. Requiere el secret `DATABASE_URL_UNPOOLED` en GitHub.

## Decisiones técnicas

- **Fórmulas.** Volumen = `repeticiones × peso`. 1RM estimado con Epley: `peso × (1 + repeticiones / 30)`; con una repetición, el 1RM es el peso levantado. El volumen por grupo muscular suma la serie completa a cada grupo que trabaja el ejercicio. Son indicadores de tendencia, no una evaluación profesional.
- **RPE y RIR.** Opcionales. RPE es el esfuerzo percibido (1 a 10); RIR, las repeticiones que quedaban en reserva (aproximadamente, RPE 10 = RIR 0 y RPE 8 = RIR 2).
- **Zona horaria.** Las fechas se guardan en UTC. El frontend pide la actividad diaria con su zona horaria, y así una sesión a las 22:00 en Argentina queda en el día correcto.
- **Transacciones.** Un entrenamiento con sus series, o una rutina con sus ejercicios, se guardan juntos o no se guardan.
- **Seguridad.** Contraseñas con bcrypt, `helmet`, reCAPTCHA y rate limit en las rutas de acceso, `JWT_SECRET` obligatorio en producción, validación de entradas en todas las rutas y errores sin detalles internos.
- **Códigos y links por correo.** Se guardan solo como hash SHA-256 en `user_tokens`, con vencimiento y uso único; pedir uno nuevo invalida el anterior. Las respuestas de reenvío y recuperación no revelan si un email está registrado.
