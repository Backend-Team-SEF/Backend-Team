const mongoose = require("mongoose");
require("dotenv").config();

const mongoUri =
    process.env.MONGO_URI ||
    process.env.DB_CONNECTION_URL ||
    process.env.DB_URL;

const connectDB = async () => {
    try {
        if (!mongoUri) {
            throw new Error("MongoDB URI is not configured in .env (MONGO_URI)");
        }
        await mongoose.connect(mongoUri);
        console.log("Database Connected Successfully");
    } catch (error) {
        console.error("Database connection failed:", error.message);
    }
};

connectDB();

module.exports = connectDB;
