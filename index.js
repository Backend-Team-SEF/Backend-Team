require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./docs/swagger.json");
const routers = require("./routes/index.route");
const cartRouter = require("./routes/cart.route");
const wishlistRouter = require("./routes/wishlist.route");
const { notFound, errorHandler } = require("./middleware/error.middleware");

require("./DB/connection");

const app = express();
const port = process.env.PORT || 5000;

app.set("trust proxy", 1);
app.use(cors({ origin: true, credentials: true }));
app.use(morgan("dev"));
app.use(cookieParser());
app.use(express.json());

app.get("/", (req, res) => {
    res.status(200).json({ success: true, message: "Ecommerce API is running" });
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use("/api", routers);
app.use("/carts", cartRouter);
app.use("/wishlists", wishlistRouter);

app.use(notFound);
app.use(errorHandler);

if (process.env.NODE_ENV !== "production" || !process.env.VERCEL) {
    app.listen(port, () => {
        console.log(`Server running on port ${port} successfully`);
    });
}

module.exports = app;