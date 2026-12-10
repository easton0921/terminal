function sendApiResponse(res, { statusCode = 200, message = "", data = null } = {}) {
  return res.status(statusCode).json({ statusCode, message, data })
}

module.exports = sendApiResponse
