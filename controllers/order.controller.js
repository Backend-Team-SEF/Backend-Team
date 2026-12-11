const mongoose = require("mongoose");
const Order = require("../models/Order.model");
const Cart = require("../models/Cart.model");
const Product = require("../models/Product.model");
const { adminOrdersQuerySchema } = require("../validation/order.validation");
const { sendOrderConfirmationEmail, sendOrderStatusEmail } = require("../utils/sendEmail");

const getStripe = () => {
    if (!process.env.STRIPE_SECRET_KEY) return null;
    return require("stripe")(process.env.STRIPE_SECRET_KEY);
};

const ALLOWED_STATUS_TRANSITIONS = {
    pending: ["confirmed", "processing", "shipped", "delivered", "cancelled"],
    confirmed: ["processing", "shipped", "delivered", "cancelled"],
    processing: ["shipped", "delivered", "cancelled"],
    shipped: ["delivered", "returned"],
    delivered: ["returned"],
    cancelled: [],
    returned: [],
};

const restoreOrderStock = async (items, sessionOpts = {}) => {
    for (const item of items || []) {
        if (item.product) {
            await Product.updateOne(
                { _id: item.product },
                { $inc: { stock: item.quantity } },
                sessionOpts
            );
        }
    }
};

// Runs a callback inside a Mongoose transaction; gracefully falls back if MongoDB is standalone (no replica set)
const runWithTransaction = async (work) => {
    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const result = await work(session);
        await session.commitTransaction();
        return result;
    } catch (err) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }
        const msg = err?.message || "";
        if (
            msg.includes("Transaction numbers are only allowed on a replica set") ||
            msg.includes("replica set")
        ) {
            return await work(null);
        }
        throw err;
    } finally {
        session.endSession();
    }
};

const notifyEmailSafe = async (fn, email, order) => {
    try {
        if (!email || typeof fn !== "function") return false;
        const result = await fn(email, order);
        return Boolean(result);
    } catch (err) {
        console.error("Order email failed:", err.message);
        return false;
    }
};

