# PowerUp · Frontend

Interfaz web de PowerUp, hecha con React 19, Vite, React Router y Chart.js.
La documentación completa del proyecto está en el [README principal](../README.md).

## Scripts

| Comando              | Función                                                |
| -------------------- | ------------------------------------------------------ |
| `npm run dev`        | Servidor de desarrollo en http://localhost:5173        |
| `npm run build`      | Build de producción en `dist/`                         |
| `npm run lint`       | ESLint                                                 |
| `npm run format`     | Prettier                                               |
| `npm test`           | Tests unitarios y de integración (Vitest + MSW)        |
| `npm run coverage`   | Tests con reporte de cobertura                         |
| `npm run test:e2e`   | Tests end-to-end con Playwright (API real + base test) |
| `npm run report:e2e` | Abre el último reporte de Playwright                   |

## Organización

```txt
src/
├── pages/        una pantalla por ruta
├── components/   piezas de interfaz reutilizables
├── hooks/        estado y lógica de cada pantalla
├── services/     acceso a la API REST (api.js centraliza fetch, token y errores)
├── context/      sesión del usuario (AuthProvider)
├── utils/        funciones puras (fechas, permisos, cálculos) con sus tests
└── test/         configuración de Vitest, handlers de MSW e integración
e2e/              tests de Playwright
```

## Testing

- **Vitest + Testing Library + jsdom** para unidades e integración.
- **MSW** simula la API: cualquier request sin handler hace fallar el test.
- **Playwright** recorre los flujos principales contra el backend real. Levanta
  la API en el puerto 4000 sobre `app_database_test` (la recrea y siembra) y
  Vite en el 5174. Necesita PostgreSQL corriendo (`docker compose up -d database`).

`npm test` usa `scripts/vitest.mjs`: en Windows, si la terminal abre la carpeta
como `c:\...`, Vitest cargaba dos instancias y fallaba con _"failed to find the
runner"_. El script normaliza la unidad antes de ejecutarlo.

## Variables de entorno

Copiar `sample.env` a `.env` (`.env` está en `.gitignore`):

| Variable                  | Descripción                                                     |
| ------------------------- | --------------------------------------------------------------- |
| `VITE_API_URL`            | URL de la API (por defecto `http://localhost:3001/api`)         |
| `VITE_RECAPTCHA_SITE_KEY` | Clave pública de reCAPTCHA v2. Sin ella el widget no se muestra |

## Búsqueda y exportación

- `hooks/useDebounce.js`: los buscadores consultan al backend recién cuando el texto
  deja de cambiar durante 300 ms.
- `components/Common/ExportMenu.jsx` y `utils/exportUtils.js`: exportan a PDF (jsPDF,
  cargado al exportar) y CSV, con los filtros activos o sin filtros.
