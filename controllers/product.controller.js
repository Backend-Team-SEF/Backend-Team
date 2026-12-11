const mongoose = require("mongoose");
const Product = require("../models/Product.model");
const Cart = require("../models/Cart.model");
const Wishlist = require("../models/Wishlist.model");
const { uploadToCloudinary, deleteFromCloudinary } = require("../utils/uploadToCloudinary");

const sortOptions = {
    price: { price: 1 },
    "-price": { price: -1 },
    rating: { averageRating: -1 },
    newest: { createdAt: -1 },
};

const firstQueryStr = (val) => {
    if (Array.isArray(val)) return String(val[0] ?? "");
    if (typeof val === "string") return val;
    return undefined;
};

const parsePriceRange = (rawMin, rawMax) => {
    const minStr = firstQueryStr(rawMin);
    const maxStr = firstQueryStr(rawMax);
    const hasMin = minStr !== undefined && minStr.trim() !== "";
    const hasMax = maxStr !== undefined && maxStr.trim() !== "";

    if (!hasMin && !hasMax) return { filter: null, error: null };

    const priceFilter = {};
    if (hasMin) {
        const min = Number(minStr);
        if (!Number.isFinite(min) || min < 0) {
            return { filter: null, error: "minPrice must be a valid non-negative number" };
        }
        priceFilter.$gte = min;
    }
    if (hasMax) {
        const max = Number(maxStr);
        if (!Number.isFinite(max) || max < 0) {
            return { filter: null, error: "maxPrice must be a valid non-negative number" };
        }
        priceFilter.$lte = max;
    }
    if (hasMin && hasMax && priceFilter.$gte > priceFilter.$lte) {
        return { filter: null, error: "minPrice cannot be greater than maxPrice" };
    }
    return { filter: priceFilter, error: null };
};

