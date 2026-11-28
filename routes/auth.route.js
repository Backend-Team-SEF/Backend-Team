const express = require("express");
const router = express.Router();
const authController = require("../controllers/auth.controller");
const otpController = require("../controllers/otp.controller");
const userController = require("../controllers/user.controller");
const { registeration, login, validate } = require("../middleware/validation.middleware");
const { authintication } = require("../middleware/authintication.middleware");
const { registerationScema } = require("../validation/authintichation.validation");
const {
    verifyOtpSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
} = require("../validation/otp.validation");

// Auth & OTP endpoints (per specification)
router.post("/register", registeration, authController.register);
router.post("/register/send-otp", validate(registerationScema), otpController.registerWithOtp);
router.post("/verify-otp", validate(verifyOtpSchema), otpController.verifyOtp);
router.post("/login", login, authController.login);
router.post("/logout", authintication, authController.logout);
router.post("/forgot-password/send-otp", validate(forgotPasswordSchema), otpController.forgotPassword);
router.post("/forgot-password/verify-otp", validate(resetPasswordSchema), otpController.resetPassword);
router.get("/me", authintication, userController.getMe);

module.exports = router;
