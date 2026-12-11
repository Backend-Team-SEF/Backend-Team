const mongoose = require("mongoose");
require("dotenv").config();

let cachedPromise = null;

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const mongoUri =
        process.env.MONGO_URI ||
        process.env.DB_CONNECTION_URL ||
        process.env.DB_URL;

    if (!mongoUri) {
        throw new Error("MongoDB URI is not configured in .env (MONGO_URI)");
    }

    if (!cachedPromise) {
        cachedPromise = mongoose
            .connect(mongoUri, {
                serverSelectionTimeoutMS: 10000,
            })
            .then((conn) => {
                console.log("Database Connected Successfully");
                return conn.connection;
            })
            .catch((error) => {
                cachedPromise = null;
                console.error("Database connection failed:", error.message);
                throw error;
            });
    }

    return cachedPromise;
};

module.exports = connectDB;