const productController = {
    getAllProducts: async (req, res, next) => {
        try {
            const page = Math.max(parseInt(firstQueryStr(req.query.page), 10) || 1, 1);
            const limit = Math.min(Math.max(parseInt(firstQueryStr(req.query.limit), 10) || 10, 1), 100);
            const skip = (page - 1) * limit;

            const query = { isActive: true };

            const category = firstQueryStr(req.query.category);
            if (category && category.trim()) {
                query.category = category.toLowerCase().trim();
            }

            const brand = firstQueryStr(req.query.brand);
            if (brand && brand.trim()) {
                query.brand = brand.trim();
            }

            const featured = firstQueryStr(req.query.featured);
            if (featured !== undefined && featured !== "") {
                query.featured = featured === "true";
            }

            const { filter: priceFilter, error: priceError } = parsePriceRange(
                req.query.minPrice,
                req.query.maxPrice
            );
            if (priceError) {
                return res.status(400).json({ success: false, message: priceError });
            }
            if (priceFilter) {
                query.price = priceFilter;
            }

            const sortKey = firstQueryStr(req.query.sort);
            const sortOption = (sortKey && sortOptions[sortKey]) || sortOptions.newest;

            const [products, total] = await Promise.all([
                Product.find(query).sort(sortOption).skip(skip).limit(limit),
                Product.countDocuments(query),
            ]);

            res.status(200).send({
                total,
                page,
                pages: Math.ceil(total / limit),
                data: products,
            });
        } catch (error) {
            next(error);
        }
    },

    searchProducts: async (req, res, next) => {
        try {
            const page = Math.max(parseInt(firstQueryStr(req.query.page), 10) || 1, 1);
            const limit = Math.min(Math.max(parseInt(firstQueryStr(req.query.limit), 10) || 10, 1), 100);
            const skip = (page - 1) * limit;

            const q = firstQueryStr(req.query.q);
            const category = firstQueryStr(req.query.category);
            const subcategory = firstQueryStr(req.query.subcategory);
            const brand = firstQueryStr(req.query.brand);
            const featured = firstQueryStr(req.query.featured);
            const sort = firstQueryStr(req.query.sort);
            const rawTags = req.query.tags;

            const filter = { isActive: true };

            if (q && q.trim()) filter.$text = { $search: q.trim() };
            if (category && category.trim()) filter.category = category.toLowerCase().trim();
            if (subcategory && subcategory.trim()) filter.subcategory = subcategory.toLowerCase().trim();
            if (brand && brand.trim()) filter.brand = brand.trim();

            if (featured !== undefined && featured !== "") {
                filter.featured = featured === "true";
            }

            if (rawTags !== undefined) {
                const tagsStr = Array.isArray(rawTags) ? rawTags.join(",") : String(rawTags);
                const parsedTags = tagsStr
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);
                if (parsedTags.length > 0) {
                    filter.tags = { $in: parsedTags };
                }
            }

            const { filter: priceFilter, error: priceError } = parsePriceRange(
                req.query.minPrice,
                req.query.maxPrice
            );
            if (priceError) {
                return res.status(400).json({ success: false, message: priceError });
            }
            if (priceFilter) {
                filter.price = priceFilter;
            }

            let query = Product.find(filter);

            if (sort && sortOptions[sort]) {
                query = query.sort(sortOptions[sort]);
            } else if (filter.$text) {
                query = query
                    .select({ score: { $meta: "textScore" } })
                    .sort({ score: { $meta: "textScore" } });
            } else {
                query = query.sort(sortOptions.newest);
            }

            const [products, total] = await Promise.all([
                query.skip(skip).limit(limit),
                Product.countDocuments(filter),
            ]);

            res.status(200).send({
                total,
                page,
                pages: Math.ceil(total / limit),
                data: products,
            });
        } catch (error) {
            next(error);
        }
    },

    getProductById: async (req, res) => {
        try {
            const { id } = req.params
            if (!mongoose.isValidObjectId(id)) {
                return res.status(400).send({ message: "Invalid product id" })
            }

            const product = await Product.findById(id).populate("reviews.user", "username avatar")
            if (!product) {
                return res.status(404).send({ message: "Product not found" })
            }

            res.status(200).send({ data: product })
        } catch (error) {
            res.status(500).send({ message: error.message })
        }
    },

    createProduct: async (req, res, next) => {
        let uploadedImages = [];
        try {
            const {
                name,
                shortDescription,
                description,
                price,
                discountPrice,
                stock,
                sku,
                images,
                category,
                subcategory,
                brand,
                tags,
                featured,
                isActive,
            } = req.body;

            if ((discountPrice || 0) > price) {
                return res.status(400).send({
                    message: "Discount price cannot be greater than product price",
                });
            }

            let productImages = [];
            if (Array.isArray(images) && images.length > 0) {
                productImages = images;
            } else if (req.files && req.files.length > 0) {
                uploadedImages = await Promise.all(
                    req.files.map((file) => uploadToCloudinary(file.buffer))
                );
                productImages = uploadedImages;
            }

            const tagsArray =
                typeof tags === "string"
                    ? tags
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean)
                    : tags;

            const product = await Product.create({
                name,
                shortDescription,
                description,
                price,
                discountPrice: discountPrice || 0,
                stock,
                sku,
                images: productImages,
                category,
                subcategory,
                brand,
                tags: tagsArray,
                featured,
                isActive,
                createdBy: req.user._id,
            });

            res.status(201).send({
                message: "Product created successfully",
                data: product,
            });
        } catch (error) {
            if (uploadedImages.length > 0) {
                await Promise.allSettled(
                    uploadedImages.map((img) => deleteFromCloudinary(img.public_id))
                );
            }
            next(error);
        }
    },
    deleteProduct: async (req, res, next) => {
        try {
            const { id } = req.params;

            if (!mongoose.isValidObjectId(id)) {
                return res.status(400).send({
                    message: "Invalid product id",
                });
            }

            const product = await Product.findById(id);

            if (!product) {
                return res.status(404).send({
                    message: "Product not found",
                });
            }

            await Product.findByIdAndDelete(id);

            // Remove orphan product references from carts and wishlists
            await Promise.allSettled([
                Cart.updateMany(
                    { "items.product": id },
                    { $pull: { items: { product: id } } }
                ),
                Wishlist.updateMany(
                    { products: id },
                    { $pull: { products: id } }
                ),
            ]);

            // Delete product images from Cloudinary
            const deleteResults = await Promise.allSettled(
                (product.images || []).map((img) =>
                    deleteFromCloudinary(img.public_id)
                )
            );

            const failedDeletes = deleteResults.filter(
                (result) => result.status === "rejected"
            );

            res.status(200).send({
                message: "Product deleted successfully",
                imagesDeleted: deleteResults.length - failedDeletes.length,
                imagesFailedToDelete: failedDeletes.length,
            });
        } catch (error) {
            next(error);
        }
    },
