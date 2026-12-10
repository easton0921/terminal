const path = require("path")
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") })

const http = require("node:http")
const express = require("express")
const cors = require("cors")
const morgan = require("morgan")
const apiRoutes = require("./app/routes")
const sequelize = require("./app/config/database")
const authService = require("./app/services/auth.service")
const sendApiResponse = require("./app/utils/api-response")
const messages = require("./app/utils/messages")
const seedAdmin = require("./app/seed/admin.seed")
const apiEncryption = require("./app/middleware/api-encryption")
const { attachChatSocket } = require("./app/realtime/chat-socket")

// Schema synchronization stays out of normal server startup.
const app = express()

const configuredCorsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)
const corsOrigin = configuredCorsOrigins.length
  ? configuredCorsOrigins
  : ["development", "test"].includes(process.env.NODE_ENV)

app.use(cors({ origin: corsOrigin, credentials: true }))
app.use(
  morgan("combined", {
    skip: (req) => req.originalUrl.startsWith("/api/auth/verify-email/"),
  }),
)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(express.static(path.join(__dirname, "app", "public")))

app.use("/api", apiEncryption)
app.use("/api", apiRoutes)

app.use((req, res) => {
  sendApiResponse(res, {
    statusCode: 404,
    message: messages.common.routeNotFound,
  })
})

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error)
  }

  const status = Number(error.status) || 500
  if (status >= 500) {
    console.error(error)
  }

  sendApiResponse(res, {
    statusCode: status,
    message: status >= 500 ? messages.common.internalServerError : error.message,
  })
})

if (require.main === module) {
  async function startServer() {
    try {
      authService.getJwtSecret()
      await sequelize.authenticate()
      if (process.env.DATABASE_SYNC_ALTER === "true") {
        await sequelize.sync({ alter: true })
      }
      const adminSeedStatus = await seedAdmin()
      if (adminSeedStatus === "created") {
        console.log("✅ Admin account created successfully.")
      } else if (adminSeedStatus === "existing") {
        console.log("ℹ️ Admin account already exists.")
      }
    } catch (error) {
      console.error("❌ Application startup failed:", error)
      process.exitCode = 1
      return
    }

    console.log("✅ Database connected successfully.")

    const port = Number(process.env.PORT) || 3000
    const server = http.createServer(app)
    attachChatSocket(server)
    server.listen(port, () => {
      console.log(`🚀 Server listening on port ${port}`)
    })
  }

  startServer()
}

module.exports = app
