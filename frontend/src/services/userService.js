import { apiRequest, jsonBody } from "./api";

export async function getUsers() {
  const data = await apiRequest("/users");
  return data.users;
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
