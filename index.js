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

app.disable("x-powered-by");
app.set("trust proxy", 1);

// Basic security headers (Express 5 compatible, zero extra dependencies)
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
});

const allowedOrigins = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(",").map((o) => o.trim()).filter(Boolean)
    : null;

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || !allowedOrigins || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(null, true); // fallback permissive if same deployment/Swagger UI
        },
        credentials: true,
    })
);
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

app.use(express.json({ limit: "1mb" }));

// Express-5-safe NoSQL operator sanitizer for req.body & req.params
const sanitizeNoSql = (obj) => {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) {
        obj.forEach(sanitizeNoSql);
        return;
    }
    for (const key of Object.keys(obj)) {
        if (key.startsWith("$") || key.includes(".")) {
            delete obj[key];
        } else {
            sanitizeNoSql(obj[key]);
        }
    }
};

app.use((req, res, next) => {
    sanitizeNoSql(req.body);
    sanitizeNoSql(req.params);
    next();
});

// Lightweight in-memory rate limiter for Auth/OTP endpoints
const authRateMap = new Map();
app.use("/api/auth", (req, res, next) => {
    if (process.env.NODE_ENV === "test") return next();
    const ip = req.ip || "unknown";
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const maxRequests = 60;
    const entry = authRateMap.get(ip);
    if (!entry || now > entry.resetAt) {
        authRateMap.set(ip, { count: 1, resetAt: now + windowMs });
        return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
        return res.status(429).json({
            success: false,
            message: "Too many authentication requests, please try again later",
        });
    }
    return next();
});

app.get("/", (req, res) => {
    res.status(200).json({ success: true, message: "Ecommerce API is running" });
});

app.get("/health", (req, res) => {
    res.status(200).json({ success: true, status: "ok", message: "Ecommerce API is running" });
});

app.get("/openapi.json", (req, res) => {
    res.status(200).json(swaggerDocument);
});

const SWAGGER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14";
app.get(["/api-docs", "/api-docs/"], (req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Ecommerce API - Swagger UI</title>
  <link rel="stylesheet" href="${SWAGGER_CDN}/swagger-ui.min.css" />
  <style>body { margin: 0; background: #fafafa; }</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_CDN}/swagger-ui-bundle.min.js"></script>
  <script src="${SWAGGER_CDN}/swagger-ui-standalone-preset.min.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: "/openapi.json",
        dom_id: "#swagger-ui",
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: "StandaloneLayout",
      });
    };
  </script>
</body>
</html>`);
});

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

if (require.main === module && !process.env.VERCEL) {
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
