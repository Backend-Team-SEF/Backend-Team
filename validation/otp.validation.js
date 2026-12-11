const Joi = require("joi");

// Verify OTP
const verifyOtpSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
    otp: Joi.string().trim().pattern(/^\d{6}$/).required(),
}).required();

// Forgot Password
const forgotPasswordSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
}).required();

// Reset Password
const resetPasswordSchema = Joi.object({
    token: Joi.string().trim().required(),
    newPassword: Joi.string()
        .min(8)
        .max(30)
        .pattern(new RegExp("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@#$!%*?&])"))
        .required()
        .messages({
            "string.pattern.base":
                "Password must contain uppercase, lowercase, number, and special character",
            "string.min": "Password must be at least 8 characters",
            "string.max": "Password must not exceed 30 characters",
        }),
}).required();

module.exports = {
    verifyOtpSchema,
    forgotPasswordSchema,
    resetPasswordSchema
};