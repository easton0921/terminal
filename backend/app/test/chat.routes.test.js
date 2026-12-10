const test = require("node:test")
const assert = require("node:assert/strict")

process.env.API_ENCRYPTION_KEY = ""
process.env.JWT_SECRET = "test-jwt-secret-that-is-at-least-32-bytes"

const app = require("../../app")
const authService = require("../services/auth.service")
const chatService = require("../services/chat.service")
const pushService = require("../services/push.service")
const ROLES = require("../utils/roles")

test("chat contact list requires a valid sign-in cookie", async () => {
  const originalListContacts = chatService.listContacts
  let receivedUserId
  chatService.listContacts = async (userId) => {
    receivedUserId = userId
    return { currentUserId: userId, contacts: [] }
  }
  const server = app.listen(0)

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })
    const url = `http://127.0.0.1:${server.address().port}/api/chat/contacts`
    const unauthorized = await fetch(url)
    const token = authService.createAccessToken({
      id: 12,
      email: "chat-user@example.com",
      role: ROLES.USER,
    })
    const authorized = await fetch(url, {
      headers: { cookie: `access_token=${encodeURIComponent(token)}` },
    })
    const body = await authorized.json()

    assert.equal(unauthorized.status, 401)
    assert.equal(authorized.status, 200)
    assert.equal(receivedUserId, "12")
    assert.equal(body.data.currentUserId, "12")
    assert.deepEqual(body.data.contacts, [])
  } finally {
    chatService.listContacts = originalListContacts
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test("authenticated users can send validated messages to another contact", async () => {
  const originalCreateMessage = chatService.createMessage
  const originalSendToUser = pushService.sendToUser
  let receivedMessage

  chatService.createMessage = async (senderId, recipientId, content) => {
    receivedMessage = { senderId, recipientId, content }
    return {
      sender: { id: senderId, name: "Chat User" },
      recipient: { id: recipientId, name: "Other User" },
      message: {
        id: "91",
        senderId,
        recipientId,
        content,
        readAt: null,
        createdAt: "2025-01-01T00:00:00.000Z",
      },
    }
  }
  pushService.sendToUser = async () => {}

  const server = app.listen(0)
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve)
      server.once("error", reject)
    })

    const token = authService.createAccessToken({
      id: 12,
      email: "chat-user@example.com",
      role: ROLES.USER,
    })
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/chat/23/messages`,
      {
        method: "POST",
        headers: {
          cookie: `access_token=${encodeURIComponent(token)}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ content: "  Hello there  " }),
      },
    )
    const body = await response.json()

    assert.equal(response.status, 201)
    assert.deepEqual(receivedMessage, {
      senderId: "12",
      recipientId: "23",
      content: "Hello there",
    })
    assert.equal(body.data.content, "Hello there")
  } finally {
    chatService.createMessage = originalCreateMessage
    pushService.sendToUser = originalSendToUser
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})
