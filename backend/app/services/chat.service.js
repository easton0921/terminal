const { Op, col, fn } = require("sequelize")
const ChatMessage = require("../models/chat-message.model")
const User = require("../models/user.model")
const AppError = require("../utils/app-error")
const messages = require("../utils/messages")
const { getOnlineUserIds } = require("../realtime/chat-socket")

function toPublicMessage(message) {
  return {
    id: String(message.id),
    senderId: String(message.sender_id),
    recipientId: String(message.recipient_id),
    content: message.content,
    readAt: message.read_at,
    createdAt: message.created_at,
  }
}

async function getVerifiedContact(contactId) {
  const contact = await User.findByPk(contactId, {
    attributes: ["id", "name", "role", "email_verified"],
    raw: true,
  })

  if (!contact || !contact.email_verified) {
    throw new AppError(messages.chat.contactNotFound, 404)
  }
  return contact
}

async function getVerifiedUser(userId) {
  const user = await User.findByPk(userId, {
    attributes: ["id", "email_verified"],
    raw: true,
  })
  if (!user || !user.email_verified) {
    throw new AppError(messages.auth.emailNotVerified, 403)
  }
  return user
}

async function listContacts(userId) {
  await getVerifiedUser(userId)
  const users = await User.findAll({
    where: {
      id: { [Op.ne]: userId },
      email_verified: true,
    },
    attributes: ["id", "name", "role"],
    order: [["name", "ASC"]],
    raw: true,
  })

  const unreadRows = await ChatMessage.findAll({
    attributes: ["sender_id", [fn("COUNT", col("id")), "unread_count"]],
    where: { recipient_id: userId, read_at: null },
    group: ["sender_id"],
    raw: true,
  })
  const unreadByUser = new Map(unreadRows.map((row) => [String(row.sender_id), Number(row.unread_count)]))
  const onlineUsers = new Set(getOnlineUserIds())

  return {
    currentUserId: String(userId),
    contacts: users.map((user) => ({
      id: String(user.id),
      name: user.name,
      role: user.role,
      online: onlineUsers.has(String(user.id)),
      unreadCount: unreadByUser.get(String(user.id)) || 0,
    })),
  }
}

async function getConversation(userId, contactId) {
  if (String(userId) === String(contactId)) {
    throw new AppError(messages.chat.cannotMessageSelf, 400)
  }
  await getVerifiedUser(userId)
  await getVerifiedContact(contactId)

  const conversationWhere = {
    [Op.or]: [
      { sender_id: userId, recipient_id: contactId },
      { sender_id: contactId, recipient_id: userId },
    ],
  }
  const now = new Date()

  await ChatMessage.update(
    { read_at: now },
    {
      where: {
        sender_id: contactId,
        recipient_id: userId,
        read_at: null,
      },
    },
  )

  const messages = await ChatMessage.findAll({
    where: conversationWhere,
    order: [["created_at", "DESC"], ["id", "DESC"]],
    limit: 100,
    raw: true,
  })

  return messages.reverse().map(toPublicMessage)
}

async function createMessage(senderId, recipientId, content) {
  if (String(senderId) === String(recipientId)) {
    throw new AppError(messages.chat.cannotMessageSelf, 400)
  }

  const [sender, recipient] = await Promise.all([
    User.findByPk(senderId, {
      attributes: ["id", "name", "email_verified"],
      raw: true,
    }),
    getVerifiedContact(recipientId),
  ])
  if (!sender || !sender.email_verified) {
    throw new AppError(messages.authentication.invalidToken, 401)
  }

  const message = await ChatMessage.create({
    sender_id: sender.id,
    recipient_id: recipient.id,
    content,
  })

  return {
    message: toPublicMessage(message.get({ plain: true })),
    sender: { id: String(sender.id), name: sender.name },
    recipient: { id: String(recipient.id), name: recipient.name },
  }
}

module.exports = { createMessage, getConversation, listContacts }
