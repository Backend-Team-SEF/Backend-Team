const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        items: [
            {
                product: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Product",
                },
                name: {
                    type: String,
                    required: true,
                    trim: true,
                },
                price: {
                    type: Number,
                    required: true,
                    min: 0,
                },
                quantity: {
                    type: Number,
                    required: true,
                    min: 1,
                },
                image: {
                    type: String,
                    default: "",
                },
            },
        ],
        shippingAddress: {
            fullName: { type: String, required: true, trim: true },
            phone: { type: String, required: true, trim: true },
            country: { type: String, default: "Egypt", trim: true },
            city: { type: String, required: true, trim: true },
            address: { type: String, required: true, trim: true },
            postalCode: { type: String, default: "", trim: true },
        },
        paymentMethod: {
            type: String,
            enum: ["cash", "stripe", "paymob", "paypal"],
            default: "cash",
        },
        paymentStatus: {
            type: String,
            enum: ["pending", "paid", "failed", "refunded"],
            default: "pending",
        },
        transactionId: {
            type: String,
            default: null,
        },
        subtotal: {
            type: Number,
            required: true,
            min: 0,
        },
        shippingFee: {
            type: Number,
            default: function () {
                return this.subtotal >= 1000 ? 0 : 50;
            },
            min: 0,
        },
        tax: {
            type: Number,
            default: function () {
                const taxable = Math.max(0, (this.subtotal || 0) - (this.discount || 0));
                return Math.round(taxable * 0.14 * 100) / 100;
            },
            min: 0,
        },
        discount: {
            type: Number,
            default: 0,
            min: 0,
        },
        totalPrice: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },
        status: {
            type: String,
            enum: [
                "pending",
                "confirmed",
                "processing",
                "shipped",
                "delivered",
                "cancelled",
                "returned",
            ],
            default: "pending",
        },
        paidAt: { type: Date },
        deliveredAt: { type: Date },
        cancelledAt: { type: Date },
        customerNote: { type: String, maxlength: 1000 },
        adminNote: { type: String, maxlength: 1000 },
    },
    { timestamps: true }
);

orderSchema.pre("validate", function () {
    const rawTotal =
        (this.subtotal || 0) +
        (this.shippingFee || 0) +
        (this.tax || 0) -
        (this.discount || 0);
    this.totalPrice = Math.max(0, Math.round(rawTotal * 100) / 100);
});

orderSchema.pre("save", function () {
    const rawTotal =
        (this.subtotal || 0) +
        (this.shippingFee || 0) +
        (this.tax || 0) -
        (this.discount || 0);
    this.totalPrice = Math.max(0, Math.round(rawTotal * 100) / 100);

    if (this.status === "delivered" && !this.deliveredAt) {
        this.deliveredAt = new Date();
    }
    if (this.status === "cancelled" && !this.cancelledAt) {
        this.cancelledAt = new Date();
    }
    if (this.paymentStatus === "paid" && !this.paidAt) {
        this.paidAt = new Date();
    }
});

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
module.exports = Order;
