const express = require("express")
const authRoutes = require("./auth.routes")
const chatRoutes = require("./chat.routes")
const notificationRoutes = require("./notification.routes")
const userRoutes = require("./user.routes")

const router = express.Router()

router.use("/auth", authRoutes)
router.use("/chat", chatRoutes)
router.use("/notifications", notificationRoutes)
router.use("/users", userRoutes)

module.exports = router
