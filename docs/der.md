# PowerUp · Diagrama entidad-relación

Modelo de datos de PowerUp en PostgreSQL: 12 tablas, creadas por las migraciones de
[`backend/migrations`](../backend/migrations).

![Diagrama entidad-relación](der.png)

<details>
<summary>Fuente del diagrama (Mermaid)</summary>

```mermaid
erDiagram
    users {
        int id PK
        string nombre
        string email UK
        string password "hash bcrypt"
        string rol "usuario | admin"
        datetime emailVerificadoAt "null = sin verificar"
        datetime createdAt
        datetime updatedAt
    }
    user_tokens {
        int id PK
        int userId FK
        string tipo "verificacion | recuperacion"
        string tokenHash "SHA-256 del código o token"
        datetime expiresAt
        datetime usedAt "null = sin usar"
        int intentos
        datetime createdAt
        datetime updatedAt
    }
    muscle_groups {
        int id PK
        string nombre "único por propietario"
        int userId FK "null = global"
        datetime createdAt
        datetime updatedAt
    }
    exercises {
        int id PK
        string nombre
        text descripcion
        string dificultad "principiante | intermedio | avanzado"
        string imagen "URL"
        int userId FK "null = global"
        datetime createdAt
        datetime updatedAt
    }
    exercise_muscle_groups {
        int exerciseId PK, FK
        int muscleGroupId PK, FK
    }
    workout_templates {
        int id PK
        string nombre
        text descripcion
        string tipo
        string grupoMuscularEtiqueta
        string dificultad
        int tiempoEstimado "minutos"
        int userId FK "null = global"
        datetime createdAt
        datetime updatedAt
    }
    workout_template_exercises {
        int id PK
        int workoutTemplateId FK
        int exerciseId FK
        int orden "único por rutina"
        int repeticiones
        decimal peso
        int rirObjetivo "0 a 10"
        decimal rpeObjetivo "1 a 10"
        datetime createdAt
        datetime updatedAt
    }
    training_programs {
        int id PK
        string nombre
        text descripcion
        string objetivo
        date fechaInicio
        date fechaFin
        string estado "activo | pausado | finalizado"
        int userId FK "null = global"
        datetime createdAt
        datetime updatedAt
    }
    program_weeks {
        int id PK
        int trainingProgramId FK
        int numeroSemana "único por plan"
        string nombre
        string objetivo
        boolean esDescarga
        text notas
        datetime createdAt
        datetime updatedAt
    }
    scheduled_workouts {
        int id PK
        int programWeekId FK
        int workoutTemplateId FK
        string nombre
        int diaSemana "1 a 7"
        date fechaProgramada
        int orden "único por semana"
        text notas
        datetime createdAt
        datetime updatedAt
    }
    workouts {
        int id PK
        int userId FK
        string nombre
        datetime timestamp "UTC, no futuro"
        string grupoMuscularEtiqueta
        int workoutTemplateId FK "opcional"
        int scheduledWorkoutId FK "opcional"
        datetime createdAt
        datetime updatedAt
    }
    workout_sets {
        int id PK
        int workoutId FK
        int exerciseId FK
        int repeticiones
        decimal peso
        int rir "opcional"
        decimal rpe "opcional"
        datetime createdAt
        datetime updatedAt
    }

    users |o--o{ muscle_groups : "es dueño de"
    users |o--o{ exercises : "es dueño de"
    users |o--o{ workout_templates : "es dueño de"
    users |o--o{ training_programs : "es dueño de"
    users ||--o{ workouts : registra
    users ||--o{ user_tokens : "recibe por correo"

    exercises ||--o{ exercise_muscle_groups : trabaja
    muscle_groups ||--o{ exercise_muscle_groups : agrupa

    workout_templates ||--o{ workout_template_exercises : incluye
    exercises ||--o{ workout_template_exercises : "se planifica en"

    training_programs ||--o{ program_weeks : "se divide en"
    program_weeks ||--o{ scheduled_workouts : programa
    workout_templates ||--o{ scheduled_workouts : "se usa en"

    workouts ||--|{ workout_sets : contiene
    exercises ||--o{ workout_sets : "se realiza en"
    workout_templates |o--o{ workouts : "se basa en"
    scheduled_workouts |o--o{ workouts : cumple
```

</details>

## Reglas del modelo

- **Recursos globales y personales.** En `muscle_groups`, `exercises`, `workout_templates` y
  `training_programs`, `userId = null` es un recurso del catálogo de PowerUp (solo lo modifica un
  admin) y `userId = <id>` es un recurso personal. Un recurso global solo referencia recursos
  globales.
- **Entrenamientos privados.** `workouts` siempre tiene `userId`: el historial y las métricas son
  del usuario.
- **Ejercicios y grupos musculares (N:M)** mediante `exercise_muscle_groups`.
- **Rutina → líneas.** `workout_template_exercises` guarda el orden y los parámetros objetivo de
  cada ejercicio (repeticiones, peso, RIR y RPE).
- **Plan → semanas → sesiones.** Cada sesión se programa por día de la semana o por fecha y usa una
  rutina. Un entrenamiento puede ser libre, basado en una rutina o vinculado a una sesión; el
  cumplimiento del plan se calcula con las sesiones que tienen un entrenamiento vinculado.
- **Verificación y recuperación por correo.** `user_tokens` guarda los códigos de 6 dígitos
  (verificación del email, 15 minutos, 5 intentos) y los links para restablecer la contraseña
  (30 minutos), siempre como hash y de un solo uso. Pedir uno nuevo invalida el anterior. Una
  cuenta con `emailVerificadoAt = null` no puede iniciar sesión.
- **Series.** Un entrenamiento tiene al menos una serie. No se puede borrar un ejercicio con series
  registradas, para no alterar el historial.
- **Únicos:** `users.email`, `muscle_groups.nombre` por propietario,
  `program_weeks (trainingProgramId, numeroSemana)`,
  `scheduled_workouts (programWeekId, orden)` y
  `workout_template_exercises (workoutTemplateId, orden)`.
