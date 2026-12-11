const joi = require("joi");

// Accepts both local Egyptian format (01012345678) and international (+201012345678 / 201012345678)
const phonePattern = /^(\+?20)?0?1[0125]\d{8}$/;

const ORDER_STATUSES = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
];
const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
const PAYMENT_METHODS = ["cash", "stripe", "paymob", "paypal"];

const shippingAddressSchema = joi.object({
    fullName: joi.string().trim().min(2).max(100).required(),
    phone: joi.string().trim().pattern(phonePattern).required().messages({
        "string.pattern.base": "Phone must be a valid Egyptian mobile number (e.g., 01012345678 or +201012345678)",
    }),
    country: joi.string().trim().max(60).default("Egypt"),
    city: joi.string().trim().min(2).max(60).required(),
    address: joi.string().trim().min(5).max(200).required(),
    postalCode: joi.string().trim().allow("").max(20).default(""),
});

// POST /api/orders
const createOrderSchema = joi.object({
    shippingAddress: shippingAddressSchema.required(),
    paymentMethod: joi.string().valid(...PAYMENT_METHODS).default("cash"),
    customerNote: joi.string().trim().allow("").max(1000),
});

// PATCH /api/orders/admin/:id/status
const updateOrderStatusSchema = joi.object({
    status: joi.string().valid(...ORDER_STATUSES).required(),
    adminNote: joi.string().trim().allow("").max(1000),
});

// GET /api/orders/admin (query string) — supports both from/to and startDate/endDate
const adminOrdersQuerySchema = joi.object({
    page: joi.number().empty("").integer().min(1),
    limit: joi.number().empty("").integer().min(1).max(100),
    status: joi.string().empty("").valid(...ORDER_STATUSES),
    paymentStatus: joi.string().empty("").valid(...PAYMENT_STATUSES),
    from: joi.date().empty("").iso(),
    to: joi.date().empty("").iso(),
    startDate: joi.date().empty("").iso(),
    endDate: joi.date().empty("").iso(),
});

module.exports = {
    shippingAddressSchema,
    createOrderSchema,
    updateOrderStatusSchema,
    adminOrdersQuerySchema,
    ORDER_STATUSES,
    PAYMENT_STATUSES,
    PAYMENT_METHODS,
};
