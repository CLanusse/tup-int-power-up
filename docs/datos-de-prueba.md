# Datos de prueba

Después de `docker compose up` (o de `npm run db:setup` en `backend/`), la base tiene datos para probar cada punto de la consigna sin cargar nada a mano. Los cargan los seeders de `backend/seeders/`; si un dato cambia en un seeder, se actualiza este documento en el mismo PR.

Todas las fechas se calculan desde el día en que corre el seeder: la actividad de la demo siempre cae en las últimas 10 semanas.

## Cuentas

| Cuenta | Contraseña | Rol | Verificada | Qué tiene |
| --- | --- | --- | --- | --- |
| `demo@powerup.com` (Usuario Demo) | `Demo1234!` | usuario | sí | Toda la actividad de ejemplo: la cuenta para recorrer la app |
| `admin@powerup.com` (Administrador PowerUp) | `Admin1234!` en local; en producción, la de `ADMIN_PASSWORD` | admin | sí | Sin actividad. Gestiona Usuarios |
| `coordinacion@example.com` (Coordinación PowerUp) | `Powerup1234!` | admin | sí | Segundo admin, para probar la regla del último admin |
| `lucia.fernandez@example.com` (Lucía Fernández) | `Powerup1234!` | usuario | sí | 6 semanas de actividad y recursos privados: sirve para probar la privacidad |
| `martin.gomez@example.com` (Martín Gómez), `sofia.nunez@example.com` (Sofía Núñez), `joaquin.perez@example.com` (Joaquín Pérez), `valentina.lopez@example.com` (Valentina López), `tomas.ramirez@example.com` (Tomás Ramírez), `camila.diaz@example.com` (Camila Díaz) | `Powerup1234!` | usuario | sí | Sin actividad. Filas para buscar, editar, borrar y exportar en Usuarios |
| `agustin.benitez@example.com` (Agustín Benítez), `florencia.sosa@example.com` (Florencia Sosa) | `Powerup1234!` | usuario | **no** | Iniciar sesión lleva a la pantalla de verificación |

Los emails `@example.com` son de un dominio reservado: nunca reciben correos. Para probar el alta y la recuperación con un correo real hay que registrarse con un email propio. En local (`EMAIL_TRANSPORT=console`) el código y el link se imprimen en la consola del backend.

## Catálogo

| Recurso | Globales (todos los ven) | Personales de la demo | Privados de Lucía |
| --- | --- | --- | --- |
| Grupos musculares | 10: Pecho, Espalda, Piernas, Hombros, Biceps, Triceps, Abdomen, Gluteos, Cardio, Cuerpo completo | Antebrazos | — |
| Ejercicios | 12 (6 principiante, 5 intermedio, 1 avanzado: Peso muerto) | Curl martillo (principiante) · Sentadilla búlgara (avanzado) · Elevaciones laterales (principiante) · Hip thrust (intermedio) | Remo en polea baja |
| Rutinas | Full body inicial · Fuerza tren superior · Piernas y gluteos | Brazos express · Glúteos y core · Empuje | Espalda de Lucía |

## Planes y actividad de la demo

| Plan | Estado | Fechas | Entrenamientos |
| --- | --- | --- | --- |
| Fuerza base 6 semanas (personal) | finalizado | Semanas −9 a −4 | 18, todos hechos |
| Hipertrofia base 4 semanas (global) | activo | Semanas −3 a la actual | Hasta 11: los ya pasados, menos la última sesión, que siempre queda pendiente |
| Definición 4 semanas (personal) | pausado | Empieza el lunes que viene | Ninguno |
| Entrenamientos libres | — | Sábados de las semanas −8, −6, −4, −3, −2 y −1 | 6, sin plan (Brazos express, Empuje y Cardio y core) |

En total, entre 33 y 35 entrenamientos según el día de la semana, con cargas que suben de semana a semana: Sentadilla pasa de 60 a 80 kg.

## Qué probar con cada cosa

| Punto de la consigna | Cuenta | Dónde | Qué se ve o qué probar |
| --- | --- | --- | --- |
| Login con reCAPTCHA | cualquiera | `/acceso` | Con `VITE_RECAPTCHA_SITE_KEY` configurada, sin resolver el captcha no deja entrar |
| Registro con código por mail | email propio | `/acceso` → Registrarse → `/verificar` | Llega un código de 6 dígitos (vence a los 15 minutos, 5 intentos); en local sale en la consola |
| Cuenta sin verificar | Agustín o Florencia | `/acceso` | El login lleva a `/verificar`; "Enviarme un código" lo manda (en local, a la consola) |
| Recuperación de contraseña | email propio ya registrado | `/acceso` → ¿Olvidaste tu contraseña? | Llega el link (vence a los 30 minutos); el mismo link no sirve dos veces |
| Rutas protegidas por rol | demo y admin | `/admin/usuarios` | La demo no ve el menú y la ruta la devuelve al inicio; la API le responde 403 |
| Gráfico en el home | demo | Dashboard | Resumen de la semana, actividad por día y el plan en curso con la próxima sesión pendiente |
| Estadísticas | demo | Mi progreso | 10 semanas de tendencia: peso máximo y 1RM estimado en subida, volumen por grupo, heatmap |
| Búsqueda en Ejercicios | demo | Ejercicios | "sentadilla" o "bulgara" (sin tilde) encuentran Sentadilla y Sentadilla búlgara; dificultad "avanzado" deja Peso muerto y Sentadilla búlgara; grupo Antebrazos deja Curl martillo |
| Privacidad | demo | Ejercicios y Rutinas | "remo" encuentra Remo con barra, pero no Remo en polea baja de Lucía |
| Búsqueda en Rutinas | demo | Rutinas | "gluteos" encuentra Piernas y gluteos (global) y Glúteos y core (personal) |
| Búsqueda en Planes | demo | Planes | Tres planes en estados distintos; "fuerza" deja Fuerza base 6 semanas; el filtro de estado los separa |
| Paginación y orden | demo y admin | Ejercicios, Grupos musculares, Rutinas, Planes, Historial y Usuarios | Todos los listados paginan de a 10 (Ejercicios de la demo: 16, 2 páginas; Usuarios: 12, 2 páginas) y tienen un selector "Ordenar". Cambiar el orden o la búsqueda vuelve a la página 1 |
| Historial: búsqueda y paginación | demo | Historial | 4 páginas de 10; "brazos" deja 2 sesiones; las fechas se combinan con la búsqueda |
| Búsqueda en Usuarios | admin | Usuarios | "gomez" encuentra a Martín Gómez; rol "Admins" deja 2 cuentas; la columna Verificada muestra 2 en "No" |
| CRUD de Usuarios | admin | Usuarios | Crear una cuenta, editar a Tomás Ramírez y borrarlo. El admin no puede borrarse ni quitarse el rol; quitarle el rol a Coordinación funciona, y después el admin sigue sin poder quitárselo a sí mismo |
| Exportación | demo y admin | Planes, Ejercicios, Rutinas, Historial y Usuarios | "Resultados" con una búsqueda activa y "Todo" sin filtros, en PDF y CSV. En Historial, "Todo" trae todas las páginas |
| Migración para evaluar en local | — | `git clone` + `docker compose up` | La base queda migrada y con todo lo de arriba |

## Volver al estado inicial

- **Local:** `npm run db:reset` en `backend/` borra la base y la vuelve a crear con migraciones y seeders.
- **Producción:** el workflow manual **Reiniciar demo** de GitHub Actions vuelve a correr los seeders de actividad con fechas actuales. Conviene correrlo antes de una presentación.
