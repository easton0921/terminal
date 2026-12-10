const test = require("node:test")
const assert = require("node:assert/strict")
const crypto = require("crypto")
const jwt = require("jsonwebtoken")
const sequelize = require("../config/database")
const RefreshToken = require("../models/refresh-token.model")
const User = require("../models/user.model")
const authService = require("../services/auth.service")

test("refresh tokens are rotated, stored as hashes, and short-lived access JWTs are issued", async () => {
  const originals = {
    jwtSecret: process.env.JWT_SECRET,
    transaction: sequelize.transaction,
    findToken: RefreshToken.findByPk,
    createToken: RefreshToken.create,
    updateToken: RefreshToken.update,
    findUser: User.findByPk,
  }
  const oldRefreshToken = "previous-refresh-token"
  const oldTokenHash = crypto.createHash("sha256").update(oldRefreshToken).digest("hex")
  const storedTokens = new Map([
    [oldTokenHash, {
      user_id: 12,
      family_id: "family-123",
      revoked_at: null,
      expires_at: new Date(Date.now() + 60_000),
      async update(values) {
        Object.assign(this, values)
      },
    }],
  ])
  const sessionExpiresAt = storedTokens.get(oldTokenHash).expires_at
  process.env.JWT_SECRET = "test-jwt-secret-that-is-at-least-32-bytes"
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } })
  RefreshToken.findByPk = async (hash) => storedTokens.get(hash) || null
  RefreshToken.create = async (attributes) => {
    storedTokens.set(attributes.token_hash, { ...attributes, revoked_at: null })
    return attributes
  }
  RefreshToken.update = async (values, { where }) => {
    for (const token of storedTokens.values()) {
      if (token.family_id === where.family_id && token.revoked_at === null) {
        Object.assign(token, values)
      }
    }
  }
  User.findByPk = async () => ({
    id: 12,
    name: "Ada Lovelace",
    email: "ada@example.com",
    role: "user",
    email_verified: true,
  })

  try {
    const result = await authService.refreshSession(oldRefreshToken)
    const decodedAccessToken = jwt.decode(result.accessToken)
    const nextTokenHash = crypto.createHash("sha256").update(result.refreshToken).digest("hex")

    assert.ok(storedTokens.get(oldTokenHash).revoked_at)
    assert.equal(storedTokens.has(nextTokenHash), true)
    assert.equal(storedTokens.get(nextTokenHash).family_id, "family-123")
    assert.equal(storedTokens.get(nextTokenHash).expires_at, sessionExpiresAt)
    assert.equal(decodedAccessToken.exp - decodedAccessToken.iat, 10 * 60)
    await assert.rejects(authService.refreshSession(oldRefreshToken), { status: 401 })
    assert.ok(storedTokens.get(nextTokenHash).revoked_at)
  } finally {
    if (originals.jwtSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = originals.jwtSecret
    }
    sequelize.transaction = originals.transaction
    RefreshToken.findByPk = originals.findToken
    RefreshToken.create = originals.createToken
    RefreshToken.update = originals.updateToken
    User.findByPk = originals.findUser
  }
})
