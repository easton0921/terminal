const jwt = require("jsonwebtoken")
const authService = require("../services/auth.service")
const sendApiResponse = require("../utils/api-response")
const messages = require("../utils/messages")
const ROLES = require("../utils/roles")
const { ACCESS_COOKIE_NAME, getCookie } = require("../utils/auth-cookies")

function authenticate(req, res, next) {
  const token = getCookie(req, ACCESS_COOKIE_NAME)
  if (!token) {
    return sendApiResponse(res, {
      statusCode: 401,
      message: messages.authentication.required,
    })
  }

  try {
    const payload = jwt.verify(token, authService.getJwtSecret())
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role || ROLES.USER,
    }
    next()
  } catch (error) {
    return sendApiResponse(res, {
      statusCode: 401,
      message: messages.authentication.invalidToken,
    })
  }
}

module.exports = authenticate
