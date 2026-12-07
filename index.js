require("dotenv").config()
const express = require("express")
const app = express()
const port = process.env.PORT || 3000
const routers = require("./routes/index.route")
const cookieParse = require("cookie-parser")
app.use(cookieParse())
require("./DB/connection")
app.use(express.json())
app.use("/api", routers)

const cartRouter = require("./routes/cart.route")
app.use("/carts" , cartRouter)

const wishlistRouter = require("./routes/wishlist.route");
app.use("/wishlists", wishlistRouter);

app.listen(port, () => {
    console.log(`server run on port ${port} Successfully`)
})