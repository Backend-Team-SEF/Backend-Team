const User = require("../models/User.model");
const jwt = require("jsonwebtoken");

const extractToken = (req) => {
    let token = req?.cookies?.access_token?.split(" ")[1];
    if (!token) {
        const authHeader = req.headers.authorization;
        if (authHeader?.startsWith("Bearer ")) {
            token = authHeader.split(" ")[1];
        }
    }
    return token || null;
};

const authController = {
    register: async (req, res, next) => {
        try {
            const email = req.body.email.trim().toLowerCase();
            const checkemail = await User.findOne({ email });
            if (checkemail) {
                return res.status(409).json({
                    success: false,
                    message: "Email already belongs to another user",
                });
            }
            const user = new User({
                username: req.body.username,
                email,
                password: req.body.password,
                phone: req.body.phone,
                avatar: req.body.avatar,
            });
            await user.save();
            return res.status(201).json({
                success: true,
                message: "Account created successfully",
            });
        } catch (err) {
            return next(err);
        }
    },

    login: async (req, res, next) => {
        try {
            const email = req.body.email.trim().toLowerCase();
            const user = await User.findOne({ email });
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password",
                });
            }
            const isMatch = await user.comparePassword(req.body.password);
            if (!isMatch) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password",
                });
            }

            const secretKey = process.env.JWT_SECRET || process.env.SECRET_KEY;
            if (!secretKey) {
                return res.status(500).json({
                    success: false,
                    message: "JWT secret is not configured",
                });
            }
            const expiresIn = process.env.JWT_EXPIRE || "7d";
            const token = jwt.sign({ id: user._id }, secretKey, { expiresIn });

            res.cookie("access_token", `Bearer ${token}`, {
                maxAge: 1000 * 60 * 60 * 24 * 7,
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
            });

            const recentTokens = Array.isArray(user.tokens) ? user.tokens.slice(-9) : [];
            user.tokens = [...recentTokens, token];
            await user.save();

            return res.status(200).json({
                success: true,
                message: "Login successful",
                token,
            });
        } catch (error) {
            return next(error);
        }
    },

    logout: async (req, res, next) => {
        try {
            const token = extractToken(req);
            if (req.user?._id && token) {
                await User.updateOne(
                    { _id: req.user._id },
                    { $pull: { tokens: token } }
                );
            }
            res.clearCookie("access_token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
            });
            return res.status(200).json({
                success: true,
                message: "Logout successful",
            });
        } catch (error) {
            return next(error);
        }
    },
};

module.exports = authController;