updateProduct: async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).send({ message: "Invalid product id" });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).send({ message: "Product not found" });
        }

        const {
            name,
            shortDescription,
            description,
            price,
            discountPrice,
            stock,
            sku,
            deletedImages,
            category,
            subcategory,
            brand,
            tags,
            featured,
            isActive
        } = req.body;
                    
            const finalPrice = price !== undefined ? price : product.price;
            const finalDiscountPrice =
                discountPrice !== undefined? discountPrice: product.discountPrice;

            if (finalDiscountPrice > finalPrice) {
                return res.status(400).send({
                    message: "Discount price cannot be greater than product price"
                });
            }

        // Update product information
        if (name !== undefined) product.name = name;
        if (shortDescription !== undefined) product.shortDescription = shortDescription;
        if (description !== undefined) product.description = description;
        if (price !== undefined) product.price = price;
        if (discountPrice !== undefined) product.discountPrice = discountPrice;
        if (stock !== undefined) product.stock = stock;
        if (sku !== undefined) product.sku = sku;
        if (category !== undefined) product.category = category;
        if (subcategory !== undefined) product.subcategory = subcategory;
        if (brand !== undefined) product.brand = brand;
        if (tags !== undefined) {
    product.tags = typeof tags === "string"
        ? tags.split(",").map((t) => t.trim()).filter(Boolean)
        : tags;
        }
        if (featured !== undefined) product.featured = featured;
        if (isActive !== undefined) product.isActive = isActive;

        // Remove selected images from product
        const deletedImageIds = Array.isArray(deletedImages)
        ? deletedImages
        : typeof deletedImages === "string" && deletedImages.trim()
        ? deletedImages.split(",").map((id) => id.trim()).filter(Boolean)
        : [];

        const imagesToDelete = product.images.filter(
            (img) => deletedImageIds.includes(img.public_id)
        );

        product.images = product.images.filter(
            (img) => !deletedImageIds.includes(img.public_id)
        );

        // Upload new images to Cloudinary
        if (req.files && req.files.length > 0) {
            const newUploaded = await Promise.all(
                req.files.map((file) =>
                    uploadToCloudinary(file.buffer)
                )
            );

            product.images.push(...newUploaded);
        }

        // Save updated product
        await product.save();

        // Delete removed images from Cloudinary
        const deleteResults = await Promise.allSettled(
            imagesToDelete.map((img) =>
                deleteFromCloudinary(img.public_id)
            )
        );

        res.status(200).send({
            message: "Product updated successfully",
            data: product
        });

    } catch (error) {
        res.status(500).send({ message: error.message });
    }
},
getProductReviews: async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).send({
                message: "Invalid product id"
            });
        }

        const product = await Product.findById(id)
            .populate("reviews.user", "username avatar");

        if (!product) {
            return res.status(404).send({
                message: "Product not found"
            });
        }

        res.status(200).send({
            total: product.reviews.length,
            data: product.reviews
        });

    } catch (error) {
        res.status(500).send({ message: error.message });
    }
},

addReview: async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).send({
                message: "Invalid product id"
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).send({
                message: "Product not found"
            });
        }

        const alreadyReviewed = product.reviews.find(
            (review) => review.user.equals(req.user._id)
        );

        if (alreadyReviewed) {
            return res.status(400).send({
                message: "You have already reviewed this product"
            });
        }

        const { rating, comment } = req.body;

        product.reviews.push({
            user: req.user._id,
            name: req.user.username || "Customer",
            rating: Number(rating),
            comment: comment.trim()
        });

        product.calcAverageRating();

        await product.save();

        res.status(201).send({
            message: "Review added successfully",
            data: product
        });

    } catch (error) {
        res.status(500).send({ message: error.message });
    }
},

deleteReview: async (req, res) => {
    try {
        const { id, rid } = req.params;

        if (
            !mongoose.isValidObjectId(id) ||
            !mongoose.isValidObjectId(rid)
        ) {
            return res.status(400).send({
                message: "Invalid id"
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).send({
                message: "Product not found"
            });
        }

        const review = product.reviews.find(
            (r) => r._id.equals(rid)
        );

        if (!review) {
            return res.status(404).send({
                message: "Review not found"
            });
        }

        const isOwner = review.user.equals(req.user._id);
        const isAdmin =
            req.user.role === "Admin" ||
            req.user.role === "admin";

        if (!isOwner && !isAdmin) {
            return res.status(403).send({
                message: "You can only delete your own review"
            });
        }

        product.reviews = product.reviews.filter(
            (r) => !r._id.equals(rid)
        );

        product.calcAverageRating();

        await product.save();

        res.status(200).send({
            message: "Review deleted successfully",
            data: product
        });

    } catch (error) {
        res.status(500).send({ message: error.message });
    }
},
};
module.exports = productController;