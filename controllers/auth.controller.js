const User = require("../models/User.model");
const jwt = require("jsonwebtoken");

const authController = {
    register: async (req, res) => {
        try {
            const checkemail = await User.findOne({ email: req.body.email.toLowerCase() });
            if (checkemail) {
                return res.status(409).send({ message: "Email already belongs to another user" });
            }
            const user = new User(req.body);
            await user.save();
            return res.status(201).send({ message: "Account created successfully" });
        } catch (err) {
            return res.status(500).send({ message: err.message });
        }
    },

    login: async (req, res) => {
        try {
            const user = await User.findOne({ email: req.body.email.toLowerCase() });
            if (!user) {
                return res.status(401).send({ message: "Invalid email or password" });
            }
            const isMatch = await user.comparePassword(req.body.password);
            if (!isMatch) {
                return res.status(401).send({ message: "Invalid email or password" });
            }

            const secretKey = process.env.JWT_SECRET || process.env.SECRET_KEY;
            const expiresIn = process.env.JWT_EXPIRE || "7d";
            const token = jwt.sign({ id: user._id }, secretKey, { expiresIn });

            res.cookie("access_token", `Bearer ${token}`, {
                maxAge: 1000 * 60 * 60 * 24 * 7,
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
            });
            user.tokens.push(token);
            await user.save();
            return res.status(200).send({ message: "Login successful", token });
        } catch (error) {
            return res.status(500).send({ message: error.message });
        }
    },

    logout: async (req, res) => {
        try {
            res.clearCookie("access_token");
            return res.status(200).send({ message: "Logout successful" });
        } catch (error) {
            return res.status(500).send({ message: error.message });
        }
    },
};

module.exports = authController;
