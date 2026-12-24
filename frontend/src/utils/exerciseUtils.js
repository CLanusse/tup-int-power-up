export const EMPTY_EXERCISE = {
  nombre: "",
  descripcion: "",
  dificultad: "principiante",
  imagen: "",
  muscleGroupIds: [],
  global: false,
};

export function exerciseToForm(exercise) {
  return {
    nombre: exercise.nombre,
    descripcion: exercise.descripcion || "",
    dificultad: exercise.dificultad || "principiante",
    imagen: exercise.imagen || "",
    muscleGroupIds: (exercise.muscleGroups || []).map((group) => group.id),
    global: exercise.userId === null,
  };
}

/** "global" solo se envía al crear: el ámbito de un ejercicio existente no cambia. */
export function exerciseFormToPayload(form, { creating = false } = {}) {
  const payload = {
    nombre: form.nombre,
    descripcion: form.descripcion,
    dificultad: form.dificultad,
    imagen: form.imagen,
    muscleGroupIds: form.muscleGroupIds,
  };

  if (creating && form.global) payload.global = true;
  return payload;
}

/** Ejercicios compatibles con un recurso global: solo los globales. */
export function selectableExercises(exercises, onlyGlobal) {
  return onlyGlobal ? exercises.filter((exercise) => exercise.userId === null) : exercises;
}
