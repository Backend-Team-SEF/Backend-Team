const express = require("express");
const router = express.Router();
const wishlistController = require("../controllers/wishlist.controller");
const { authintication } = require("../middleware/authintication.middleware");

router.use(authintication);

router.get("/", wishlistController.getWishlist);
router.get("/my", wishlistController.getWishlist);

router.post("/", wishlistController.addToWishlist);
router.post("/add/:productId", wishlistController.addToWishlist);

router.delete("/clear", wishlistController.clearWishlist);
router.delete("/remove/:productId", wishlistController.removeFromWishlist);
router.delete("/:productId", wishlistController.removeFromWishlist);

module.exports = router;
