const multer = require("multer");

const allowed = ["image/jpeg", "image/png", "image/webp"];

const fileFilter = (req, file, cb) => {
    if (allowed.includes(file.mimetype)) {
        return cb(null, true);
    }
    const error = new Error("Only JPG, PNG or WEBP images are allowed");
    error.status = 400;
    cb(error, false);
};

const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
        files: 5,
    },
});

module.exports = upload;
