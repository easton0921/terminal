const test = require("node:test")
const assert = require("node:assert/strict")
process.env.API_ENCRYPTION_KEY = ""
const app = require("../../app")
const User = require("../models/user.model")
const authService = require("../services/auth.service")
const userService = require("../services/user.service")
const AppError = require("../utils/app-error")
const messages = require("../utils/messages")
const ROLES = require("../utils/roles")
const { registerSchema, verifyEmailSchema } = require("../validators/auth.validation")

test("new accounts default to the USER role", () => {
  const user = User.build({
    name: "Ada Lovelace",
    email: "ada@example.com",
    password_hash: "hash",
  })

  assert.equal(user.role, ROLES.USER)
  assert.equal(user.email_verified, false)
})

test("the user model rejects roles not defined in the role constants", async () => {
  const user = User.build({
    name: "Ada Lovelace",
    email: "ada@example.com",
    password_hash: "hash",
    role: "superuser",
  })

  await assert.rejects(user.validate(), { name: "SequelizeValidationError" })
})

test("valid registration data is normalized", () => {
  const { error, value } = registerSchema.validate({
    name: " Ada Lovelace ",
    email: " ADA@example.com ",
    password: "correct-horse",
  })

  assert.equal(error, undefined)
  assert.equal(value.name, "Ada Lovelace")
  assert.equal(value.email, "ada@example.com")
})

test("registration requires valid fields and rejects unknown fields", () => {
  const { error } = registerSchema.validate(
    {
      name: "A",
      email: "not-an-email",
      password: "short",
      admin: true,
    },
    { abortEarly: false },
  )

  assert.ok(error)
  assert.ok(error.details.length >= 4)
})

test("the registration route rejects invalid input before database access", async () => {
  const server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once("listening", resolve)
    server.once("error", reject)
  })

  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/auth/register`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "A" }),
      },
    )
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.deepEqual(Object.keys(body), ["statusCode", "message", "data"])
    assert.equal(body.statusCode, 400)
    assert.equal(body.message, "Validation failed")
    assert.ok(Array.isArray(body.data.details))
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test("the email verification route rejects malformed tokens before database access", async () => {
  const server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once("listening", resolve)
    server.once("error", reject)
  })

  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/auth/verify-email/invalid`,
    )
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.equal(body.statusCode, 400)
    assert.equal(body.message, "Validation failed")
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test("used verification links return an HTML 404 page", async () => {
  const originalVerifyEmail = authService.verifyEmail
  const server = app.listen(0)
  authService.verifyEmail = async () => {
    throw new AppError(messages.auth.emailVerificationInvalidOrExpired, 400)
  }
  await new Promise((resolve, reject) => {
    server.once("listening", resolve)
    server.once("error", reject)
  })

  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/auth/verify-email/${"a".repeat(64)}`,
    )
    const body = await response.text()

    assert.equal(response.status, 404)
    assert.match(response.headers.get("content-type"), /text\/html/)
    assert.match(body, /Verification link not found/)
  } finally {
    authService.verifyEmail = originalVerifyEmail
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test("successful email verification redirects to the frontend sign-in page", async () => {
  const originalVerifyEmail = authService.verifyEmail
  const originalFrontendUrl = process.env.FRONTEND_URL
  authService.verifyEmail = async () => ({ id: "user-id", email: "ada@example.com" })
  process.env.FRONTEND_URL = "http://localhost:6044"
  const server = app.listen(0)

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })

    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/auth/verify-email/${"a".repeat(64)}`,
      { redirect: "manual" },
    )

    assert.equal(response.status, 303)
    assert.equal(response.headers.get("location"), "http://localhost:6044/login?verified=1")
  } finally {
    authService.verifyEmail = originalVerifyEmail
    if (originalFrontendUrl === undefined) {
      delete process.env.FRONTEND_URL
    } else {
      process.env.FRONTEND_URL = originalFrontendUrl
    }
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    }
  }
})

test("JWT secrets shorter than 32 bytes are rejected", () => {
  const originalSecret = process.env.JWT_SECRET

  try {
    process.env.JWT_SECRET = "x".repeat(31)
    assert.throws(() => authService.getJwtSecret(), {
      message: messages.auth.jwtSecretTooShort,
    })

    process.env.JWT_SECRET = "x".repeat(32)
    assert.equal(authService.getJwtSecret(), process.env.JWT_SECRET)
  } finally {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = originalSecret
    }
  }
})

