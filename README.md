# PowerUp · Entrega 1: prototipo del frontend

Aplicación web para planificar, registrar y seguir entrenamientos físicos.

**Trabajo Final Integrador · Tecnicatura Universitaria en Programación · Grupo 8**

| Integrante      | Legajo |
| --------------- | ------ |
| Conrado Lanusse | 22952  |
| Vladimir Kozik  | 23024  |
| Jano Rodríguez  | 22996  |

> **Alcance de esta entrega.** Es el frontend completo de PowerUp (React + Vite) funcionando
> **sin backend**. Toda la API REST está simulada en el navegador con
> [MSW (Mock Service Worker)](https://mswjs.io): cada pantalla hace requests HTTP reales a `/api/...`
> y un Service Worker las responde con el mismo contrato que tendrá la API definitiva (rutas,
> cuerpos, códigos de estado, mensajes de error, JWT y permisos). El backend con Node.js, Express,
> TypeScript y PostgreSQL corresponde a la siguiente entrega.

## Entrega final (en curso)

La entrega final suma el backend (Node.js, Express, TypeScript, Sequelize y PostgreSQL) en la
carpeta [`backend/`](backend/) y conecta el frontend con la API real. Se construye tarjeta por
tarjeta en el [tablero](https://trello.com/b/E1dQvGQA/powerup), con la etiqueta "Entrega final".

El prototipo de la entrega 1 queda preservado, sin cambios, en la rama protegida
[`entrega-1/prototipo`](https://github.com/CLanusse/tup-int-power-up/tree/entrega-1/prototipo)
y en el tag [`v1.0.0-entrega-1`](https://github.com/CLanusse/tup-int-power-up/releases/tag/v1.0.0-entrega-1).

Para levantar el backend en local:

```bash
docker compose up        # PostgreSQL, API en http://localhost:3001 y pgAdmin en http://localhost:5050
```

O sin Docker para la API: `cd backend`, `cp sample.env .env`, `npm install`, `npm run migrate` y `npm run dev`.

- Datos de prueba: [docs/datos-de-prueba.md](docs/datos-de-prueba.md)

## Enlaces

| Recurso                 | URL                                          |
| ----------------------- | -------------------------------------------- |
| Prototipo (Vercel)      | https://tup-int-power-up.vercel.app          |
| Tablero Kanban (Trello) | https://trello.com/b/E1dQvGQA/powerup        |
| Repositorio (GitHub)    | https://github.com/CLanusse/tup-int-power-up |

## Índice

- [Entrega final (en curso)](#entrega-final-en-curso)
- [Cómo probar el prototipo](#cómo-probar-el-prototipo)
- [Funcionalidades](#funcionalidades)
- [Perfiles y permisos](#perfiles-y-permisos)
- [Cómo funciona la API simulada](#cómo-funciona-la-api-simulada)
- [Ejecución local](#ejecución-local)
- [Testing](#testing)
- [API REST simulada](#api-rest-simulada)
- [Despliegue](#despliegue)
- [Próxima entrega: backend real](#próxima-entrega-backend-real)
- [Decisiones técnicas](#decisiones-técnicas)
- [Organización del trabajo](#organización-del-trabajo)

## Cómo probar el prototipo

1. Abrir el prototipo (enlace de Vercel o `npm run dev`).
2. Entrar con una cuenta de prueba, o registrar una cuenta nueva:

   | Cuenta | Email               | Contraseña   | Contenido                                                        |
   | ------ | ------------------- | ------------ | ---------------------------------------------------------------- |
   | Demo   | `demo@powerup.com`  | `Demo1234!`  | Plan de 4 semanas en curso, con progresión de cargas y RPE/RIR   |
   | Admin  | `admin@powerup.com` | `Admin1234!` | Administración del catálogo global y de los roles de las cuentas |

3. Los datos se guardan en el navegador (`localStorage`): sobreviven a recargas y al cierre de
   sesión. El botón **Restablecer datos de ejemplo** de la pantalla de acceso vuelve al estado
   inicial.

Las fechas de la cuenta demo se calculan a partir de la semana actual: la semana en curso es la
cuarta del plan y solo hay entrenamientos en días que ya pasaron. La última sesión del plan nunca se
carga como hecha, así que, cualquier día de la semana, la demo muestra un plan en curso con una
próxima sesión para registrar.

## Funcionalidades

Cada módulo corresponde a una sección de la propuesta técnica.

### Acceso y cuenta (3.1)

- Registro, inicio y cierre de sesión con JWT (vigencia de 24 h).
- Rutas protegidas; si la sesión vence, la aplicación vuelve al login.
- Consulta y edición del perfil (nombre y correo) y cambio de contraseña.

### Dashboard (3.2)

- Entrenamientos, series, repeticiones y volumen de la semana en curso.
- Actividad por día (lunes a domingo), agrupada según la zona horaria del usuario.
- Plan en curso con su porcentaje de cumplimiento y acceso directo para registrar la próxima sesión.
- Últimas sesiones registradas.

### Ejercicios y grupos musculares (3.3)

- Catálogo global precargado y recursos personales de cada usuario.
- Búsqueda (sin distinguir mayúsculas ni acentos) y filtros por dificultad y grupo muscular.
- Alta, edición y baja de ejercicios personales asociados a grupos musculares.
- Gestión de grupos musculares personales, con control de nombres duplicados.

### Rutinas (3.4)

- Rutinas reutilizables con ejercicios ordenados y parámetros objetivo: repeticiones, peso, RIR y RPE.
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
- Historial paginado y filtrable por fechas; detalle con series por ejercicio y 1RM estimado.

### Progreso (3.7)

- Indicadores del período: volumen, entrenamientos, series y RPE promedio.
- Evolución del peso máximo y del 1RM estimado por ejercicio (Chart.js).
- Volumen por día y volumen por grupo muscular.

### Administración

- Gestión de roles de las cuentas (exclusiva del administrador).
- El administrador mantiene el catálogo global: ejercicios, grupos musculares, rutinas y planes.

## Perfiles y permisos

| Perfil      | Puede                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------- |
| **Usuario** | Consultar los recursos generales y administrar sus recursos personales, entrenamientos y métricas. |
| **Admin**   | Todo lo anterior, además de crear y modificar recursos globales y asignar roles a otras cuentas.   |

```txt
userId = null      recurso global (catálogo PowerUp)
userId = <id>      recurso personal de ese usuario
```

La API simulada aplica estas reglas igual que lo hará el backend:

- **Lectura:** cada usuario ve los recursos globales y los propios. Un recurso personal ajeno responde `404`, para no revelar que existe.
- **Escritura:** el propietario modifica lo suyo. Los recursos globales solo los modifica un admin (en otro caso, `403`).
- **Coherencia:** un recurso global solo puede referenciar recursos globales (por ejemplo, una rutina global no puede incluir un ejercicio personal).
- **Privacidad:** los entrenamientos y las métricas son siempre del usuario. El admin solo ve, de cada cuenta, la cantidad de entrenamientos.
- Toda cuenta nueva se registra como `usuario`; el rol nunca se toma del body.

En el frontend, la interfaz usa la misma política ([`src/utils/permissions.js`](frontend/src/utils/permissions.js)) para mostrar u ocultar acciones.

## Cómo funciona la API simulada

```txt
Navegador
┌──────────────────────────────────────────────────────────────────────────────────┐
│ page → hook → service → fetch("/api/...")                                        │
│                               │  HTTP real (visible en DevTools → Network)       │
│                               ▼                                                  │
│                 Service Worker de MSW (public/mockServiceWorker.js)              │
│                               │                                                  │
│                               ▼                                                  │
│      handlers (src/mocks/handlers) → reglas de negocio → base simulada           │
│      auth · catálogo · rutinas · planes        (memoria + localStorage)          │
│      entrenamientos · métricas · usuarios                                        │
└──────────────────────────────────────────────────────────────────────────────────┘
```

- **El código de la aplicación no sabe que la API es simulada.** Las páginas, hooks y servicios son
  los definitivos: usan `fetch`, envían el token en `Authorization: Bearer <token>` y manejan los
  errores por código HTTP. Pasar al backend real es cambiar una variable de entorno.
- **Mismo contrato que la API definitiva:** rutas, formato de las respuestas (`{ exercises }`,
  `{ workouts, pagination }`, etc.), códigos `400/401/403/404/409` y errores con el formato
  `{ error, details: [{ field, message }] }`.
- **Reglas de negocio reales:** validaciones por campo, permisos por propietario, integridad del
  historial (no se borra un ejercicio con series registradas), cumplimiento de planes y métricas
  calculadas con las mismas fórmulas.
- **JWT simulado:** el token tiene la forma de un JWT (cabecera, payload y firma) y vence a las 24 h.
- **Latencia simulada** (300 ms por defecto) para que se vean los estados de carga.

| Archivo / carpeta           | Responsabilidad                                                     |
| --------------------------- | ------------------------------------------------------------------- |
| `src/mocks/browser.js`      | Inicia el Service Worker antes de renderizar la app                 |
| `src/mocks/handlers/`       | Un archivo por recurso de la API                                    |
| `src/mocks/http.js`         | Autenticación (JWT), validación, latencia y formato de errores      |
| `src/mocks/domain/`         | Política de permisos y fórmulas de métricas (funciones puras)       |
| `src/mocks/data/seed.js`    | Datos iniciales: catálogo, plan global, cuenta demo y admin         |
| `src/mocks/data/db.js`      | Tablas en memoria, persistencia en `localStorage` y serialización   |
| `src/components/Prototype/` | Aviso de prototipo con las cuentas de prueba y el botón de reinicio |

## Ejecución local

Requisito: Node.js 20.19 o superior (recomendado 22). No hace falta Docker ni base de datos.

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173
```

Variables de entorno opcionales (`frontend/.env`, ver [`sample.env`](frontend/sample.env)):

| Variable            | Valor por defecto        | Descripción                                        |
| ------------------- | ------------------------ | -------------------------------------------------- |
| `VITE_USE_MOCK_API` | `true`                   | `false` desactiva el mock y usa `VITE_API_URL`     |
| `VITE_MOCK_DELAY`   | `300`                    | Demora simulada de cada respuesta, en milisegundos |
| `VITE_API_URL`      | `<origen del front>/api` | URL base de la API                                 |

## Testing

| Nivel              | Herramientas                        | Ubicación                   | Qué cubre                                                                                    |
| ------------------ | ----------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------- |
| Unitario           | Vitest                              | `src/**/*.test.js`          | Fechas locales, líneas de ejercicios, permisos, resúmenes, cliente HTTP                      |
| Integración        | Vitest, Testing Library, jsdom, MSW | `src/test/integracion`      | Cada pantalla completa con respuestas controladas                                            |
| Contrato de la API | Vitest, MSW                         | `src/mocks/mockApi.test.js` | Los servicios reales contra la API simulada: auth, permisos, integridad, planes y métricas   |
| End-to-end         | Playwright                          | `e2e/`                      | Flujos completos en Chromium: registro, catálogo, rutinas, entrenamientos, roles y prototipo |

```bash
cd frontend
npm test             # unitarios, integración y contrato
npm run coverage
npm run lint
npm run test:e2e     # levanta Vite en el puerto 5174 con la API simulada
```

GitHub Actions ejecuta lint, formato, tests, build y e2e en cada push y pull request
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## API REST simulada

Base: `/api`. Las rutas privadas requieren `Authorization: Bearer <token>`.

| Recurso              | Endpoints                                                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Health               | `GET /health`                                                                                                                                    |
| Auth                 | `POST /auth/register`, `POST /auth/login`, `GET /auth/perfil`, `PUT /auth/perfil`, `PUT /auth/password`                                          |
| Usuarios (admin)     | `GET /users`, `PATCH /users/:id/rol`                                                                                                             |
| Ejercicios           | `GET /exercises[?muscleGroupId=]`, `POST /exercises`, `GET`/`PUT`/`DELETE /exercises/:id`                                                        |
| Grupos musculares    | `GET`, `POST /muscle-groups`; `GET`, `PUT`, `DELETE /muscle-groups/:id`                                                                          |
| Rutinas              | `GET`, `POST /workout-templates`; `GET`, `PUT`, `DELETE /workout-templates/:id`                                                                  |
| Ejercicios de rutina | `GET /workout-template-exercises?workoutTemplateId=`, `POST`; `GET`, `PUT`, `DELETE /:id`                                                        |
| Planes               | `GET`, `POST /training-programs`; `GET`, `PUT`, `DELETE /training-programs/:id`                                                                  |
| Semanas              | `GET /program-weeks?trainingProgramId=`, `POST`; `GET`, `PUT`, `DELETE /program-weeks/:id`                                                       |
| Sesiones             | `GET /scheduled-workouts?programWeekId=`, `POST`; `GET`, `PUT`, `DELETE /scheduled-workouts/:id`                                                 |
| Entrenamientos       | `GET /workouts?page=&limit=&from=&to=`, `POST /workouts`; `GET`, `PUT`, `DELETE /workouts/:id`                                                   |
| Métricas             | `GET /metrics/summary`, `/activity-heatmap`, `/exercise-progress?exerciseId=`, `/muscle-group-volume`, `/program-adherence[?trainingProgramId=]` |

- Las métricas aceptan `from` y `to` (ISO 8601). `activity-heatmap` acepta además `tz` (zona horaria IANA).
- Un admin crea recursos globales enviando `"global": true` en el `POST` de ejercicios, grupos, rutinas y planes.

Ejemplo: entrenamiento vinculado a una sesión del plan (la rutina se toma de la sesión).

```json
POST /api/workouts
{
  "nombre": "Piernas realizado",
  "timestamp": "2026-11-10T21:30:00.000Z",
  "scheduledWorkoutId": 3,
  "series": [{ "exerciseId": 3, "repeticiones": 10, "peso": 60, "rir": 2, "rpe": 8 }]
}
```

| Código | Cuándo                                                                                  |
| ------ | --------------------------------------------------------------------------------------- |
| 400    | Datos inválidos (con `details` por campo), JSON mal formado, fecha futura               |
| 401    | Sin token, token inválido o vencido, o credenciales incorrectas                         |
| 403    | Sin permiso: recurso global sin rol admin, o ruta de administración                     |
| 404    | Recurso inexistente o personal de otro usuario                                          |
| 409    | Conflicto: email registrado, nombre o número de semana duplicado, recurso con historial |

Documentación del contrato y del modelo de datos:

- [Colección de Postman](docs/PowerUp.postman_collection.json) con los 54 requests, bodies de ejemplo y
  encadenamiento de token e ids. En esta entrega no se puede ejecutar contra el prototipo (el Service
  Worker solo responde a la aplicación web); se usará con el backend de la entrega 2.
- [Diagrama entidad-relación](docs/der.md).

## Despliegue

Frontend estático en Vercel: `Root Directory: frontend`, `Framework Preset: Vite`,
`Build Command: npm run build`, `Output Directory: dist`. No requiere variables de entorno.

- `public/mockServiceWorker.js` se publica junto con el build y el Service Worker se registra al abrir la app.
- `frontend/vercel.json` redirige las rutas a `index.html`, así que recargar `/planes` no devuelve 404.

## Próxima entrega: backend real

El prototipo ya está preparado para conectarse a la API definitiva sin tocar páginas ni servicios:

```env
VITE_USE_MOCK_API=false
VITE_API_URL=https://<api>.onrender.com/api
```

Con el mock desactivado, el Service Worker no se registra y `fetch` llega al backend. Los tests de
`src/mocks/mockApi.test.js` documentan el contrato que la API real debe cumplir.

## Decisiones técnicas

- **MSW en lugar de datos fijos en los componentes.** Simular en la capa de red permite que el
  frontend sea el definitivo: el mismo código hace las requests, maneja el token, los errores y los
  estados de carga. Además, MSW ya se usaba para los tests de integración.
- **Persistencia en `localStorage`.** Cada evaluador tiene sus propios datos, que sobreviven a
  recargas, y se pueden restablecer desde la pantalla de acceso. Las contraseñas de la base simulada
  se guardan en claro solo en ese navegador; en el backend real se guardan con bcrypt.
- **Fórmulas.** Volumen = `repeticiones × peso`. 1RM estimado con Epley: `peso × (1 + repeticiones / 30)`; con una repetición, el 1RM es el peso levantado. El volumen por grupo muscular suma la serie completa a cada grupo que trabaja el ejercicio.
- **RPE y RIR.** Opcionales. RPE es el esfuerzo percibido (1 a 10); RIR, las repeticiones que quedaban en reserva.
- **Zona horaria.** Las fechas se guardan en UTC. El frontend pide la actividad diaria con su zona horaria, y así una sesión a las 22:00 en Argentina queda en el día correcto.

## Organización del trabajo

- **Tablero Kanban en Trello** con una tarjeta por tarea (`PU-01` a `PU-23`), organizadas en cuatro
  sprints. Cada tarjeta indica responsable, revisor, dependencias y la rama que le corresponde.
- **Ramas:** `main` es la versión desplegada en Vercel y `dev` integra el trabajo en curso. Cada
  tarjeta se desarrolla en su propia rama (`feature/`, `test/`, `ci/`, `docs/`, `chore/` + `PU-XX`)
  y entra a `dev` por pull request, revisado por otro integrante y con la integración continua en
  verde. `dev` pasa a `main` por pull request para cada despliegue.
- **Commits** con el formato de Conventional Commits (`feat`, `fix`, `test`, `docs`, `ci`, `chore`).
- **Versión de la entrega:** tag `v1.0.0-entrega-1` sobre `main`, con su release en GitHub.
