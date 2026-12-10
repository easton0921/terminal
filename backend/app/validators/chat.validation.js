const Joi = require("joi")

const contactIdSchema = Joi.string()
  .pattern(/^[1-9]\d{0,18}$/)
  .custom((value, helpers) => {
    if (value.length === 19 && value > "9223372036854775807") {
      return helpers.error("any.invalid")
    }
    return value
  })

const contactParamsSchema = Joi.object({ contactId: contactIdSchema.required() })

const sendMessageSchema = Joi.object({
  content: Joi.string().trim().min(1).max(4000).required(),
}).unknown(false)

const pushSubscriptionSchema = Joi.object({
  endpoint: Joi.string().uri({ scheme: ["https"] }).max(2048).required(),
  keys: Joi.object({
    p256dh: Joi.string().pattern(/^[A-Za-z0-9_-]+$/).max(255).required(),
    auth: Joi.string().pattern(/^[A-Za-z0-9_-]+$/).max(255).required(),
  }).required().unknown(false),
  expirationTime: Joi.alternatives().try(Joi.number(), Joi.valid(null)).optional(),
}).unknown(false)

const removePushSubscriptionSchema = Joi.object({
  endpoint: Joi.string().uri({ scheme: ["https"] }).max(2048).required(),
}).unknown(false)

module.exports = {
  contactParamsSchema,
  pushSubscriptionSchema,
  removePushSubscriptionSchema,
  sendMessageSchema,
}
