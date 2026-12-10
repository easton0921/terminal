const express = require("express")
const notificationController = require("../controllers/notification.controller")
const authenticate = require("../middleware/authenticate")
const validate = require("../middleware/validate")
const {
  pushSubscriptionSchema,
  removePushSubscriptionSchema,
} = require("../validators/chat.validation")

const router = express.Router()

router.use(authenticate)
router.get("/vapid-public-key", notificationController.getPublicKey)
router.post("/subscriptions", validate(pushSubscriptionSchema), notificationController.saveSubscription)
router.delete("/subscriptions", validate(removePushSubscriptionSchema), notificationController.removeSubscription)

module.exports = router
