const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cart.controller");
const { authintication } = require("../middleware/authintication.middleware");

router.use(authintication);

router.get("/", cartController.getCart);
router.post("/items", cartController.addCart);
router.patch("/items", cartController.updateCartItem);
router.delete("/items/:productId", cartController.removeCartItem);
router.post("/coupon", cartController.applyCoupon);
router.delete("/coupon", cartController.removeCoupon);
router.delete("/clear", cartController.clearCart);

module.exports = router;
