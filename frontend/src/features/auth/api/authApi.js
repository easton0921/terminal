const API_PATH = "/api/auth"

async function postAuthRequest(endpoint, payload) {
  const response = await fetch(`${API_PATH}/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  const result = await response.json()

  if (!response.ok) {
    throw new Error(result.error || result.message || "The request could not be completed.")
  }

  return result
}

export function registerUser({ name, email, password }) {
  return postAuthRequest("register", { name, email, password })
}

export function loginUser({ email, password }) {
  return postAuthRequest("login", { email, password })
}
