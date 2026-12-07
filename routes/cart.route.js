const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cart.controller");
const { authintication } = require("../middleware/authintication.middleware");

router.get("/", authintication, cartController.getCart);
router.post("/items", authintication, cartController.addCart);
router.patch("/items", authintication, cartController.updateCartItem);
router.delete("/items/:productId", authintication, cartController.removeFromCart);
router.post("/coupon", authintication, cartController.applyCoupon);
router.delete("/coupon", authintication, cartController.removeCoupon);
router.delete("/clear", authintication, cartController.clearCart);

module.exports = router;