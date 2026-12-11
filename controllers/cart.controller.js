const mongoose = require("mongoose");
const Cart = require("../models/Cart.model");
const Product = require("../models/Product.model");

const coupons = {
    SAVE10: { discountType: "percentage", discountValue: 10 },
    SAVE20: { discountType: "percentage", discountValue: 20 },
    SAVE50: { discountType: "percentage", discountValue: 50 },
    SAVE80: { discountType: "percentage", discountValue: 80 },
    OFF50: { discountType: "fixed", discountValue: 50 },
};

const getEffectivePrice = (product) =>
    product.discountPrice > 0 && product.discountPrice < product.price
        ? product.discountPrice
        : product.price;

exports.getCart = async (req, res, next) => {
    try {
        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            cart = await Cart.create({ user: req.user._id, items: [] });
        }

        res.status(200).json({
            success: true,
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};

exports.addCart = async (req, res, next) => {
    try {
        const { productId, quantity = 1 } = req.body;
        const qty = Number(quantity);

        if (!mongoose.isValidObjectId(productId) || !Number.isInteger(qty) || qty < 1) {
            return res.status(400).json({ message: "Valid productId and quantity (>= 1) are required" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        if (product.isActive === false) {
            return res.status(400).json({ message: "This product is currently unavailable" });
        }

        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            cart = await Cart.create({ user: req.user._id, items: [] });
        }

        const itemIndex = cart.items.findIndex((item) => item.product.toString() === productId);
        const existingQty = itemIndex > -1 ? cart.items[itemIndex].quantity : 0;
        const totalRequestedQty = existingQty + qty;

        // Validate stock availability without deducting stock (stock is deducted atomically on Order creation)
        if (product.stock < totalRequestedQty) {
            return res.status(400).json({
                message: `Not enough stock available. Only ${product.stock} left.`,
            });
        }

        const effectivePrice = getEffectivePrice(product);

        if (itemIndex > -1) {
            cart.items[itemIndex].quantity = totalRequestedQty;
            cart.items[itemIndex].price = effectivePrice;
            cart.items[itemIndex].name = product.name;
            cart.items[itemIndex].image = product.images?.[0]?.url || cart.items[itemIndex].image || "";
        } else {
            cart.items.push({
                product: productId,
                name: product.name,
                image: product.images?.[0]?.url || "",
                price: effectivePrice,
                quantity: qty,
            });
        }

        await cart.save();

        res.status(200).json({
            success: true,
            message: "Added to cart successfully",
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};

exports.updateCartItem = async (req, res, next) => {
    try {
        const { productId, quantity } = req.body;
        const newQty = Number(quantity);

        if (!mongoose.isValidObjectId(productId) || !Number.isInteger(newQty) || newQty < 1) {
            return res.status(400).json({ message: "Valid productId and quantity (>= 1) are required" });
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        const itemIndex = cart.items.findIndex((item) => item.product.toString() === productId);
        if (itemIndex === -1) {
            return res.status(404).json({ message: "Item not found in cart" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        if (product.isActive === false) {
            return res.status(400).json({ message: "This product is currently unavailable" });
        }

        if (product.stock < newQty) {
            return res.status(400).json({
                message: `Insufficient stock for this update. Only ${product.stock} left.`,
            });
        }

        cart.items[itemIndex].quantity = newQty;
        cart.items[itemIndex].price = getEffectivePrice(product);
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Quantity updated successfully",
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};

exports.removeFromCart = async (req, res, next) => {
    try {
        const { productId } = req.params;
        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ message: "Invalid productId" });
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        const itemIndex = cart.items.findIndex((item) => item.product.toString() === productId);
        if (itemIndex === -1) {
            return res.status(404).json({ message: "Item not found in cart" });
        }

        cart.items.splice(itemIndex, 1);
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Product removed from cart successfully",
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};

exports.applyCoupon = async (req, res, next) => {
    try {
        const rawCode = req.body.couponCode || req.body.code;
        if (!rawCode || typeof rawCode !== "string") {
            return res.status(400).json({ message: "Please provide a coupon code" });
        }

        const formattedCoupon = rawCode.trim().toUpperCase();
        const validCoupon = coupons[formattedCoupon];
        if (!validCoupon) {
            return res.status(400).json({ message: "Invalid coupon code" });
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        cart.coupon = {
            code: formattedCoupon,
            discountType: validCoupon.discountType,
            discountValue: validCoupon.discountValue,
        };

        await cart.save();

        res.status(200).json({
            success: true,
            message: "Coupon applied successfully",
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};

exports.removeCoupon = async (req, res, next) => {
    try {
        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        cart.coupon = undefined;
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Coupon removed successfully",
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};

exports.clearCart = async (req, res, next) => {
    try {
        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        cart.items = [];
        cart.coupon = undefined;
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Cart cleared successfully",
            data: cart,
        });
    } catch (e) {
        next(e);
    }
};
