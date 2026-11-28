const multer = require("multer");
const AppError = require("../utils/AppError");

const notFound = (req, res, next) => {
    next(new AppError(`Route ${req.originalUrl} not found`, 404));
};

const errorHandler = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        const message =
            err.code === "LIMIT_FILE_SIZE"
                ? "File is too large (max 5 MB)"
                : err.message;
        return res.status(400).json({ success: false, message });
    }

    let status = err.status || err.statusCode || 500;
    let message = err.message || "Something went wrong";

    if (err.name === "CastError") {
        status = 400;
        message = "Invalid id";
    }

    if (err.code === 11000) {
        status = 409;
        const field = err.keyValue ? Object.keys(err.keyValue)[0] : "Field";
        message = `${field} already exists`;
    }

    if (err.name === "ValidationError") {
        status = 400;
        message = Object.values(err.errors)
            .map((e) => e.message)
            .join(", ");
    }

    if (status === 500) {
        console.error(err);
        if (process.env.NODE_ENV === "production") {
            message = "Something went wrong";
        }
    }

    const payload = { success: false, message };
    if (err.details) payload.errors = err.details;

    return res.status(status).json(payload);
};

module.exports = errorHandler;
module.exports.errorHandler = errorHandler;
module.exports.notFound = notFound;
