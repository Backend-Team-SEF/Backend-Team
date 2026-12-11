const validateBody = (schema) => (req, res, next) => {
    try {
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Request body must be a valid JSON object",
            });
        }
        const { error, value } = schema.validate(req.body, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            return res.status(400).json({
                success: false,
                message: error.details[0].message,
            });
        }
        req.body = value;
        next();
    } catch (error) {
        return next(error);
    }
};

module.exports = validateBody;