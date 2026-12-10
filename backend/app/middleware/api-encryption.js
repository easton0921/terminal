const crypto = require("crypto")
const sendApiResponse = require("../utils/api-response")

const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const ENVELOPE_KEYS = ["version", "iv", "ciphertext", "tag"]
const RESPONSE_HEADER = "aes-256-cbc+hmac-sha256"

function getKeyMaterial() {
  const configuredKey = process.env.API_ENCRYPTION_KEY
  if (!configuredKey) return null

  let masterKey
  if (/^[\da-f]{64}$/i.test(configuredKey)) {
    masterKey = Buffer.from(configuredKey, "hex")
  } else {
    masterKey = Buffer.from(configuredKey, "base64")
    if (masterKey.toString("base64") !== configuredKey) {
      throw new Error("API_ENCRYPTION_KEY must be 32 bytes encoded as base64 or 64 hex characters")
    }
  }

  if (masterKey.length !== 32) {
    throw new Error("API_ENCRYPTION_KEY must decode to exactly 32 bytes")
  }

  return {
    encryptionKey: crypto.createHmac("sha256", masterKey)
      .update("terminal/api-encryption/aes-256-cbc/v1")
      .digest(),
    authenticationKey: crypto.createHmac("sha256", masterKey)
      .update("terminal/api-encryption/hmac-sha256/v1")
      .digest(),
  }
}

function calculateTag(envelope, direction, authenticationKey) {
  return crypto.createHmac("sha256", authenticationKey)
    .update(`v1:${direction}:${envelope.iv}:${envelope.ciphertext}`)
    .digest()
}

function decodeBase64(value) {
  if (
    typeof value !== "string" ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
  ) {
    return null
  }

  const decoded = Buffer.from(value, "base64")
  return decoded.toString("base64") === value ? decoded : null
}

function encrypt(value, direction, keyMaterial) {
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv("aes-256-cbc", keyMaterial.encryptionKey, iv)
  const plaintext = JSON.stringify(value === undefined ? null : value)
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ])
  const envelope = {
    version: 1,
    iv: iv.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  }

  envelope.tag = calculateTag(envelope, direction, keyMaterial.authenticationKey)
    .toString("base64")
  return envelope
}

function getPayloadFields(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return []
  return Object.keys(value).slice(0, 20)
}

function logEncryption(direction, req, value, status) {
  if (process.env.NODE_ENV !== "development" || process.env.API_ENCRYPTION_LOGS !== "true") {
    return
  }

  console.info(`[api-encryption] ${direction}`, {
    method: req.method,
    status,
    fields: getPayloadFields(value),
  })
}

function decrypt(envelope, keyMaterial) {
  if (
    !envelope ||
    typeof envelope !== "object" ||
    Array.isArray(envelope) ||
    envelope.version !== 1 ||
    Object.keys(envelope).length !== ENVELOPE_KEYS.length ||
    !ENVELOPE_KEYS.every((key) => Object.prototype.hasOwnProperty.call(envelope, key))
  ) {
    throw new Error("Invalid encrypted request")
  }

  const iv = decodeBase64(envelope.iv)
  const ciphertext = decodeBase64(envelope.ciphertext)
  const receivedTag = decodeBase64(envelope.tag)
  if (
    !iv ||
    iv.length !== 16 ||
    !ciphertext ||
    ciphertext.length === 0 ||
    ciphertext.length % 16 !== 0 ||
    !receivedTag ||
    receivedTag.length !== 32
  ) {                                                                 
    throw new Error("Invalid encrypted request")
  }

  const expectedTag = calculateTag(envelope, "request", keyMaterial.authenticationKey)
  if (!crypto.timingSafeEqual(receivedTag, expectedTag)) {
    throw new Error("Invalid encrypted request")
  }

  const decipher = crypto.createDecipheriv("aes-256-cbc", keyMaterial.encryptionKey, iv)
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8")
  return JSON.parse(plaintext)
}

function apiEncryption(req, res, next) {
  let keyMaterial
  try {
    keyMaterial = getKeyMaterial()
  } catch (error) {
    return next(error)
  }

  if (!keyMaterial) return next()

  const sendJson = res.json.bind(res)
  res.json = (body) => {
    res.set("Cache-Control", "no-store")
    res.set("X-Encrypted-Response", RESPONSE_HEADER)
    const encryptedBody = encrypt(body, "response", keyMaterial)
    logEncryption("response encrypted", req, body, res.statusCode)
    return sendJson(encryptedBody)
  }

  if (Object.keys(req.query).length > 0) {
    return sendApiResponse(res, {
      statusCode: 400,
      message: "Query parameters are not accepted by the encrypted API",
    })
  }

  const hasRequestBody = req.body !== undefined
  if (!BODY_METHODS.has(req.method) && !hasRequestBody) {
    return next()
  }

  try {
    req.body = decrypt(req.body, keyMaterial)
    logEncryption("request decrypted", req, req.body, undefined)
    next()
  } catch {
    return sendApiResponse(res, {
      statusCode: 400,
      message: "A valid encrypted request body is required",
    })
  }
}

module.exports = apiEncryption
