const Cart = require("../models/Cart.model");
const Product = require("../models/Product.model");

const coupons = {
    SAVE10: { discountType: "percentage", discountValue: 10 },
    SAVE20: { discountType: "percentage", discountValue: 20 },
    SAVE50: { discountType: "percentage", discountValue: 50 },
    SAVE80: { discountType: "percentage", discountValue: 80 },
    OFF50:  { discountType: "fixed",      discountValue: 50 }
};

exports.getCart = async (req, res, next) => {
    try {
        let cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
        if (!cart) {
            cart = await Cart.create({ user: req.user._id, items: [] });
        }
        res.status(200).json({ success: true, data: cart });
    } catch (e) {
        next(e);
    }
};

exports.addCart = async (req, res, next) => {
    try {
        const { productId, quantity = 1 } = req.body;
        const qty = Number(quantity);

        if (!qty || qty <= 0) {
            return res.status(400).json({ message: "Quantity must be greater than 0" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        if (product.stock < qty) {
            return res.status(400).json({ message: "Insufficient stock" });
        }

        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            cart = await Cart.create({ user: req.user._id, items: [] });
        }

        let itemIndex = cart.items.findIndex(item => item.product.toString() === productId);

        if (itemIndex > -1) {
            cart.items[itemIndex].quantity += qty;
        } else {
            cart.items.push({
                product: productId,
                name: product.name,
                image: product.images?.[0]?.url || "",
                price: product.price,
                quantity: qty
            });
        }

        product.stock -= qty;
        await product.save();
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Added to cart successfully",
            data: cart
        });
    } catch (e) {
        next(e);
    }
};

exports.updateCartItem = async (req, res, next) => {
    try {
        const { productId, quantity } = req.body;
        const newQty = Number(quantity);

        if (!newQty || newQty <= 0) {
            return res.status(400).json({ message: "Quantity must be greater than 0" });
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        const itemIndex = cart.items.findIndex(item => item.product.toString() === productId);
        if (itemIndex === -1) {
            return res.status(404).json({ message: "Item not found in cart" });
        }

        const oldQuantity = cart.items[itemIndex].quantity;
        const difference = newQty - oldQuantity;

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        if (difference > 0 && product.stock < difference) {
            return res.status(400).json({ message: "Insufficient stock for this update" });
        }

        product.stock -= difference;
        await product.save();

        cart.items[itemIndex].quantity = newQty;
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Quantity updated successfully",
            data: cart
        });
    } catch (e) {
        next(e);
    }
};

exports.removeFromCart = async (req, res, next) => {
    try {
        const { productId } = req.params;

        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        const itemIndex = cart.items.findIndex(item => item.product.toString() === productId);
        if (itemIndex === -1) {
            return res.status(404).json({ message: "Item not found in cart" });
        }

        const oldQuantity = cart.items[itemIndex].quantity;
        const product = await Product.findById(productId);
        if (product) {
            product.stock += oldQuantity;
            await product.save();
        }

        cart.items.splice(itemIndex, 1);
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Product removed from cart successfully",
            data: cart
        });
    } catch (e) {
        next(e);
    }
};

exports.applyCoupon = async (req, res, next) => {
    try {
        const { couponCode } = req.body;
        if (!couponCode) {
            return res.status(400).json({ message: "Please provide a coupon code" });
        }

        const formattingCoupon = couponCode.trim().toUpperCase();
        const validCoupon = coupons[formattingCoupon];
        if (!validCoupon) {
            return res.status(400).json({ message: "Invalid coupon code" });
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        cart.coupon = {
            code: formattingCoupon,
            discountType: validCoupon.discountType,
            discountValue: validCoupon.discountValue
        };

        await cart.save();
        res.status(200).json({
            success: true,
            message: "Coupon applied successfully",
            data: cart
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
            data: cart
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

        for (const item of cart.items) {
            const product = await Product.findById(item.product);
            if (product) {
                product.stock += item.quantity;
                await product.save();
            }
        }

        cart.items = [];
        cart.coupon = undefined;
        await cart.save();

        res.status(200).json({
            success: true,
            message: "Cart cleared successfully",
            data: cart
        });
    } catch (e) {
        next(e);
    }
};