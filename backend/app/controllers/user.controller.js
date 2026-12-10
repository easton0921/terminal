const userService = require("../services/user.service")
const sendApiResponse = require("../utils/api-response")
const messages = require("../utils/messages")
const { clearAuthCookies } = require("../utils/auth-cookies")

async function getProfile(req, res, next) {
  try {
    sendApiResponse(res, { data: await userService.getProfile(req.user.id) })
  } catch (error) {
    next(error)
  }
}

async function updateProfile(req, res, next) {
  try {
    const user = await userService.updateProfile({
      userId: req.user.id,
      ...req.body,
    })
    sendApiResponse(res, { message: messages.user.profileUpdated, data: user })
  } catch (error) {
    next(error)
  }
}

async function deleteAccount(req, res, next) {
  try {
    await userService.deleteAccount(req.user.id)
    clearAuthCookies(res)
    sendApiResponse(res, { message: messages.user.accountDeleted })
  } catch (error) {
    next(error)
  }
}

module.exports = { getProfile, updateProfile, deleteAccount }
