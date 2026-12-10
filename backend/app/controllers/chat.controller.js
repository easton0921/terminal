const chatService = require("../services/chat.service")
const pushService = require("../services/push.service")
const sendApiResponse = require("../utils/api-response")
const { getChatSocket, userRoom } = require("../realtime/chat-socket")

async function getContacts(req, res, next) {
  try {
    sendApiResponse(res, { data: await chatService.listContacts(req.user.id) })
  } catch (error) {
    next(error)
  }
}

async function getConversation(req, res, next) {
  try {
    const contactId = req.params.contactId
    const messages = await chatService.getConversation(req.user.id, contactId)
    const socket = getChatSocket()
    if (socket) {
      socket.to(userRoom(req.user.id)).emit("chat:read", { contactId })
    }
    sendApiResponse(res, { data: messages })
  } catch (error) {
    next(error)
  }
}

async function sendMessage(req, res, next) {
  try {
    const result = await chatService.createMessage(
      req.user.id,
      req.params.contactId,
      req.body.content,
    )
    const socket = getChatSocket()
    if (socket) {
      socket.to(userRoom(result.sender.id)).emit("chat:message", result.message)
      socket.to(userRoom(result.recipient.id)).emit("chat:message", result.message)
      socket.to(userRoom(result.recipient.id)).emit("notification:new", {
        senderId: result.sender.id,
        senderName: result.sender.name,
        messageId: result.message.id,
      })
    }

    sendApiResponse(res, { statusCode: 201, data: result.message })
    pushService.sendToUser(result.recipient.id, result.sender.name)
      .catch((error) => {
        console.error("[web-push] Notification delivery failed with status:", error.statusCode || "unknown")
      })
  } catch (error) {
    next(error)
  }
}

module.exports = { getContacts, getConversation, sendMessage }
