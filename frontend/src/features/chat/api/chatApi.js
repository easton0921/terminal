import httpClient from "../../../api/httpClient"

export async function getChatContacts() {
  return httpClient.get("/chat/contacts")
}

export async function getChatMessages(contactId) {
  return httpClient.get(`/chat/${contactId}/messages`)
}

export async function sendChatMessage(contactId, content) {
  return httpClient.post(`/chat/${contactId}/messages`, { content })
}

export async function getPushPublicKey() {
  return httpClient.get("/notifications/vapid-public-key")
}

export async function savePushSubscription(subscription) {
  return httpClient.post("/notifications/subscriptions", subscription)
}

export async function removePushSubscription(endpoint) {
  return httpClient.delete("/notifications/subscriptions", { data: { endpoint } })
}
