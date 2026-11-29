# PowerUp · Frontend

Interfaz web de PowerUp, hecha con React 19, Vite, React Router y Chart.js.
En esta entrega (prototipo) la API REST se simula en el navegador con MSW: no hace falta backend.
La documentación completa del proyecto está en el [README principal](../README.md).

## Scripts

| Comando              | Función                                         |
| -------------------- | ----------------------------------------------- |
| `npm run dev`        | Servidor de desarrollo en http://localhost:5173 |
| `npm run build`      | Build de producción en `dist/`                  |
| `npm run lint`       | ESLint                                          |
| `npm run format`     | Prettier                                        |
| `npm test`           | Tests unitarios y de integración (Vitest + MSW) |
| `npm run coverage`   | Tests con reporte de cobertura                  |
| `npm run test:e2e`   | Tests end-to-end con Playwright (API simulada)  |
| `npm run report:e2e` | Abre el último reporte de Playwright            |

## Organización

```txt
src/
├── pages/        una pantalla por ruta
├── components/   piezas de interfaz reutilizables
├── hooks/        estado y lógica de cada pantalla
├── services/     acceso a la API REST (api.js centraliza fetch, token y errores)
├── context/      sesión del usuario (AuthProvider)
├── utils/        funciones puras (fechas, permisos, cálculos) con sus tests
├── mocks/        API REST simulada con MSW (handlers, reglas y datos iniciales)
└── test/         configuración de Vitest, handlers de MSW e integración
e2e/              tests de Playwright
```

## Testing

- **Vitest + Testing Library + jsdom** para unidades e integración.
- **MSW** simula la API: cualquier request sin handler hace fallar el test.
- **Playwright** recorre los flujos principales en Chromium. Levanta solo Vite
  (puerto 5174): la API la responde el mock dentro del navegador.
- `src/mocks/mockApi.test.js` usa los servicios reales contra la API simulada
  para verificar su contrato (permisos, integridad, validaciones y métricas).

`npm test` usa `scripts/vitest.mjs`: en Windows, si la terminal abre la carpeta
como `c:\...`, Vitest cargaba dos instancias y fallaba con _"failed to find the
runner"_. El script normaliza la unidad antes de ejecutarlo.

## Variables de entorno

```env
VITE_USE_MOCK_API=true   # false: usar el backend de VITE_API_URL
VITE_MOCK_DELAY=300      # demora simulada en ms
# VITE_API_URL=http://localhost:3001/api
```