test("registration passwords exceeding bcrypt's UTF-8 byte limit are rejected", () => {
  const { error } = registerSchema.validate({
    name: "Ada Lovelace",
    email: "ada@example.com",
    password: "😀".repeat(19),
  })

  assert.ok(error)
})

test("public registration does not allow a client to select a role", () => {
  const { error } = registerSchema.validate({
    name: "Ada Lovelace",
    email: "ada@example.com",
    password: "correct-horse",
    role: "admin",
  })

  assert.ok(error)
  assert.ok(error.details.some(({ path }) => path[0] === "role"))
})

test("email verification links require a 64-character hexadecimal token", () => {
  assert.equal(
    verifyEmailSchema.validate({ token: "a".repeat(64) }).error,
    undefined,
  )
  assert.ok(verifyEmailSchema.validate({ token: "not-a-token" }).error)
})

test("login sets HttpOnly auth cookies without returning tokens in JSON", async () => {
  const originalLogin = authService.login
  authService.login = async () => ({
    user: { id: 12, name: "Ada Lovelace", email: "ada@example.com" },
    accessToken: "private-access-token",
    refreshToken: "private-refresh-token",
  })
  const server = app.listen(0)

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "ada@example.com", password: "correct-horse" }),
    })
    const body = await response.json()
    const cookies = response.headers.get("set-cookie")

    assert.equal(response.status, 200)
    assert.deepEqual(Object.keys(body), ["statusCode", "message", "data"])
    assert.equal(body.statusCode, response.status)
    assert.equal(body.message, "Login successful")
    assert.equal(body.data.id, 12)
    assert.equal(body.accessToken, undefined)
    assert.equal(body.refreshToken, undefined)
    assert.match(cookies, /access_token=.*HttpOnly; SameSite=Strict/)
    assert.match(cookies, /refresh_token=.*HttpOnly; SameSite=Strict/)
  } finally {
    authService.login = originalLogin
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test("refresh rotates cookies from the HttpOnly refresh-token cookie", async () => {
  const originalRefresh = authService.refreshSession
  let receivedRefreshToken
  authService.refreshSession = async (token) => {
    receivedRefreshToken = token
    return {
      user: { id: 12, name: "Ada Lovelace", email: "ada@example.com" },
      accessToken: "rotated-access-token",
      refreshToken: "rotated-refresh-token",
    }
  }
  const server = app.listen(0)

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/refresh`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "refresh_token=old-refresh-token",
      },
      body: "{}",
    })
    const body = await response.json()
    const cookies = response.headers.get("set-cookie")

    assert.equal(response.status, 200)
    assert.equal(receivedRefreshToken, "old-refresh-token")
    assert.equal(body.accessToken, undefined)
    assert.equal(body.refreshToken, undefined)
    assert.match(cookies, /access_token=rotated-access-token/)
    assert.match(cookies, /refresh_token=rotated-refresh-token/)
  } finally {
    authService.refreshSession = originalRefresh
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test("protected profile requests authenticate from the access cookie, not a bearer header", async () => {
  const originalSecret = process.env.JWT_SECRET
  const originalGetProfile = userService.getProfile
  process.env.JWT_SECRET = "test-jwt-secret-that-is-at-least-32-bytes"
  userService.getProfile = async (userId) => ({
    id: userId,
    name: "Ada Lovelace",
    email: "ada@example.com",
  })
  const token = authService.createAccessToken({
    id: 12,
    email: "ada@example.com",
    role: ROLES.USER,
  })
  const server = app.listen(0)

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/users/profile`
    const cookieResponse = await fetch(baseUrl, {
      headers: { cookie: `access_token=${token}` },
    })
    const cookieBody = await cookieResponse.json()
    const bearerResponse = await fetch(baseUrl, {
      headers: { authorization: `Bearer ${token}` },
    })

    assert.equal(cookieResponse.status, 200)
    assert.equal(cookieBody.statusCode, cookieResponse.status)
    assert.equal(cookieBody.message, "")
    assert.equal(cookieBody.data.id, "12")
    assert.equal(bearerResponse.status, 401)
  } finally {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = originalSecret
    }
    userService.getProfile = originalGetProfile
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})
