const test = require("node:test")
const assert = require("node:assert/strict")
const crypto = require("crypto")
const express = require("express")
const apiEncryption = require("../middleware/api-encryption")
const sendApiResponse = require("../utils/api-response")

const TEST_KEY = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64")

function getKeyMaterial() {
  const masterKey = Buffer.from(TEST_KEY, "base64")
  return {
    encryptionKey: crypto.createHmac("sha256", masterKey)
      .update("terminal/api-encryption/aes-256-cbc/v1")
      .digest(),
    authenticationKey: crypto.createHmac("sha256", masterKey)
      .update("terminal/api-encryption/hmac-sha256/v1")
      .digest(),
  }
}

function makeEnvelope(value, direction) {
  const keyMaterial = getKeyMaterial()
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv("aes-256-cbc", keyMaterial.encryptionKey, iv)
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]).toString("base64")
  const envelope = { version: 1, iv: iv.toString("base64"), ciphertext }
  envelope.tag = crypto.createHmac("sha256", keyMaterial.authenticationKey)
    .update(`v1:${direction}:${envelope.iv}:${envelope.ciphertext}`)
    .digest("base64")
  return envelope
}

function openEnvelope(envelope, direction) {
  const keyMaterial = getKeyMaterial()
  const expectedTag = crypto.createHmac("sha256", keyMaterial.authenticationKey)
    .update(`v1:${direction}:${envelope.iv}:${envelope.ciphertext}`)
    .digest()
  const receivedTag = Buffer.from(envelope.tag, "base64")
  assert.equal(crypto.timingSafeEqual(receivedTag, expectedTag), true)

  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    keyMaterial.encryptionKey,
    Buffer.from(envelope.iv, "base64"),
  )
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8")
  return JSON.parse(plaintext)
}

async function withEncryptedServer(run, { enableLogs = false } = {}) {
  const previousKey = process.env.API_ENCRYPTION_KEY
  const previousNodeEnv = process.env.NODE_ENV
  const previousLogFlag = process.env.API_ENCRYPTION_LOGS
  process.env.API_ENCRYPTION_KEY = TEST_KEY
  if (enableLogs) {
    process.env.NODE_ENV = "development"
    process.env.API_ENCRYPTION_LOGS = "true"
  }
  const app = express()
  app.use(express.json())
  app.use(apiEncryption)
  app.post("/echo", (req, res) => sendApiResponse(res, {
    message: "Request received",
    data: { received: req.body },
  }))
  const server = app.listen(0)

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    if (previousKey === undefined) {
      delete process.env.API_ENCRYPTION_KEY
    } else {
      process.env.API_ENCRYPTION_KEY = previousKey
    }
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previousNodeEnv
    }
    if (previousLogFlag === undefined) {
      delete process.env.API_ENCRYPTION_LOGS
    } else {
      process.env.API_ENCRYPTION_LOGS = previousLogFlag
    }
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

test("encrypted API middleware decrypts requests and encrypts JSON responses", async () => {
  await withEncryptedServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(makeEnvelope({ message: "hello" }, "request")),
    })
    const envelope = await response.json()

    assert.equal(response.status, 200)
    assert.equal(response.headers.get("x-encrypted-response"), "aes-256-cbc+hmac-sha256")
    assert.deepEqual(openEnvelope(envelope, "response"), {
      statusCode: 200,
      message: "Request received",
      data: { received: { message: "hello" } },
    })
  })
})

test("encrypted API middleware rejects plaintext request bodies", async () => {
  await withEncryptedServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "plaintext" }),
    })
    const envelope = await response.json()

    assert.equal(response.status, 400)
    assert.deepEqual(openEnvelope(envelope, "response"), {
      statusCode: 400,
      message: "A valid encrypted request body is required",
      data: null,
    })
  })
})

test("encrypted API middleware rejects tampered request envelopes", async () => {
  await withEncryptedServer(async (baseUrl) => {
    const envelope = makeEnvelope({ message: "hello" }, "request")
    envelope.ciphertext = makeEnvelope({ message: "changed" }, "request").ciphertext
    const response = await fetch(`${baseUrl}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(envelope),
    })

    assert.equal(response.status, 400)
  })
})

test("local encryption logs include field names but never payload values", async () => {
  await withEncryptedServer(async (baseUrl) => {
    const originalInfo = console.info
    const logs = []
    console.info = (...args) => logs.push(args)

    try {
      await fetch(`${baseUrl}/echo`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(makeEnvelope({
          email: "private@example.com",
          password: "do-not-log-this",
        }, "request")),
      })
    } finally {
      console.info = originalInfo
    }

    const serializedLogs = JSON.stringify(logs)
    assert.match(serializedLogs, /email/)
    assert.match(serializedLogs, /password/)
    assert.doesNotMatch(serializedLogs, /private@example\.com|do-not-log-this/)
  }, { enableLogs: true })
})
