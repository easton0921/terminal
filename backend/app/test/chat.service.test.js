const test = require("node:test")
const assert = require("node:assert/strict")
const { Op } = require("sequelize")
const ChatMessage = require("../models/chat-message.model")
const User = require("../models/user.model")
const chatService = require("../services/chat.service")

test("contact list includes verified users and their unread counts", async () => {
  const originalFindByPk = User.findByPk
  const originalFindAll = User.findAll
  const originalMessageFindAll = ChatMessage.findAll

  User.findByPk = async () => ({ id: "1", email_verified: true })
  User.findAll = async (options) => {
    assert.equal(options.where.email_verified, true)
    assert.equal(options.where.id[Op.ne], "1")
    return [
      { id: "2", name: "Ada Lovelace", role: "user" },
      { id: "3", name: "Grace Hopper", role: "admin" },
    ]
  }
  ChatMessage.findAll = async () => [
    { sender_id: "2", unread_count: "3" },
  ]

  try {
    const result = await chatService.listContacts("1")
    assert.equal(result.currentUserId, "1")
    assert.deepEqual(result.contacts.map((contact) => ({
      id: contact.id,
      unreadCount: contact.unreadCount,
      online: contact.online,
    })), [
      { id: "2", unreadCount: 3, online: false },
      { id: "3", unreadCount: 0, online: false },
    ])
  } finally {
    User.findByPk = originalFindByPk
    User.findAll = originalFindAll
    ChatMessage.findAll = originalMessageFindAll
  }
})

test("users cannot start a conversation with themselves", async () => {
  await assert.rejects(
    chatService.createMessage("4", "4", "hello"),
    { status: 400 },
  )
})

test("sending a message stores it with the authenticated sender and verified recipient", async () => {
  const originalUserFindByPk = User.findByPk
  const originalMessageCreate = ChatMessage.create
  const savedMessage = {
    id: "25",
    sender_id: "7",
    recipient_id: "8",
    content: "hello",
    read_at: null,
    created_at: new Date("2026-01-01T00:00:00.000Z"),
  }
  let savedValues

  User.findByPk = async (id) => {
    if (String(id) === "7") {
      return { id: "7", name: "Sender", email_verified: true }
    }
    return { id: "8", name: "Recipient", email_verified: true }
  }
  ChatMessage.create = async (values) => {
    savedValues = values
    return { get: () => savedMessage }
  }

  try {
    const result = await chatService.createMessage("7", "8", "hello")
    assert.deepEqual(savedValues, {
      sender_id: "7",
      recipient_id: "8",
      content: "hello",
    })
    assert.equal(result.message.id, "25")
    assert.equal(result.sender.name, "Sender")
    assert.equal(result.recipient.name, "Recipient")
  } finally {
    User.findByPk = originalUserFindByPk
    ChatMessage.create = originalMessageCreate
  }
})

test("conversation history is limited to the two participants and marks incoming messages read", async () => {
  const originalUserFindByPk = User.findByPk
  const originalMessageUpdate = ChatMessage.update
  const originalMessageFindAll = ChatMessage.findAll
  let updateOptions
  let queryOptions

  User.findByPk = async () => ({ id: "8", email_verified: true })
  ChatMessage.update = async (_values, options) => {
    updateOptions = options
  }
  ChatMessage.findAll = async (options) => {
    queryOptions = options
    return [{
      id: "20",
      sender_id: "8",
      recipient_id: "7",
      content: "hello",
      read_at: null,
      created_at: new Date("2026-01-01T00:00:00.000Z"),
    }]
  }

  try {
    const messages = await chatService.getConversation("7", "8")
    assert.equal(updateOptions.where.sender_id, "8")
    assert.equal(updateOptions.where.recipient_id, "7")
    assert.equal(queryOptions.limit, 100)
    assert.equal(messages[0].senderId, "8")
    assert.equal(messages[0].content, "hello")
  } finally {
    User.findByPk = originalUserFindByPk
    ChatMessage.update = originalMessageUpdate
    ChatMessage.findAll = originalMessageFindAll
  }
})
