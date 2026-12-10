import httpClient from "../../../api/httpClient"

const AUTH_PATH = "/auth"

export async function registerUser(details) {
  return httpClient.post(`${AUTH_PATH}/register`, details)
}

export async function loginUser(credentials) {
  return httpClient.post(`${AUTH_PATH}/login`, credentials)
}

export async function logoutUser() {
  return httpClient.post(`${AUTH_PATH}/logout`, {})
}

export async function sendPasswordResetOtp(email) {
  return httpClient.post(`${AUTH_PATH}/send-otp`, { email })
}

export async function verifyPasswordResetOtp({ email, otp }) {
  return httpClient.post(`${AUTH_PATH}/verify-otp`, { email, otp })
}

export async function resetPassword({ email, otp, newPassword }) {
  return httpClient.post(`${AUTH_PATH}/reset-password`, { email, otp, newPassword })
}

export async function changePassword({ currentPassword, newPassword }) {
  return httpClient.post(`${AUTH_PATH}/change-password`, { currentPassword, newPassword })
}
