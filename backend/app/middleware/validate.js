const messages = require("../utils/messages")
const sendApiResponse = require("../utils/api-response")

function validate(schema, source = "body") {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      convert: true,
    })

    if (error) {
      return sendApiResponse(res, {
        statusCode: 400,
        message: messages.validation.failed,
        data: {
          details: error.details.map(({ message, path }) => ({
            field: path.join(".") || "body",
            message,
          })),
        },
      })
    }

    req[source] = value
    next()
  }
}

module.exports = validate
