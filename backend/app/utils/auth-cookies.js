const ACCESS_COOKIE_NAME = "access_token"
const REFRESH_COOKIE_NAME = "refresh_token"
const ACCESS_TOKEN_TTL_SECONDS = 10 * 60
const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60

function cookieOptions(name, path, maxAge) {
  const parts = [
    `${name}=`,
    `Path=${path}`,
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
  ]
  if (process.env.NODE_ENV === "production") parts.push("Secure")
  return parts.join("; ")
}

function setAuthCookies(res, { accessToken, refreshToken, refreshExpiresAt }) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  const refreshMaxAge = refreshExpiresAt
    ? Math.max(0, Math.floor((new Date(refreshExpiresAt).getTime() - Date.now()) / 1000))
    : REFRESH_TOKEN_TTL_SECONDS
  res.append("Set-Cookie", [
    `${ACCESS_COOKIE_NAME}=${encodeURIComponent(accessToken)}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${ACCESS_TOKEN_TTL_SECONDS}${secure}`,
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}; Path=/api/auth; HttpOnly; SameSite=Strict; Max-Age=${refreshMaxAge}${secure}`,
  ])
  res.set("Cache-Control", "no-store")
}

function clearAuthCookies(res) {
  res.append("Set-Cookie", [
    cookieOptions(ACCESS_COOKIE_NAME, "/api", 0),
    cookieOptions(REFRESH_COOKIE_NAME, "/api/auth", 0),
  ])
  res.set("Cache-Control", "no-store")
}

function getCookie(req, name) {
  const cookieHeader = req.get("cookie") || ""
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=")
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue
    return part.slice(separator + 1).trim()
  }
  return null
}

module.exports = {
  ACCESS_COOKIE_NAME,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_SECONDS,
  clearAuthCookies,
  getCookie,
  setAuthCookies,
}
