const jwt = require("jsonwebtoken")
const { Server } = require("socket.io")
const User = require("../models/user.model")
const authService = require("../services/auth.service")
const { ACCESS_COOKIE_NAME } = require("../utils/auth-cookies")

const SOCKET_PATH = "/api/socket.io"
const onlineUsers = new Map()
let chatSocket

function userRoom(userId) {
  return `user:${userId}`
}

function getOnlineUserIds() {
  return [...onlineUsers.keys()]
}

function getChatSocket() {
  return chatSocket
}

function getCookieValue(header, cookieName) {
  for (const part of (header || "").split(";")) {
    const separator = part.indexOf("=")
    if (separator < 0 || part.slice(0, separator).trim() !== cookieName) continue

    try {
      return decodeURIComponent(part.slice(separator + 1).trim())
    } catch {
      return null
    }
  }
  return null
}

function authenticationError() {
  const error = new Error("Chat authentication required")
  error.data = { code: "AUTH_REQUIRED" }
  return error
}

function unverifiedAccountError() {
  const error = new Error("Verify your email before using chat")
  error.data = { code: "EMAIL_UNVERIFIED" }
  return error
}

async function authenticateSocket(socket, next) {
  const token = getCookieValue(socket.handshake.headers.cookie, ACCESS_COOKIE_NAME)
  if (!token) return next(authenticationError())

  let payload
  try {
    payload = jwt.verify(token, authService.getJwtSecret())
  } catch {
    return next(authenticationError())
  }

  try {
    const user = await User.findByPk(payload.sub, {
      attributes: ["id", "name", "role", "email_verified"],
      raw: true,
    })
    if (!user) return next(authenticationError())
    if (!user.email_verified) return next(unverifiedAccountError())

    socket.data.user = {
      id: String(user.id),
      name: user.name,
      role: user.role,
    }
    socket.data.tokenExpiresAt = payload.exp * 1000
    next()
  } catch (error) {
    console.error("Chat socket authentication failed:", error)
    next(new Error("Chat service is temporarily unavailable"))
  }
}

function attachChatSocket(server) {
  const configuredOrigins = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
  const origin = configuredOrigins.length
    ? configuredOrigins
    : ["development", "test"].includes(process.env.NODE_ENV)

  chatSocket = new Server(server, {
    path: SOCKET_PATH,
    cors: { origin, credentials: true },
    maxHttpBufferSize: 16 * 1024,
  })
  chatSocket.use(authenticateSocket)

  chatSocket.on("connection", (socket) => {
    const { id } = socket.data.user
    const connectionCount = onlineUsers.get(id) || 0
    onlineUsers.set(id, connectionCount + 1)
    socket.join(userRoom(id))

    if (connectionCount === 0) {
      chatSocket.emit("presence:update", { userId: id, online: true })
    }

    const expiresIn = Math.max(0, socket.data.tokenExpiresAt - Date.now())
    const expiryTimer = setTimeout(() => socket.disconnect(true), expiresIn)

    socket.on("disconnect", () => {
      clearTimeout(expiryTimer)
      const remainingConnections = (onlineUsers.get(id) || 1) - 1
      if (remainingConnections > 0) {
        onlineUsers.set(id, remainingConnections)
        return
      }

      onlineUsers.delete(id)
      chatSocket.emit("presence:update", { userId: id, online: false })
    })
  })

  return chatSocket
}

module.exports = {
  SOCKET_PATH,
  attachChatSocket,
  getChatSocket,
  getOnlineUserIds,
  userRoom,
}
