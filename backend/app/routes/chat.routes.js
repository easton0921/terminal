const express = require("express")
const chatController = require("../controllers/chat.controller")
const authenticate = require("../middleware/authenticate")
const validate = require("../middleware/validate")
const { contactParamsSchema, sendMessageSchema } = require("../validators/chat.validation")

const router = express.Router()

router.use(authenticate)
router.get("/contacts", chatController.getContacts)
router.get("/:contactId/messages", validate(contactParamsSchema, "params"), chatController.getConversation)
router.post("/:contactId/messages", validate(contactParamsSchema, "params"), validate(sendMessageSchema), chatController.sendMessage)

module.exports = router
