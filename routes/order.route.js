const express = require("express");
const router = express.Router();
const orderController = require("../controllers/order.controller");
const { authintication } = require("../middleware/authintication.middleware");

router.post("/", authintication, orderController.createOrder);
router.get("/my", authintication, orderController.getMyOrders);
router.get("/my/:id", authintication, orderController.getOrderById);
router.patch("/my/:id/cancel", authintication, orderController.cancelOrder);

module.exports = router;