const orderController = {
    // POST /api/orders — Create order from user's Cart inside a Transaction
    createOrder: async (req, res) => {
        try {
            const { shippingAddress, paymentMethod = "cash", customerNote } = req.body;

            let cartSnapshot = null;

            const order = await runWithTransaction(async (session) => {
                const sessionOpts = session ? { session } : {};

                const cart = await Cart.findOne({ user: req.user._id }, null, sessionOpts);
                if (!cart || !cart.items || cart.items.length === 0) {
                    const err = new Error("Your cart is empty");
                    err.statusCode = 400;
                    throw err;
                }

                cartSnapshot = {
                    items: cart.items.map((i) => ({
                        product: i.product,
                        name: i.name,
                        image: i.image,
                        price: i.price,
                        quantity: i.quantity,
                    })),
                    coupon: cart.coupon && cart.coupon.code ? { ...cart.coupon.toObject?.() || cart.coupon } : undefined,
                };

                const orderItems = [];
                let subtotal = 0;

                for (const cartItem of cart.items) {
                    const product = await Product.findOneAndUpdate(
                        {
                            _id: cartItem.product,
                            isActive: { $ne: false },
                            stock: { $gte: cartItem.quantity },
                        },
                        { $inc: { stock: -cartItem.quantity } },
                        { ...sessionOpts, new: true }
                    );

                    if (!product) {
                        const existing = await Product.findById(cartItem.product, null, sessionOpts);
                        let message = "One of the products in your cart no longer exists";
                        let statusCode = 404;
                        if (existing) {
                            statusCode = 400;
                            message =
                                existing.isActive === false
                                    ? `Product "${existing.name}" is currently unavailable`
                                    : `Insufficient stock for "${existing.name}". Available: ${existing.stock}`;
                        }
                        const err = new Error(message);
                        err.statusCode = statusCode;
                        throw err;
                    }

                    const effectivePrice =
                        product.discountPrice > 0 && product.discountPrice < product.price
                            ? product.discountPrice
                            : product.price;

                    subtotal += effectivePrice * cartItem.quantity;

                    orderItems.push({
                        product: product._id,
                        name: product.name,
                        price: effectivePrice,
                        quantity: cartItem.quantity,
                        image: product.images?.[0]?.url || cartItem.image || "",
                    });
                }

                subtotal = Math.round(subtotal * 100) / 100;

                let discount = 0;
                if (cart.coupon && cart.coupon.discountValue > 0) {
                    if (cart.coupon.discountType === "percentage") {
                        discount = Math.round(((subtotal * cart.coupon.discountValue) / 100) * 100) / 100;
                    } else if (cart.coupon.discountType === "fixed") {
                        discount = Math.min(cart.coupon.discountValue, subtotal);
                    }
                }

                const shippingFee = subtotal >= 1000 ? 0 : 50;
                const taxableAmount = Math.max(0, subtotal - discount);
                const tax = Math.round(taxableAmount * 0.14 * 100) / 100;
                const totalPrice = Math.max(
                    0,
                    Math.round((subtotal + shippingFee + tax - discount) * 100) / 100
                );

                const [createdOrder] = await Order.create(
                    [
                        {
                            user: req.user._id,
                            items: orderItems,
                            shippingAddress,
                            paymentMethod,
                            customerNote,
                            subtotal,
                            shippingFee,
                            tax,
                            discount,
                            totalPrice,
                        },
                    ],
                    sessionOpts
                );

                // Clear cart inside the same transaction
                cart.items = [];
                cart.coupon = undefined;
                await cart.save(sessionOpts);

                return createdOrder;
            });

            // Optional Stripe PaymentIntent creation when paymentMethod === "stripe"
            let clientSecret = null;
            if (paymentMethod === "stripe") {
                const stripe = getStripe();
                if (!stripe) {
                    return res.status(201).json({
                        message: "Order created, but Stripe is not configured on the server (missing STRIPE_SECRET_KEY)",
                        order,
                    });
                }

                try {
                    const paymentIntent = await stripe.paymentIntents.create({
                        amount: Math.max(50, Math.round(order.totalPrice * 100)),
                        currency: "egp",
                        metadata: {
                            orderId: order._id.toString(),
                            userId: req.user._id.toString(),
                        },
                    });

                    order.transactionId = paymentIntent.id;
                    await order.save();
                    clientSecret = paymentIntent.client_secret;
                } catch (stripeError) {
                    // Compensate atomically: restore stock, restore cart, and remove failed order
                    await runWithTransaction(async (session) => {
                        const sessionOpts = session ? { session } : {};
                        await restoreOrderStock(order.items, sessionOpts);
                        await Order.deleteOne({ _id: order._id }, sessionOpts);
                        if (cartSnapshot) {
                            await Cart.findOneAndUpdate(
                                { user: req.user._id },
                                {
                                    $set: {
                                        items: cartSnapshot.items,
                                        ...(cartSnapshot.coupon ? { coupon: cartSnapshot.coupon } : {}),
                                    },
                                },
                                { ...sessionOpts, upsert: true }
                            );
                        }
                    });

                    console.error("Stripe PaymentIntent creation failed:", stripeError.message);
                    return res.status(502).json({
                        message: "Failed to initialize Stripe payment. Stock and cart have been restored.",
                    });
                }
            }

            const emailSent = await notifyEmailSafe(
                sendOrderConfirmationEmail,
                req.user?.email,
                order
            );

            return res.status(201).json({
                message: "Order created successfully",
                emailSent,
                ...(clientSecret ? { clientSecret } : {}),
                order,
            });
        } catch (error) {
            if (error.statusCode) {
                return res.status(error.statusCode).json({ message: error.message });
            }
            if (error.name === "ValidationError") {
                return res.status(400).json({ message: error.message });
            }
            console.error("createOrder error:", error.message);
            return res.status(500).json({ message: "Failed to create order" });
        }
    },

    // GET /api/orders/my — Get logged-in user's orders
    getMyOrders: async (req, res) => {
        try {
            const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
            const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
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

    // GET /api/orders/my/:id — Get one order belonging to the logged-in user
    getOrderById: async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({ message: "Invalid order ID" });
            }

            const order = await Order.findOne({
                _id: req.params.id,
                user: req.user._id,
            });

            if (!order) {
                return res.status(404).json({ message: "Order not found" });
            }

            return res.status(200).json({ order });
        } catch (error) {
            return res.status(500).json({ message: "Failed to retrieve order" });
        }
    },

    // PATCH /api/orders/my/:id/cancel — Cancel order & restore stock inside a Transaction
    cancelOrder: async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({ message: "Invalid order ID" });
            }

            const order = await runWithTransaction(async (session) => {
                const sessionOpts = session ? { session } : {};

                const existing = await Order.findOne(
                    { _id: req.params.id, user: req.user._id },
                    null,
                    sessionOpts
                );

                if (!existing) {
                    const err = new Error("Order not found");
                    err.statusCode = 404;
                    throw err;
                }

                if (!["pending", "confirmed"].includes(existing.status)) {
                    const err = new Error(
                        `Cannot cancel an order with status "${existing.status}"`
                    );
                    err.statusCode = 400;
                    throw err;
                }

                await restoreOrderStock(existing.items, sessionOpts);

                if (
                    existing.paymentMethod === "stripe" &&
                    existing.paymentStatus === "paid" &&
                    existing.transactionId
                ) {
                    const stripe = getStripe();
                    if (stripe) {
                        await stripe.refunds.create({ payment_intent: existing.transactionId });
                        existing.paymentStatus = "refunded";
                    }
                }

                existing.status = "cancelled";
                existing.cancelledAt = new Date();
                await existing.save(sessionOpts);

                return existing;
            });

            const emailSent = await notifyEmailSafe(
                sendOrderStatusEmail,
                req.user?.email,
                order
            );

            return res.status(200).json({
                message: "Order cancelled successfully",
                emailSent,
                order,
            });
        } catch (error) {
            if (error.statusCode) {
                return res.status(error.statusCode).json({ message: error.message });
            }
            return res.status(500).json({ message: "Failed to cancel order" });
        }
    },

    // POST /api/orders/webhook — Stripe Webhook handler (requires raw body)
    stripeWebhook: async (req, res) => {
        const stripe = getStripe();
        if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
            return res.status(503).json({ message: "Stripe webhook is not configured" });
        }

        const sig = req.headers["stripe-signature"];
        let event;

        try {
            event = stripe.webhooks.constructEvent(
                req.body,
                sig,
                process.env.STRIPE_WEBHOOK_SECRET
            );
        } catch (err) {
            return res.status(400).send(`Webhook Error: ${err.message}`);
        }

        try {
            if (event.type === "payment_intent.succeeded") {
                const pi = event.data.object;
                const order =
                    (await Order.findOne({ transactionId: pi.id }).populate("user", "email")) ||
                    (pi.metadata?.orderId
                        ? await Order.findById(pi.metadata.orderId).populate("user", "email")
                        : null);

                if (order) {
                    order.paymentStatus = "paid";
                    order.paidAt = new Date();
                    order.transactionId = pi.id;
                    if (order.status === "pending") {
                        order.status = "confirmed";
                    }
                    await order.save();
                    await notifyEmailSafe(sendOrderStatusEmail, order.user?.email, order);
                }
            } else if (event.type === "payment_intent.payment_failed") {
                const pi = event.data.object;
                const updatedOrder = await runWithTransaction(async (session) => {
                    const sessionOpts = session ? { session } : {};
                    const order =
                        (await Order.findOne({ transactionId: pi.id }, null, sessionOpts).populate(
                            "user",
                            "email"
                        )) ||
                        (pi.metadata?.orderId
                            ? await Order.findById(pi.metadata.orderId, null, sessionOpts).populate(
                                  "user",
                                  "email"
                              )
                            : null);

                    if (!order) return null;

                    order.paymentStatus = "failed";
                    // Restore stock atomically only if order was not already cancelled/returned
                    if (!["cancelled", "returned"].includes(order.status)) {
                        await restoreOrderStock(order.items, sessionOpts);
                        order.status = "cancelled";
                        order.cancelledAt = new Date();
                    }
                    await order.save(sessionOpts);
                    return order;
                });

                if (updatedOrder) {
                    await notifyEmailSafe(sendOrderStatusEmail, updatedOrder.user?.email, updatedOrder);
                }
            } else if (event.type === "charge.refunded") {
                const charge = event.data.object;
                if (charge.payment_intent) {
                    const order = await Order.findOne({ transactionId: charge.payment_intent });
                    if (order) {
                        order.paymentStatus = "refunded";
                        await order.save();
                    }
                }
            }

            return res.status(200).json({ received: true });
        } catch (err) {
            console.error("Stripe webhook processing error:", err.message);
            return res.status(500).json({ message: "Webhook handler failed" });
        }
    },

    // ---------------- ADMIN (from Amina's branch) ----------------

    // GET /api/orders/admin?status=&paymentStatus=&from=&to=&startDate=&endDate=&page=&limit=
    getAllOrdersAdmin: async (req, res) => {
        try {
            const { error, value } = adminOrdersQuerySchema.validate(req.query);
            if (error) {
                return res.status(400).json({ message: error.details[0].message });
            }

            const fromDate = value.from || value.startDate;
            const toDate = value.to || value.endDate;
            const rawToStr = req.query.to || req.query.endDate || "";

            if (fromDate && toDate && toDate < fromDate) {
                return res.status(400).json({
                    message: "End date must be greater than or equal to start date",
                });
            }

            const page = value.page || 1;
            const limit = value.limit || 10;
            const skip = (page - 1) * limit;

            const filter = {};
            if (value.status) filter.status = value.status;
            if (value.paymentStatus) filter.paymentStatus = value.paymentStatus;
            if (fromDate || toDate) {
                filter.createdAt = {};
                if (fromDate) filter.createdAt.$gte = fromDate;
                if (toDate) {
                    const end = new Date(toDate);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(String(rawToStr).trim())) {
                        end.setUTCHours(23, 59, 59, 999);
                    }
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

            const order = await runWithTransaction(async (session) => {
                const sessionOpts = session ? { session } : {};

                const existing = await Order.findById(id, null, sessionOpts).populate(
                    "user",
                    "username email"
                );
                if (!existing) {
                    const err = new Error("Order not found");
                    err.statusCode = 404;
                    throw err;
                }

                if (existing.status === status) {
                    const err = new Error(`Order is already ${status}`);
                    err.statusCode = 400;
                    throw err;
                }

                const allowedNext = ALLOWED_STATUS_TRANSITIONS[existing.status] || [];
                if (!allowedNext.includes(status)) {
                    const err = new Error(
                        `Invalid status transition from "${existing.status}" to "${status}"`
                    );
                    err.statusCode = 400;
                    throw err;
                }

                if (status === "cancelled" || status === "returned") {
                    await restoreOrderStock(existing.items, sessionOpts);
                    if (status === "cancelled") {
                        existing.cancelledAt = new Date();
                    }
                    if (
                        existing.paymentMethod === "stripe" &&
                        existing.paymentStatus === "paid" &&
                        existing.transactionId
                    ) {
                        const stripe = getStripe();
                        if (stripe) {
                            await stripe.refunds.create({ payment_intent: existing.transactionId });
                            existing.paymentStatus = "refunded";
                        }
                    }
                }

                if (
                    status === "delivered" &&
                    existing.paymentMethod === "cash" &&
                    existing.paymentStatus === "pending"
                ) {
                    existing.paymentStatus = "paid";
                    existing.paidAt = new Date();
                }

                existing.status = status;
                if (adminNote !== undefined) existing.adminNote = adminNote;
                await existing.save(sessionOpts);

                return existing;
            });

            const emailSent = await notifyEmailSafe(
                sendOrderStatusEmail,
                order.user?.email,
                order
            );

            return res.status(200).json({
                message: "Order status updated successfully",
                emailSent,
                order,
            });
        } catch (error) {
            if (error.statusCode) {
                return res.status(error.statusCode).json({ message: error.message });
            }
            return res.status(500).json({ message: "Failed to update order status" });
        }
    },
};

module.exports = orderController;
