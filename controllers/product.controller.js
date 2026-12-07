const mongoose = require("mongoose");
const Product = require("../models/Product.model");
const { uploadToCloudinary, deleteFromCloudinary } = require("../utils/uploadToCloudinary");

const sortOptions = {
    price: { price: 1 },
    "-price": { price: -1 },
    rating: { averageRating: -1 },
    newest: { createdAt: -1 },
};

const productController = {
    getAllProducts: async (req, res) => {
        try {
            const page = Math.max(parseInt(req.query.page) || 1, 1)
            const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100)
            const skip = (page - 1) * limit

            const query = { isActive: true }

            if (req.query.category) {
         query.category = req.query.category.toLowerCase().trim()
            }

            if (req.query.brand) {
                query.brand = req.query.brand.trim()
            }

            if (req.query.featured !== undefined) {
                query.featured = req.query.featured === "true"
            }

            if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
                query.price = {}
                if (req.query.minPrice !== undefined) {
                    query.price.$gte = Number(req.query.minPrice)
                }
                if (req.query.maxPrice !== undefined) {
                    query.price.$lte = Number(req.query.maxPrice)
                }
            }

            let sortOption = { createdAt: -1 }
            if (req.query.sort) {
                if (req.query.sort === "price") {
                    sortOption = { price: 1 }
                } else if (req.query.sort === "-price") {
                    sortOption = { price: -1 }
                } else if (req.query.sort === "rating") {
                    sortOption = { averageRating: -1 }
                }
            }

            const [products, total] = await Promise.all([
                Product.find(query)
                    .sort(sortOption)
                    .skip(skip)
                    .limit(limit),
                Product.countDocuments(query)
            ])

            res.status(200).send({
                total,
                page,
                pages: Math.ceil(total / limit),
                data: products
            })
            } catch (error) {
                res.status(500).send({ message: error.message })
            }
        },
            searchProducts: async (req, res) => {
        try {
            const page = Math.max(parseInt(req.query.page) || 1, 1)
            const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100)
            const skip = (page - 1) * limit

            const { q, category, subcategory, brand, tags, minPrice, maxPrice, featured, sort } = req.query

            const filter = { isActive: true }

            if (q) filter.$text = { $search: q }
            if (category) filter.category = category.toLowerCase().trim()
            if (subcategory) filter.subcategory = subcategory.toLowerCase().trim()
            if (brand) filter.brand = brand.trim()

            if (featured !== undefined) {
                filter.featured = featured === "true"
            }

            if (tags) filter.tags = { $in: tags.split(",").map((t) => t.trim()) }

            if (minPrice !== undefined || maxPrice !== undefined) {
                filter.price = {}
                if (minPrice !== undefined) filter.price.$gte = Number(minPrice)
                if (maxPrice !== undefined) filter.price.$lte = Number(maxPrice)
            }

            let query = Product.find(filter)

            if (sort && sortOptions[sort]) {
                query = query.sort(sortOptions[sort])
            } else if (q) {
                query = query
                    .select({ score: { $meta: "textScore" } })
                    .sort({ score: { $meta: "textScore" } })
            } else {
                query = query.sort(sortOptions.newest)
            }

            const [products, total] = await Promise.all([
                query.skip(skip).limit(limit),
                Product.countDocuments(filter)
            ])

            res.status(200).send({
                total,
                page,
                pages: Math.ceil(total / limit),
                data: products
            })
        } catch (error) {
            res.status(500).send({ message: error.message })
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

   createProduct: async (req, res) => {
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
                isActive
            } = req.body
           

           let productImages = []
            if (Array.isArray(images) && images.length > 0) {
                productImages = images
            } else if (req.files && req.files.length > 0) {
                productImages = await Promise.all(
                    req.files.map((file) => uploadToCloudinary(file.buffer))
                )
            }

            const tagsArray = typeof tags === "string"
                ? tags.split(",").map((t) => t.trim())
                : tags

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
                createdBy: req.user._id
            })

            res.status(201).send({
                message: "Product created successfully",
                data: product
            })
        } catch (error) {
            res.status(500).send({ message: error.message })
        }
    },
   deleteProduct: async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).send({
                message: "Invalid product id"
            });
        }

        // Find product before deleting it
        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).send({
                message: "Product not found"
            });
        }

        // Delete product from MongoDB
        await Product.findByIdAndDelete(id);

        // Delete product images from Cloudinary
        const deleteResults = await Promise.allSettled(
            product.images.map((img) =>
                deleteFromCloudinary(img.public_id)
            )
        );

        const failedDeletes = deleteResults.filter(
            (result) => result.status === "rejected"
        );

        res.status(200).send({
            message: "Product deleted successfully",
            imagesDeleted: deleteResults.length - failedDeletes.length,
            imagesFailedToDelete: failedDeletes.length
        });

    } catch (error) {
        res.status(500).send({
            message: error.message
        });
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