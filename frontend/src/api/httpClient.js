import axios from "axios"

let accessToken = null

const httpClient = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
})

httpClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }

  return config
})

httpClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.error
      || error.response?.data?.message
      || (error.request
        ? "Could not reach the API. Make sure both the frontend and backend are running."
        : error.message)
    const requestError = new Error(message)
    requestError.status = error.response?.status
    return Promise.reject(requestError)
  },
)

export function setAccessToken(token) {
  accessToken = token || null
}

export default httpClient
