import { defineConfig } from 'vitest/config';

// En Windows la unidad puede llegar como "c:" o "C:"; si no se normaliza,
// el reporte de cobertura duplica cada archivo (uno de ellos con 0%).
const root = __dirname.replace(/^[a-z]:/, (drive) => drive.toUpperCase());

export default defineConfig({
  root,
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['tests/setup/env.ts'],
    // Las suites de integración comparten una única base de datos: los archivos se
    // ejecutan de a uno. (En Vitest 3 esta opción solo tiene efecto a nivel raíz.)
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/types/**', 'src/config/database.ts']
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts']
        }
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          // Crea la base app_database_test (si no existe) y aplica las migraciones.
          globalSetup: ['tests/setup/globalSetup.ts'],
          setupFiles: ['tests/setup/integration.ts'],
          hookTimeout: 60_000,
          testTimeout: 20_000
        }
      }
    ]
  }
});
