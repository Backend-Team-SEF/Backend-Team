const express = require("express");
const productController = require("../controllers/product.controller");
const upload = require("../middleware/upload");
const { authintication, AminAuthintication } = require("../middleware/authintication.middleware");
const {
    createProductSchema,
    updateProductSchema,
    reviewSchema,
} = require("../validation/product.validation");

const validateBody = require("../middleware/validateBody.middleware");

const router = express.Router();

router.get("/", productController.getAllProducts);
router.get("/search", productController.searchProducts);
router.get("/:id", productController.getProductById);

router.post("/", AminAuthintication, upload.array("images", 5), validateBody(createProductSchema), productController.createProduct);
router.put("/update/:id", AminAuthintication, upload.array("images", 5), validateBody(updateProductSchema), productController.updateProduct);
router.delete("/:id", AminAuthintication, productController.deleteProduct);

router.get("/:id/reviews", productController.getProductReviews);
router.post("/:id/reviews", authintication, validateBody(reviewSchema), productController.addReview);
router.delete("/:id/reviews/:rid", authintication, productController.deleteReview);

module.exports = router;
