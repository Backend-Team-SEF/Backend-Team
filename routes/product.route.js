const express = require("express");
const productController = require("../controllers/product.controller");
const upload = require("../middleware/upload");
const { authintication, AminAuthintication } = require("../middleware/authintication.middleware");
const {
    createProductSchema,
    updateProductSchema,
    reviewSchema,
} = require("../validation/product.validation");

const router = express.Router();

const validate = (schema) => (req, res, next) => {
    try {
        const { error, value } = schema.validate(req.body);
        if (error) {
            return res.status(400).send({ message: error.details[0].message });
        }
        req.body = value;
        next();
    } catch (error) {
        return res.status(500).send({ message: error.message });
    }
};

router.get("/", productController.getAllProducts);
router.get("/search", productController.searchProducts);
router.get("/:id", productController.getProductById);

router.post("/", AminAuthintication, upload.array("images", 5), validate(createProductSchema), productController.createProduct);
router.put("/update/:id", AminAuthintication, upload.array("images", 5), validate(updateProductSchema), productController.updateProduct);
router.delete("/:id", AminAuthintication, productController.deleteProduct);

router.get("/:id/reviews", productController.getProductReviews);
router.post("/:id/reviews", authintication, validate(reviewSchema), productController.addReview);
router.delete("/:id/reviews/:rid", authintication, productController.deleteReview);

module.exports = router;
