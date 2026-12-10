import axios from "axios"
import { decryptApiResponse, encryptApiRequest } from "./apiEncryption"

const BODY_METHODS = new Set(["post", "put", "patch", "delete"])
const ENCRYPTED_RESPONSE_HEADER = "aes-256-cbc+hmac-sha256"
const apiEncryptionEnabled = Boolean(import.meta.env.VITE_API_ENCRYPTION_KEY)
let refreshRequest = null

const httpClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
})

httpClient.interceptors.request.use(async (config) => {
  const hasQueryParams = config.params && Object.keys(config.params).length > 0
  if (apiEncryptionEnabled && hasQueryParams) {
    throw new Error("Query parameters are not accepted by the encrypted API")
  }

  if (
    BODY_METHODS.has(config.method?.toLowerCase()) &&
    config.data !== undefined &&
    !config._encryptedPayload
  ) {
    config.data = await encryptApiRequest(config.data)
    config._encryptedPayload = true
  }

  return config
})

function toRequestError(error) {
  const message = error.response?.data?.message
    || error.response?.data?.error
    || (error.request
      ? "Could not reach the API. Make sure both the frontend and backend are running."
      : error.message)
  const requestError = new Error(message)
  requestError.status = error.response?.status
  return requestError
}

function refreshSession() {
  if (!refreshRequest) {
    refreshRequest = httpClient.post("/auth/refresh", {})
      .finally(() => {
        refreshRequest = null
      })
  }
  return refreshRequest
}

function canRefresh(error) {
  const config = error.config
  const url = config?.url || ""
  const isAuthRequest = url.startsWith("/auth/")
  const isExcludedRequest = [
    "/auth/login",
    "/auth/logout",
    "/auth/refresh",
  ].some((path) => url.endsWith(path))

  return (
    error.response?.status === 401 &&
    config &&
    !config._retry &&
    !isExcludedRequest &&
    (!isAuthRequest || url.endsWith("/auth/change-password"))
  )
}

async function handleRequestError(error) {
  if (error.response?.headers?.["x-encrypted-response"] === ENCRYPTED_RESPONSE_HEADER) {
    error.response.data = await decryptApiResponse(error.response.data)
  }

  if (canRefresh(error)) {
    error.config._retry = true
    try {
      await refreshSession()
    } catch {
      return Promise.reject(toRequestError(error))
    }
    return httpClient(error.config)
  }

  return Promise.reject(toRequestError(error))
}

async function handleResponse(response) {
  if (response.headers["x-encrypted-response"] === ENCRYPTED_RESPONSE_HEADER) {
    response.data = await decryptApiResponse(response.data)
  }
  return response.data
}

httpClient.interceptors.response.use(handleResponse, handleRequestError)

export default httpClient
