const express = require("express");
const router = express.Router();
const orderController = require("../controllers/order.controller");
const { authintication, AminAuthintication } = require("../middleware/authintication.middleware");
const validateBody = require("../middleware/validateBody.middleware");
const { updateOrderStatusSchema } = require("../validation/order.validation");

router.post("/", authintication, orderController.createOrder);
router.get("/my", authintication, orderController.getMyOrders);
router.get("/my/:id", authintication, orderController.getOrderById);
router.patch("/my/:id/cancel", authintication, orderController.cancelOrder);


// Admin routes (Admin only)
router.get("/admin", AminAuthintication, orderController.getAllOrdersAdmin);
router.get("/admin/:id", AminAuthintication, orderController.getOrderByIdAdmin);
router.patch("/admin/:id/status", AminAuthintication, validateBody(updateOrderStatusSchema), orderController.updateOrderStatus);

module.exports = router;
