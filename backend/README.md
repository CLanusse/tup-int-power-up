# PowerUp · Backend

API REST de PowerUp: Express 4, TypeScript, Sequelize 6 y PostgreSQL.
La documentación completa del proyecto (funcionalidades, endpoints, despliegue) está en el [README principal](../README.md).

## Levantarlo en local

### Con Docker (recomendado)

Desde la raíz del repositorio:

```bash
docker compose up -d --build
```

Levanta PostgreSQL 17, la API en http://localhost:3001/api y pgAdmin en http://localhost:5050. Al arrancar, la API corre `npm run db:setup`: aplica las migraciones y los seeders pendientes, así que la base queda con datos para probar. Los correos (código de verificación, link de recuperación) se imprimen en el log: `docker compose logs -f backend`.

### Sin Docker para la API

```bash
docker compose up -d database   # o un PostgreSQL propio
cd backend
cp sample.env .env              # completar si hace falta
npm ci
npm run db:setup                # migraciones + seeders
npm run dev                     # http://localhost:3001/api, con recarga
```

Requiere Node.js 20.19 o superior (recomendado 22).

## Variables de entorno

`sample.env` documenta todas con valores de ejemplo para local. `.env` está en `.gitignore`.

| Variable | Para qué |
| --- | --- |
| `NODE_ENV`, `PORT` | Entorno y puerto (3001) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL local |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DB_SSL` | Base por URL (Neon en producción) |
| `JWT_SECRET` | Firma de los tokens; obligatoria en producción |
| `CORS_ORIGIN` | Orígenes permitidos, separados por coma; `*` funciona como comodín |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Cuenta admin del seeder (en local: `admin@powerup.com` / `Admin1234!`) |
| `EMAIL_TRANSPORT` | `console` (imprime los correos), `resend` o `memory` (tests) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Envío real con Resend (requiere un dominio verificado) |
| `FRONTEND_URL` | Base del link de recuperación de contraseña |
| `RECAPTCHA_SECRET_KEY` | Validación de reCAPTCHA; sin ella, fuera de producción, no se exige |

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | API con recarga automática (`src/server.ts`) |
| `npm run build` / `npm start` | Compila a `dist/` y lo ejecuta |
| `npm run db:setup` | Migraciones y seeders pendientes |
| `npm run db:reset` | Borra la base local y la vuelve a crear con datos |
| `npm run migrate` / `npm run seed` | Solo migraciones / solo seeders |
| `npm test` | Tests unitarios y de integración |
| `npm run test:unit` | Solo unitarios (no necesitan base) |
| `npm run coverage` | Tests con cobertura |
| `npm run typecheck` | Chequeo de tipos de código y tests |
| `npm run start:e2e` | API para los e2e: puerto 4000, base `_test` recreada |

## Datos de prueba

Los seeders cargan el catálogo global, tres planes de la demo en estados distintos, unos 35 entrenamientos, 12 cuentas y recursos privados para probar la privacidad. El detalle, con qué probar con cada cuenta, está en [docs/datos-de-prueba.md](../docs/datos-de-prueba.md).

Los seeders quedan registrados en la tabla `SequelizeData` (`seederStorage: 'sequelize'` en `config/config.js`): volver a correrlos no duplica datos.

## Organización

```txt
api/index.ts       entrada en Vercel (exporta la app sin app.listen)
config/            configuración de sequelize-cli
migrations/        esquema de la base
seeders/           datos iniciales y de demostración (seeders/lib: funciones compartidas)
scripts/           base de tests, reset local, migraciones en el build de Vercel
src/
├── app.ts         app de Express (middlewares y rutas)
├── server.ts      arranque local: conecta a la base y escucha el puerto
├── routes/        rutas por recurso (+ test.routes.ts, solo con NODE_ENV=test)
├── controllers/   adaptan HTTP a los servicios
├── services/      reglas de negocio (auth, correo, tokens, recursos)
├── repositories/  consultas Sequelize (búsquedas con utils/search.ts)
├── middlewares/   JWT y roles, rate limit, reCAPTCHA, validación, errores
├── validators/    express-validator por recurso
└── models/        modelos y asociaciones
tests/
├── unit/          sin base de datos
└── integration/   contra app_database_test
```

## Tests

Los de integración usan `app_database_test` (se crea sola) y necesitan PostgreSQL: `docker compose up -d database`. Cada test arranca con la base vacía; un resguardo impide vaciar una base cuyo nombre no termine en `_test`.
