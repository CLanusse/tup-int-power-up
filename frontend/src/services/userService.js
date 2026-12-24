import { apiRequest, jsonBody, toQueryString } from "./api";

/** params: { q, rol } — la búsqueda por nombre o email y el filtro se resuelven en el backend. */
export async function getUsers(params = {}) {
  const data = await apiRequest(`/users${toQueryString(params)}`);
  return data.users;
}

/** Una página del listado: { users, pagination }. */
export function getUserPage(params = {}) {
  return apiRequest(`/users${toQueryString(params)}`);
}

export async function createUser(payload) {
  const data = await apiRequest("/users", { method: "POST", body: jsonBody(payload) });
  return data.user;
}

export async function updateUser(id, payload) {
  const data = await apiRequest(`/users/${id}`, { method: "PUT", body: jsonBody(payload) });
  return data.user;
}

export function deleteUser(id) {
  return apiRequest(`/users/${id}`, { method: "DELETE" });
}

export async function updateUserRole(id, rol) {
  const data = await apiRequest(`/users/${id}/rol`, { method: "PATCH", body: jsonBody({ rol }) });
  return data.user;
}
