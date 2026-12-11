const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
    },
    name: {
        type: String,
    },
    image: {
        type: String,
        default: "",
    },
    price: {
        type: Number,
        required: true,
        min: 0,
    },
    quantity: {
        type: Number,
        required: true,
        default: 1,
        min: 1,
    },
});

const cartSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },
        items: [cartItemSchema],
        coupon: {
            code: { type: String, uppercase: true },
            discountType: { type: String, enum: ["percentage", "fixed"] },
            discountValue: { type: Number, default: 0 },
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

cartSchema.virtual("subtotal").get(function () {
    return Math.round(
        this.items.reduce((acc, item) => acc + item.price * item.quantity, 0) * 100
    ) / 100;
});

cartSchema.virtual("discountAmount").get(function () {
    if (!this.coupon || !this.coupon.discountValue) {
        return 0;
    }
    if (this.coupon.discountType === "percentage") {
        return Math.round(((this.subtotal * this.coupon.discountValue) / 100) * 100) / 100;
    }
    if (this.coupon.discountType === "fixed") {
        return Math.min(this.coupon.discountValue, this.subtotal);
    }
    return 0;
});

cartSchema.virtual("total").get(function () {
    const finalTotal = Math.round((this.subtotal - this.discountAmount) * 100) / 100;
    return finalTotal > 0 ? finalTotal : 0;
});

cartSchema.virtual("itemCount").get(function () {
    if (!this.items) return 0;
    return this.items.reduce((acc, item) => acc + item.quantity, 0);
});

const Cart = mongoose.models.Cart || mongoose.model("Cart", cartSchema);

module.exports = Cart;
