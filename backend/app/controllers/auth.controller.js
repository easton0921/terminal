const authService = require("../services/auth.service")
const AppError = require("../utils/app-error")
const sendApiResponse = require("../utils/api-response")
const messages = require("../utils/messages")
const {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  getCookie,
  setAuthCookies,
} = require("../utils/auth-cookies")

const verificationLinkNotFoundPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Verification link not found</title>
  </head>
  <body style="font-family:Arial,sans-serif;max-width:600px;margin:80px auto;padding:24px;color:#1f2937;">
    <h1>Verification link not found</h1>
    <p>This link may have expired or already been used. You can close this page.</p>
  </body>
</html>`

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body)
    sendApiResponse(res, {
      statusCode: 201,
      message: messages.auth.registrationComplete,
      data: result.user,
    })
  } catch (error) {
    next(error)
  }
}

async function verifyEmail(req, res, next) {
  try {
    await authService.verifyEmail(req.params.token)
    const frontendUrl = (process.env.FRONTEND_URL || `http://localhost:${process.env.FRONTEND_PORT || 6044}`)
      .replace(/\/+$/, "")
    return res.redirect(303, `${frontendUrl}/login?verified=1`)
  } catch (error) {
    if (
      error instanceof AppError &&
      error.message === messages.auth.emailVerificationInvalidOrExpired
    ) {
      return res
        .status(404)
        .type("html")
        .set("Cache-Control", "no-store")
        .send(verificationLinkNotFoundPage)
    }
    next(error)
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body)
    setAuthCookies(res, result)
    sendApiResponse(res, {
      message: messages.auth.loginSuccessful,
      data: result.user,
    })
  } catch (error) {
    next(error)
  }
}

async function refresh(req, res, next) {
  try {
    const result = await authService.refreshSession(getCookie(req, REFRESH_COOKIE_NAME))
    setAuthCookies(res, result)
    sendApiResponse(res, { message: "Session refreshed" })
  } catch (error) {
    if (error.status === 401) clearAuthCookies(res)
    next(error)
  }
}

async function logout(req, res, next) {
  try {
    await authService.revokeRefreshToken(getCookie(req, REFRESH_COOKIE_NAME))
    clearAuthCookies(res)
    sendApiResponse(res, { message: "Signed out" })
  } catch (error) {
    next(error)
  }
}

async function changePassword(req, res, next) {
  try {
    await authService.changePassword({
      userId: req.user.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    })
    clearAuthCookies(res)
    sendApiResponse(res, { message: messages.auth.passwordChanged })
  } catch (error) {
    next(error)
  }
}

async function sendOtp(req, res, next) {
  try {
    await authService.sendPasswordResetOtp(req.body.email)
    sendApiResponse(res, { message: messages.auth.otpSent })
  } catch (error) {
    next(error)
  }
}

async function verifyOtp(req, res, next) {
  try {
    await authService.verifyPasswordResetOtp(req.body)
    sendApiResponse(res, { message: messages.auth.otpVerified })
  } catch (error) {
    next(error)
  }
}

async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body)
    clearAuthCookies(res)
    sendApiResponse(res, { message: messages.auth.passwordReset })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  register,
  verifyEmail,
  login,
  refresh,
  logout,
  changePassword,
  sendOtp,
  verifyOtp,
  resetPassword,
}
