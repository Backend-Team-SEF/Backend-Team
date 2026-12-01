const joi = require("joi")

const phonePattern = /^01\d{9}$/

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"]
const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"]

// Shipping address (matches shippingAddress in Order.model.js).
// Exported so createOrder (Mohamed) can reuse it too.
const shippingAddressSchema = joi.object({
    fullName: joi.string().trim().min(2).max(100).required(),
    phone: joi.string().pattern(phonePattern).required().messages({
        "string.pattern.base": "Phone must be 11 digits and start with 01"
    }),
    country: joi.string().trim().max(60),
    city: joi.string().trim().min(2).max(60).required(),
    address: joi.string().trim().min(5).max(200).required(),
    postalCode: joi.string().trim().allow("").max(20)
})

// PATCH /api/orders/admin/:id/status
const updateOrderStatusSchema = joi.object({
    status: joi.string().valid(...ORDER_STATUSES).required(),
    adminNote: joi.string().trim().allow("").max(1000)
})

// GET /api/orders/admin  (query string)
const adminOrdersQuerySchema = joi.object({
    page: joi.number().integer().min(1),
    limit: joi.number().integer().min(1).max(100),
    status: joi.string().valid(...ORDER_STATUSES),
    paymentStatus: joi.string().valid(...PAYMENT_STATUSES),
    from: joi.date().iso(),
    to: joi.date().iso().min(joi.ref("from"))
})

module.exports = {
    shippingAddressSchema,
    updateOrderStatusSchema,
    adminOrdersQuerySchema,
    ORDER_STATUSES
}
