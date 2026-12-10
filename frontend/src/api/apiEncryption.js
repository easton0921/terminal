const ENCODER = new TextEncoder()
const VITE_API_ENCRYPTION_KEY = import.meta.env.VITE_API_ENCRYPTION_KEY
let keyMaterialPromise

function decodeBase64(value) {
  if (
    typeof value !== "string" ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
  ) {
    throw new Error("VITE_API_ENCRYPTION_KEY must be a base64-encoded 32-byte key")
  }

  const decoded = Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
  if (encodeBase64(decoded) !== value) {
    throw new Error("Value must be canonical base64")
  }
  return decoded
}

function encodeBase64(value) {
  let binary = ""
  for (let offset = 0; offset < value.length; offset += 0x8000) {
    binary += String.fromCharCode(...value.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

async function getKeyMaterial() {
  if (!VITE_API_ENCRYPTION_KEY) return null
  if (!keyMaterialPromise) {
    keyMaterialPromise = (async () => {
      if (!globalThis.crypto?.subtle) {
        throw new Error("Encrypted API transport requires a secure browser context")
      }

      const masterKeyBytes = decodeBase64(VITE_API_ENCRYPTION_KEY)
      if (masterKeyBytes.length !== 32) {
        throw new Error("VITE_API_ENCRYPTION_KEY must decode to exactly 32 bytes")
      }

      const masterKey = await crypto.subtle.importKey(
        "raw",
        masterKeyBytes,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      )
      const [encryptionKeyBytes, authenticationKeyBytes] = await Promise.all([
        crypto.subtle.sign(
          "HMAC",
          masterKey,
          ENCODER.encode("terminal/api-encryption/aes-256-cbc/v1"),
        ),
        crypto.subtle.sign(
          "HMAC",
          masterKey,
          ENCODER.encode("terminal/api-encryption/hmac-sha256/v1"),
        ),
      ])

      const [encryptionKey, authenticationKey] = await Promise.all([
        crypto.subtle.importKey("raw", encryptionKeyBytes, "AES-CBC", false, ["encrypt", "decrypt"]),
        crypto.subtle.importKey(
          "raw",
          authenticationKeyBytes,
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign", "verify"],
        ),
      ])

      return { encryptionKey, authenticationKey }
    })()
  }
  return keyMaterialPromise
}

async function createEnvelope(value, direction, keyMaterial) {
  const iv = crypto.getRandomValues(new Uint8Array(16))
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-CBC", iv },
    keyMaterial.encryptionKey,
    ENCODER.encode(JSON.stringify(value)),
  )
  const envelope = {
    version: 1,
    iv: encodeBase64(iv),
    ciphertext: encodeBase64(new Uint8Array(ciphertext)),
  }
  const tag = await crypto.subtle.sign(
    "HMAC",
    keyMaterial.authenticationKey,
    ENCODER.encode(`v1:${direction}:${envelope.iv}:${envelope.ciphertext}`),
  )
  envelope.tag = encodeBase64(new Uint8Array(tag))
  return envelope
}

async function openEnvelope(envelope, direction, keyMaterial) {
  if (
    !envelope ||
    typeof envelope !== "object" ||
    Array.isArray(envelope) ||
    envelope.version !== 1 ||
    Object.keys(envelope).length !== 4 ||
    !["version", "iv", "ciphertext", "tag"].every((key) =>
      Object.prototype.hasOwnProperty.call(envelope, key),
    )
  ) {
    throw new Error("The API returned an invalid encrypted response")
  }

  let iv
  let ciphertext
  let tag
  try {
    iv = decodeBase64(envelope.iv)
    ciphertext = decodeBase64(envelope.ciphertext)
    tag = decodeBase64(envelope.tag)
  } catch {
    throw new Error("The API returned an invalid encrypted response")
  }

  const isAuthentic = await crypto.subtle.verify(
    "HMAC",
    keyMaterial.authenticationKey,
    tag,
    ENCODER.encode(`v1:${direction}:${envelope.iv}:${envelope.ciphertext}`),
  )
  if (!isAuthentic || iv.length !== 16 || ciphertext.length === 0 || ciphertext.length % 16 !== 0) {
    throw new Error("The API response failed encryption integrity verification")
  }

  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-CBC", iv },
      keyMaterial.encryptionKey,
      ciphertext,
    )
    return JSON.parse(new TextDecoder().decode(plaintext))
  } catch {
    throw new Error("The API returned an invalid encrypted response")
  }
}

export async function encryptApiRequest(value) {
  const keyMaterial = await getKeyMaterial()
  if (!keyMaterial) return value
  return createEnvelope(value, "request", keyMaterial)
}

export async function decryptApiResponse(envelope) {
  const keyMaterial = await getKeyMaterial()
  if (!keyMaterial) {
    throw new Error("Set VITE_API_ENCRYPTION_KEY to decrypt the API response")
  }
  return openEnvelope(envelope, "response", keyMaterial)
}
