const test = require("node:test")
const assert = require("node:assert/strict")
const {
  contactParamsSchema,
  pushSubscriptionSchema,
  sendMessageSchema,
} = require("../validators/chat.validation")

test("chat messages are trimmed and limited to 4000 characters", () => {
  const { error, value } = sendMessageSchema.validate({ content: "  hello  " })

  assert.equal(error, undefined)
  assert.equal(value.content, "hello")
  assert.ok(sendMessageSchema.validate({ content: " " }).error)
  assert.ok(sendMessageSchema.validate({ content: "a".repeat(4001) }).error)
  assert.ok(sendMessageSchema.validate({ content: "hello", admin: true }).error)
})

test("chat contact ids must fit a positive database id", () => {
  assert.equal(contactParamsSchema.validate({ contactId: "12" }).error, undefined)
  assert.ok(contactParamsSchema.validate({ contactId: "0" }).error)
  assert.ok(contactParamsSchema.validate({ contactId: "9223372036854775808" }).error)
})

test("push subscriptions require an HTTPS endpoint and browser keys", () => {
  const subscription = {
    endpoint: "https://fcm.googleapis.com/fcm/send/example",
    keys: { p256dh: "public-key", auth: "auth-key" },
    expirationTime: null,
  }
  assert.equal(pushSubscriptionSchema.validate(subscription).error, undefined)
  assert.ok(pushSubscriptionSchema.validate({
    ...subscription,
    endpoint: "http://localhost/push",
  }).error)
})
