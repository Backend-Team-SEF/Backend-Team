const mongoose = require("mongoose");
const Wishlist = require("../models/Wishlist.model");
const Product = require("../models/Product.model");

exports.getWishlist = async (req, res, next) => {
    try {
        let wishlist = await Wishlist.findOne({ user: req.user._id });
        if (!wishlist) {
            wishlist = await Wishlist.create({ user: req.user._id, products: [] });
        }

        res.status(200).json({
            success: true,
            count: wishlist.products.length,
            data: wishlist,
        });
    } catch (e) {
        next(e);
    }
};

exports.addToWishlist = async (req, res, next) => {
    try {
        const productId = req.params.productId || req.body?.productId;
        if (!productId || !mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ message: "Please provide a valid productId" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        if (product.isActive === false) {
            return res.status(400).json({ message: "This product is currently unavailable" });
        }

        let wishlist = await Wishlist.findOne({ user: req.user._id });
        if (!wishlist) {
            wishlist = await Wishlist.create({ user: req.user._id, products: [] });
        }

        const alreadyExists = wishlist.products.some(
            (item) => (item._id || item).toString() === productId
        );

        if (alreadyExists) {
            return res.status(400).json({ message: "Product already in wishlist" });
        }

        wishlist.products.push(productId);
        await wishlist.save();
        await wishlist.populate("products");

        res.status(200).json({
            success: true,
            message: "Added to wishlist successfully",
            count: wishlist.products.length,
            data: wishlist,
        });
    } catch (e) {
        next(e);
    }
};

exports.removeFromWishlist = async (req, res, next) => {
    try {
        const { productId } = req.params;
        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ message: "Invalid productId" });
        }

        const wishlist = await Wishlist.findOne({ user: req.user._id });
        if (!wishlist) {
            return res.status(404).json({ message: "Wishlist not found" });
        }

        const itemIndex = wishlist.products.findIndex(
            (item) => (item._id || item).toString() === productId
        );

        if (itemIndex === -1) {
            return res.status(404).json({ message: "Product not found in wishlist" });
        }

        wishlist.products.splice(itemIndex, 1);
        await wishlist.save();
        await wishlist.populate("products");

        res.status(200).json({
            success: true,
            message: "Removed from wishlist successfully",
            count: wishlist.products.length,
            data: wishlist,
        });
    } catch (e) {
        next(e);
    }
};

exports.clearWishlist = async (req, res, next) => {
    try {
        const wishlist = await Wishlist.findOne({ user: req.user._id });
        if (!wishlist) {
            return res.status(404).json({ message: "Wishlist not found" });
        }

        wishlist.products = [];
        await wishlist.save();

        res.status(200).json({
            success: true,
            message: "Wishlist cleared successfully",
            count: 0,
            data: wishlist,
        });
    } catch (e) {
        next(e);
    }
};
