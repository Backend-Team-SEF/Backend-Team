require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./docs/swagger.json");
const connectDB = require("./DB/connection");
const routers = require("./routes/index.route");
const orderController = require("./controllers/order.controller");
const { notFound, errorHandler } = require("./middleware/error.middleware");

const app = express();
const port = process.env.PORT || 5000;

app.set("trust proxy", 1);
app.use(cors({ origin: true, credentials: true }));
app.use(morgan("dev"));
app.use(cookieParser());

// Stripe Webhook MUST receive the raw request body before express.json()
app.post(
    "/api/orders/webhook",
    express.raw({ type: "application/json" }),
    async (req, res, next) => {
        try {
            await connectDB();
            return orderController.stripeWebhook(req, res, next);
        } catch (err) {
            return next(err);
        }
    }
);

app.use(express.json());

app.get("/", (req, res) => {
    res.status(200).json({ success: true, message: "Ecommerce API is running" });
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Ensure DB connection is ready on every serverless request (Vercel-safe)
app.use("/api", async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        next(err);
    }
});

app.use("/api", routers);

app.use(notFound);
app.use(errorHandler);

if (process.env.NODE_ENV !== "production" || !process.env.VERCEL) {
    connectDB()
        .then(() => {
            app.listen(port, () => {
                console.log(`Server running on port ${port} successfully`);
            });
        })
        .catch((err) => {
            console.error("Failed to start server:", err.message);
        });
}

module.exports = app;
