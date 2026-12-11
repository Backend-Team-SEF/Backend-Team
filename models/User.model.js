const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        username: { required: true, trim: true, type: String },
        email: { required: true, trim: true, type: String, unique: true, lowercase: true },
        password: { required: true, trim: true, type: String, minlength: 8 },
        phone: { type: String },
        avatar: { type: String },
        role: { type: String, enum: ["admin", "Admin", "customer"], default: "customer" },
        address: [{ type: String }],
        wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
        isVerified: { type: Boolean, default: false },
        resetPasswordToken: { type: String },
        resetPasswordExpire: { type: Date },
        tokens: [{ type: String, trim: true }],
    },
    { timestamps: true }
);

userSchema.pre("save", async function () {
    if (this.isModified("password") && !/^\$2[aby]\$\d{2}\$/.test(this.password)) {
        this.password = await bcrypt.hash(this.password, 8);
    }
});

userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.models.User || mongoose.model("User", userSchema);
module.exports = User;
