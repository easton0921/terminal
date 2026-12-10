const pushService = require("../services/push.service")
const sendApiResponse = require("../utils/api-response")

function getPublicKey(req, res, next) {
  try {
    sendApiResponse(res, { data: { publicKey: pushService.getPublicKey() } })
  } catch (error) {
    next(error)
  }
}

async function saveSubscription(req, res, next) {
  try {
    await pushService.saveSubscription(req.user.id, req.body)
    sendApiResponse(res, { message: "Browser notifications enabled" })
  } catch (error) {
    next(error)
  }
}

async function removeSubscription(req, res, next) {
  try {
    await pushService.removeSubscription(req.user.id, req.body.endpoint)
    sendApiResponse(res, { message: "Browser notifications disabled" })
  } catch (error) {
    next(error)
  }
}

module.exports = { getPublicKey, removeSubscription, saveSubscription }
