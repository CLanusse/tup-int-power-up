import { apiRequest, jsonBody } from "./api";

export async function getUsers() {
  const data = await apiRequest("/users");
  return data.users;
}

export async function updateUserRole(id, rol) {
  const data = await apiRequest(`/users/${id}/rol`, { method: "PATCH", body: jsonBody({ rol }) });
  return data.user;
}
