const webPush = require("web-push")
const PushSubscription = require("../models/push-subscription.model")
const AppError = require("../utils/app-error")
const messages = require("../utils/messages")

function getVapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT

  if (!publicKey && !privateKey && !subject) return null
  if (!publicKey || !privateKey || !subject) {
    throw new AppError("VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT must be configured together", 500)
  }

  webPush.setVapidDetails(subject, publicKey, privateKey)
  return { publicKey }
}

function getPublicKey() {
  const config = getVapidConfig()
  if (!config) throw new AppError(messages.chat.pushNotConfigured, 503)
  return config.publicKey
}

function isAllowedPushEndpoint(endpoint) {
  let url
  try {
    url = new URL(endpoint)
  } catch {
    return false
  }

  const host = url.hostname.toLowerCase()
  const allowedHost = host === "fcm.googleapis.com"
    || host === "web.push.apple.com"
    || host.endsWith(".push.services.mozilla.com")
    || host.endsWith(".notify.windows.com")

  return url.protocol === "https:" && !url.port && allowedHost
}

async function saveSubscription(userId, subscription) {
  getPublicKey()
  if (!isAllowedPushEndpoint(subscription.endpoint)) {
    throw new AppError("Unsupported browser push service", 400)
  }

  await PushSubscription.upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
  })
}

async function removeSubscription(userId, endpoint) {
  await PushSubscription.destroy({ where: { user_id: userId, endpoint } })
}

async function sendToUser(userId, senderName) {
  const subscriptions = await PushSubscription.findAll({
    where: { user_id: userId },
    raw: true,
  })
  if (subscriptions.length === 0) return

  try {
    if (!getVapidConfig()) throw new AppError(messages.chat.pushNotConfigured, 503)
  } catch (error) {
    console.error("[web-push] Cannot send notification:", error.message)
    return
  }

  const payload = JSON.stringify({
    title: `New message from ${senderName}`,
    body: "Open Terminal to read your message.",
    url: "/chat",
  })

  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webPush.sendNotification({
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      }, payload)
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await PushSubscription.destroy({ where: { id: subscription.id } })
        return
      }
      console.error("[web-push] Delivery failed with status:", error.statusCode || "unknown")
    }
  }))
}

module.exports = {
  getPublicKey,
  removeSubscription,
  saveSubscription,
  sendToUser,
}
