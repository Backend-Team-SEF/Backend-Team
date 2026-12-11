const joi = require("joi");

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

const addToCartSchema = joi.object({
    productId: joi.string().pattern(objectIdPattern).required().messages({
        "string.pattern.base": "productId must be a valid MongoDB ObjectId",
        "any.required": "productId is required",
    }),
    quantity: joi.number().integer().min(1).default(1),
});

const updateCartItemSchema = joi.object({
    productId: joi.string().pattern(objectIdPattern).required().messages({
        "string.pattern.base": "productId must be a valid MongoDB ObjectId",
        "any.required": "productId is required",
    }),
    quantity: joi.number().integer().min(1).required(),
});

const applyCouponSchema = joi
    .object({
        couponCode: joi.string().trim().min(2).max(50),
        code: joi.string().trim().min(2).max(50),
    })
    .or("couponCode", "code")
    .messages({
        "object.missing": "Please provide a couponCode",
    });

module.exports = {
    addToCartSchema,
    updateCartItemSchema,
    applyCouponSchema,
};
