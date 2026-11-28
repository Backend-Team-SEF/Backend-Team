const cloudinary = require("../config/cloudinary");

// Upload image to Cloudinary
const uploadToCloudinary = (buffer, folder = "products") => {
    return new Promise((resolve, reject) => {
        if (!buffer || !Buffer.isBuffer(buffer)) {
            return reject(new Error("Invalid image buffer"));
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: "image",
            },
            (error, result) => {
                if (error) {
                    console.error("Cloudinary upload failed:", error.message);
                    return reject(error);
                }

                if (!result) {
                    return reject(new Error("Cloudinary returned no upload result"));
                }

                resolve({
                    public_id: result.public_id,
                    url: result.secure_url,
                });
            }
        );

        stream.end(buffer);
    });
};

// Delete image from Cloudinary
const deleteFromCloudinary = async (public_id) => {
    if (!public_id) {
        throw new Error("Image public_id is required");
    }

    return cloudinary.uploader.destroy(public_id, {
        resource_type: "image",
    });
};

module.exports = { uploadToCloudinary, deleteFromCloudinary };
