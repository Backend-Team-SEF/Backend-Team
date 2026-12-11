const { registerationScema, loginSchema } = require("../validation/authintichation.validation");

const validate = (schema) => (req, res, next) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({
            success: false,
            message: "Request body must be a valid JSON object",
        });
    }

    const { error, value } = schema.validate(req.body, {
        abortEarly: false,
        stripUnknown: true,
    });

    if (error) {
        return res.status(400).json({
            success: false,
            message: error.details[0].message,
            errors: error.details.map((detail) => detail.message),
        });
    }

    req.body = value;
    next();
};

const registeration = validate(registerationScema);
const login = validate(loginSchema);

module.exports = {
    registeration,
    login,
    validate,
};