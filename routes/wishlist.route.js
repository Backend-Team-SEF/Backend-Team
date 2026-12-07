const express = require("express");
const router = express.Router();
const wishlistController = require("../controllers/wishlist.controller");
const { authintication } = require("../middleware/authintication.middleware");

router.get("/", authintication, wishlistController.getWishlist);
router.post("/", authintication, wishlistController.addToWishlist);
router.delete("/clear", authintication, wishlistController.clearWishlist);
router.delete("/:productId", authintication, wishlistController.removeFromWishlist);

module.exports = router;