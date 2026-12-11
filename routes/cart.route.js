const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cart.controller");
const { authintication } = require("../middleware/authintication.middleware");
const validateBody = require("../middleware/validateBody.middleware");
const {
    addToCartSchema,
    updateCartItemSchema,
    applyCouponSchema,
} = require("../validation/cart.validation");

router.use(authintication);

router.get("/", cartController.getCart);
router.post("/items", validateBody(addToCartSchema), cartController.addCart);
router.patch("/items", validateBody(updateCartItemSchema), cartController.updateCartItem);
router.delete("/items/:productId", cartController.removeFromCart);
router.post("/coupon", validateBody(applyCouponSchema), cartController.applyCoupon);
router.delete("/coupon", cartController.removeCoupon);
router.delete("/clear", cartController.clearCart);

module.exports = router;
