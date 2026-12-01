const mongoose = require("mongoose");
const Order = require("../models/Order.model");
const Product = require("../models/Product.model");
const { adminOrdersQuerySchema } = require("../validation/order.validation");

// Email helpers are written by Faronia in utils/sendEmail.js.
// Loaded safely so the API still works if the function is not merged yet,
// and a failed email never breaks the request.
const notifyStatus = async (email, order) => {
    try {
        const { sendOrderStatusEmail } = require("../utils/sendEmail");
        if (typeof sendOrderStatusEmail !== "function") return false;
        await sendOrderStatusEmail(email, order);
        return true;
    } catch (err) {
        console.error("Order status email failed:", err.message);
        return false;
    }
};

const orderController = {
    // Create new order
    createOrder: async (req, res) => {
        try {
            const { items, shippingAddress, paymentMethod, customerNote } = req.body;

            if (!items || !Array.isArray(items) || items.length === 0) {
                return res.status(400).json({ message: "Order items are required" });
            }

            if (
                !shippingAddress ||
                !shippingAddress.fullName ||
                !shippingAddress.phone ||
                !shippingAddress.address ||
                !shippingAddress.city
            ) {
                return res.status(400).json({ message: "Complete shipping address is required" });
            }

            const subtotal = items.reduce((sum, item) => {
                const price = Number(item.price);
                const quantity = Number(item.quantity);
                if (!Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity < 1) {
                    throw new Error("Invalid item price or quantity");
                }
                return sum + price * quantity;
            }, 0);

            const order = new Order({
                user: req.user._id,
                items,
                shippingAddress,
                paymentMethod: paymentMethod || "cash",
                customerNote,
                subtotal,
            });

            await order.save();

            return res.status(201).json({
                message: "Order created successfully",
                order,
            });
        } catch (error) {
            if (error.message === "Invalid item price or quantity" || error.name === "ValidationError") {
                return res.status(400).json({ message: error.message });
            }
            return res.status(500).json({ message: "Failed to create order" });
        }
    },

    // Get logged-in user's orders
    getMyOrders: async (req, res) => {
        try {
            const page = Math.max(parseInt(req.query.page) || 1, 1);
            const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
            const skip = (page - 1) * limit;

            const filter = { user: req.user._id };
            if (req.query.status) filter.status = req.query.status;

            const [orders, total] = await Promise.all([
                Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
                Order.countDocuments(filter),
            ]);

            return res.status(200).json({
                total,
                page,
                pages: Math.ceil(total / limit),
                count: orders.length,
                orders,
            });
        } catch (error) {
            return res.status(500).json({ message: "Failed to retrieve orders" });
        }
    },

    // Get one order belonging to the logged-in user
    getOrderById: async (req, res) => {
        try {
            const order = await Order.findOne({
                _id: req.params.id,
                user: req.user._id,
            });

            if (!order) {
                return res.status(404).json({ message: "Order not found" });
            }

            return res.status(200).json({ order });
        } catch (error) {
            if (error.name === "CastError") {
                return res.status(400).json({ message: "Invalid order ID" });
            }
            return res.status(500).json({ message: "Failed to retrieve order" });
        }
    },

    // Cancel a pending or confirmed order
    cancelOrder: async (req, res) => {
        try {
            const order = await Order.findOne({
                _id: req.params.id,
                user: req.user._id,
            });

            if (!order) {
                return res.status(404).json({ message: "Order not found" });
            }

            if (!["pending", "confirmed"].includes(order.status)) {
                return res.status(400).json({
                    message: "Only pending or confirmed orders can be cancelled",
                });
            }

            order.status = "cancelled";
            order.cancelledAt = new Date();
            await order.save();

            return res.status(200).json({
                message: "Order cancelled successfully",
                order,
            });
        } catch (error) {
            if (error.name === "CastError") {
                return res.status(400).json({ message: "Invalid order ID" });
            }
            return res.status(500).json({ message: "Failed to cancel order" });
        }
    },

    // ---------------- ADMIN ----------------

    // GET /api/orders/admin?status=&paymentStatus=&from=&to=&page=&limit=
    getAllOrdersAdmin: async (req, res) => {
        try {
            const { error, value } = adminOrdersQuerySchema.validate(req.query);
            if (error) {
                return res.status(400).json({ message: error.details[0].message });
            }

            const page = value.page || 1;
            const limit = value.limit || 10;
            const skip = (page - 1) * limit;

            const filter = {};
            if (value.status) filter.status = value.status;
            if (value.paymentStatus) filter.paymentStatus = value.paymentStatus;
            if (value.from || value.to) {
                filter.createdAt = {};
                if (value.from) filter.createdAt.$gte = value.from;
                if (value.to) {
                    const end = new Date(value.to);
                    // a date without time means the whole day
                    if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) end.setUTCHours(23, 59, 59, 999);
                    filter.createdAt.$lte = end;
                }
            }

            const [orders, total] = await Promise.all([
                Order.find(filter)
                    .populate("user", "username email phone")
                    .sort({ createdAt: -1 })
                    .skip(skip)
                    .limit(limit),
                Order.countDocuments(filter),
            ]);

            return res.status(200).json({
                total,
                page,
                pages: Math.ceil(total / limit),
                count: orders.length,
                orders,
            });
        } catch (error) {
            return res.status(500).json({ message: "Failed to retrieve orders" });
        }
    },

    // GET /api/orders/admin/:id
    getOrderByIdAdmin: async (req, res) => {
        try {
            const { id } = req.params;
            if (!mongoose.isValidObjectId(id)) {
                return res.status(400).json({ message: "Invalid order ID" });
            }

            const order = await Order.findById(id).populate("user", "username email phone address");
            if (!order) {
                return res.status(404).json({ message: "Order not found" });
            }

            return res.status(200).json({ order });
        } catch (error) {
            return res.status(500).json({ message: "Failed to retrieve order" });
        }
    },

    // PATCH /api/orders/admin/:id/status   body: { status, adminNote }
    updateOrderStatus: async (req, res) => {
        try {
            const { id } = req.params;
            if (!mongoose.isValidObjectId(id)) {
                return res.status(400).json({ message: "Invalid order ID" });
            }

            const { status, adminNote } = req.body;

            const order = await Order.findById(id).populate("user", "username email");
            if (!order) {
                return res.status(404).json({ message: "Order not found" });
            }

            if (order.status === status) {
                return res.status(400).json({ message: `Order is already ${status}` });
            }
            if (order.status === "cancelled") {
                return res.status(400).json({ message: "A cancelled order cannot be changed" });
            }

            // if admin cancels, give the stock back (same as cancelOrder)
            if (status === "cancelled") {
                for (const item of order.items) {
                    if (item.product) {
                        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
                    }
                }
                order.cancelledAt = new Date();
            }

            order.status = status;
            if (adminNote !== undefined) order.adminNote = adminNote;
            await order.save(); // pre-save sets deliveredAt / cancelledAt

            const emailSent = order.user?.email ? await notifyStatus(order.user.email, order) : false;

            return res.status(200).json({
                message: "Order status updated successfully",
                emailSent,
                order,
            });
        } catch (error) {
            return res.status(500).json({ message: "Failed to update order status" });
        }
    },
};

module.exports = orderController;
