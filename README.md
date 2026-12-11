# Ecommerce API

E-commerce REST API built with Express & MongoDB, featuring 40+ endpoints for transactional order processing, Cloudinary image management, smart stock management, automated emails, Stripe payments, and admin analytics.

[![Live](https://img.shields.io/badge/Live-Vercel-000000?style=flat&logo=vercel&logoColor=white)](https://backend-team-six.vercel.app)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-000000?style=flat&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=flat&logo=stripe&logoColor=white)](https://stripe.com/)

## Live Links

| Resource | URL |
|---|---|
| Production API | https://backend-team-six.vercel.app |
| Swagger UI (OpenAPI 3.0) | https://backend-team-six.vercel.app/api-docs |
| Postman Collection | [Ecommerce-API.postman_collection.json](./docs/Ecommerce-API.postman_collection.json) |

## Features

- **Authentication** — OTP-based email verification on signup, JWT auth via an HTTP-only cookie, and a forgot/reset password flow
- **Products** — full CRUD, Cloudinary image uploads, category/brand/price filters, full-text search, and a review system
- **Cart** — add/update/remove items with live stock checks, plus a coupon system
- **Orders** — cash or Stripe checkout, atomic stock updates via a MongoDB transaction, cancellation, and a status pipeline from `pending` to `delivered`
- **Stripe integration** — PaymentIntents on checkout, webhook-driven payment confirmation
- **Wishlists** — save and manage favorite products
- **Admin dashboard** — revenue (total/monthly/growth), order counts by status, top-selling products, 7-day revenue chart
- **Transactional emails** — OTP codes, order confirmation, and order status updates

## Tech Stack

| Technology | Purpose |
|---|---|
| Node.js | Runtime |
| Express | Routing, middleware, error handling |
| MongoDB + Mongoose | Database, schemas, validation, hooks |
| JWT | Stateless auth, issued as an HTTP-only cookie |
| bcryptjs | Password and OTP hashing |
| Joi | Request validation |
| Stripe | Online payments and webhooks |
| Cloudinary + Multer | Image upload and storage |
| Nodemailer | Transactional emails |
| Slugify | URL-friendly product slugs |
| cors, cookie-parser, dotenv | Standard Express middleware |

## Project Structure

```text
ecommerce-api/
├── config/             # Cloudinary config
├── models/             # Mongoose schemas (User, Product, Order, Cart, Wishlist, OTP)
├── controllers/        # Business logic per resource
├── routes/             # Express route definitions
├── validation/         # Joi validation schemas
├── middleware/         # Auth, role check, upload, validation, error handling
├── utils/              # AppError, sendEmail, uploadToCloudinary
├── DB/                 # MongoDB connection with serverless caching
├── docs/               # Swagger OpenAPI spec & Postman collection
├── index.js            # Express app entry point
└── vercel.json         # Vercel deployment config
```

## Database Models

- **Six collections** — `User`, `Product`, `Order`, `Cart`, `Wishlist`, and `OTP`
- **Relationships** — A `Cart` and a `Wishlist` each belong to exactly one `User`, with cart totals (`subtotal`, `discountAmount`, `total`) re-computing on every mutation via a Mongoose pre-save middleware
- **Order snapshots** — An `Order`'s `items[]` are a snapshot (name, image, price, quantity) taken at purchase time, independent of later product updates
- **Product analytics** — A `Product`'s `averageRating` and `numReviews` are recalculated whenever a review is added or removed, and `slug` auto-generates on save
- **Validation** — Exact fields, types, and validation rules for every model are in Swagger UI

## API Reference

40+ endpoints across authentication, users, products, carts, orders, wishlists, admin, and the Stripe webhook. Full spec lives in Swagger UI.

- **Spec file:** `docs/swagger.json`
- **Interactive docs:** served at `/api-docs` ([Live Swagger UI](https://backend-team-six.vercel.app/api-docs))

Authentication across the API is a JWT stored in an HTTP-only `access_token` cookie (or `Authorization: Bearer <token>` header), set by `POST /api/auth/login`.

## Business Logic Highlights

- **Order transactions** — `createOrder` and cancellation run inside a single Mongoose session: stock is validated and deducted atomically, cart cleared, and order created.
- **Live stock validation in the cart** — adding or updating a cart item validates live stock availability, while actual stock deduction happens atomically at order creation (and restores automatically on cancellation, return, or Stripe payment failure).
- **Image lifecycle** — product images are uploaded to Cloudinary on create, can be selectively added/removed on update, and are cleaned up on product delete.
- **Stripe webhook** — `payment_intent.succeeded` marks an order paid and confirmed; `payment_intent.payment_failed` cancels the order and restores product stock automatically.
- **Admin dashboard** — built from several aggregation pipelines run in parallel (revenue by period, order counts by status, top products, low-stock warnings).

## Getting Started

```bash
git clone https://github.com/Backend-Team-SEF/Backend-Team.git
cd Backend-Team
npm install
npm run dev
```

## Environment Variables

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

# Database
MONGO_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/ecommerce

# JWT
JWT_SECRET=your_super_secret_key
JWT_EXPIRE=7d

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Email (Nodemailer)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

## Deployment

Deployed on Vercel (`https://backend-team-six.vercel.app`) with MongoDB Atlas, Cloudinary, Gmail SMTP, and Stripe Webhooks (`https://backend-team-six.vercel.app/api/orders/webhook`).
