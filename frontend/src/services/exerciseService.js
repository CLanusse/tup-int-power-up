import { apiRequest, jsonBody, toQueryString } from "./api";

/** params: { q, dificultad, muscleGroupId } — búsqueda y filtros se resuelven en el backend. */
export async function getExercises(params = {}) {
  const data = await apiRequest(`/exercises${toQueryString(params)}`);
  return data.exercises;
}

/** Una página del listado: { exercises, pagination }. */
export function getExercisePage(params = {}) {
  return apiRequest(`/exercises${toQueryString(params)}`);
}

export async function createExercise(payload) {
  const data = await apiRequest("/exercises", { method: "POST", body: jsonBody(payload) });
  return data.exercise;
}

export async function updateExercise(id, payload) {
  const data = await apiRequest(`/exercises/${id}`, { method: "PUT", body: jsonBody(payload) });
  return data.exercise;
}

export function deleteExercise(id) {
  return apiRequest(`/exercises/${id}`, { method: "DELETE" });
}

export async function getMuscleGroups(params = {}) {
  const data = await apiRequest(`/muscle-groups${toQueryString(params)}`);
  return data.muscleGroups;
}

/** Una página del listado: { muscleGroups, pagination }. */
export function getMuscleGroupPage(params = {}) {
  return apiRequest(`/muscle-groups${toQueryString(params)}`);
}

export async function createMuscleGroup(payload) {
  const data = await apiRequest("/muscle-groups", { method: "POST", body: jsonBody(payload) });
  return data.muscleGroup;
}

export async function updateMuscleGroup(id, payload) {
  const data = await apiRequest(`/muscle-groups/${id}`, { method: "PUT", body: jsonBody(payload) });
  return data.muscleGroup;
}

export function deleteMuscleGroup(id) {
  return apiRequest(`/muscle-groups/${id}`, { method: "DELETE" });
}
