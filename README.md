# Ecommerce API

E-commerce REST API built with Express & MongoDB, featuring 40+ endpoints for transactional order processing, Cloudinary image management, smart stock management, automated emails, Stripe payments, and admin analytics.

[Node.js](https://www.google.com/search?q=https%3A%2F%2Fnodejs.org%2F)
[Express](https://www.google.com/search?q=https%3A%2F%2Fexpressjs.com%2F)
[MongoDB](https://www.google.com/search?q=https%3A%2F%2Fwww.mongodb.com%2F)
[Stripe](https://www.google.com/search?q=https%3A%2F%2Fstripe.com%2F)

## Live Links

| Resource | URL | 
| ----- | ----- | 
| **Production API** | https://backend-team-six.vercel.app | 
| **Health Check** | https://backend-team-six.vercel.app/health | 
| **Interactive Swagger UI (OpenAPI 3.0)** | https://backend-team-six.vercel.app/api-docs | 
| **Raw OpenAPI Spec (`openapi.json`)** | https://backend-team-six.vercel.app/openapi.json | 
| **Postman Collection** | [Ecommerce-API.postman_collection.json](https://www.google.com/search?q=.%2Fdocs%2FEcommerce-API.postman_collection.json) | 

## Table of Contents

* [Live Links](#live-links)

* [Features](#features)

* [Tech Stack](#tech-stack)

* [Project Structure](#project-structure)

* [Database Models](#database-models)

* [API Reference](#api-reference)

* [Business Logic Highlights](#business-logic-highlights)

* [Getting Started](#getting-started)

* [Environment Variables](#environment-variables)

* [Deployment](#deployment)

* [Team](#team)

## Features

* **Authentication** — OTP-based email verification on signup, JWT auth via an HTTP-only cookie, and a forgot/reset password flow

* **Products** — full CRUD, Cloudinary image uploads, category/brand/price filters, full-text search, and a review system

* **Cart** — add/update/remove items with live stock checks, plus a coupon system

* **Orders** — cash or Stripe checkout, atomic stock updates via a MongoDB transaction, cancellation, and a status pipeline from `pending` to `delivered`

* **Stripe integration** — PaymentIntents on checkout, webhook-driven payment confirmation

* **Wishlists** — save and manage favorite products

* **Admin dashboard** — revenue (total/monthly/growth), order counts by status, top-selling products, 7-day revenue chart

* **Transactional emails** — OTP codes, order confirmation, and order status updates

## Tech Stack

| Technology | Purpose | 
| ----- | ----- | 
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

```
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

* **Six collections** — `User`, `Product`, `Order`, `Cart`, `Wishlist`, and `OTP`

* **Relationships** — A `Cart` and a `Wishlist` each belong to exactly one `User`, with cart totals (`subtotal`, `discountAmount`, `total`) re-computing on every mutation via a Mongoose pre-save middleware

* **Order snapshots** — An `Order`'s `items[]` are a snapshot (name, image, price, quantity) taken at purchase time, independent of later product updates

* **Product analytics** — A `Product`'s `averageRating` and `numReviews` are recalculated whenever a review is added or removed, and `slug` auto-generates on save

* **Validation** — Exact fields, types, and validation rules for every model are in Swagger UI

## API Reference

40+ endpoints across authentication, users, products, carts, orders, wishlists, admin, and the Stripe webhook. Full spec lives in Swagger UI.

* **Spec file:** `docs/swagger.json`

* **Interactive docs:** served at `/api-docs/`

Authentication across the API is a JWT stored in an HTTP-only `access_token` cookie (or `Authorization: Bearer <token>` header), set by `POST /api/auth/login`.

## Business Logic Highlights

* **Order transactions** — `createOrder` and cancellation run inside a single Mongoose session: stock is validated and deducted atomically, cart cleared, and order created.

* **Live stock validation in the cart** — adding or updating a cart item validates live stock availability, while actual stock deduction happens atomically at order creation (and restores automatically on cancellation, return, or Stripe payment failure).

* **Image lifecycle** — product images are uploaded to Cloudinary on create, can be selectively added/removed on update, and are cleaned up on product delete.

* **Stripe webhook** — `payment_intent.succeeded` marks an order paid and confirmed; `payment_intent.payment_failed` cancels the order and restores product stock automatically.

* **Admin dashboard** — built from several aggregation pipelines run in parallel (revenue by period, order counts by status, top products, low-stock warnings).

## Environment Variables

```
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

Deployed live on **Vercel** (`https://backend-team-six.vercel.app`) with **MongoDB Atlas**, **Cloudinary**, **Gmail SMTP**, and **Stripe Sandbox Webhooks** (`https://backend-team-six.vercel.app/api/orders/webhook`).

## Team

Built by **SEF Academy — Backend Team**:

| Name | Role & Modules | 
| ----- | ----- | 
| **Youssef Mostafa Selim** | Team Leader — Architecture, Integration, Code Reviews, Security Hardening & Vercel Deployment | 
| **Amina Ahmed Mahmoud Emara** | Users, Profile Management, Admin Order Routes & Order Validation | 
| **Omar Ezzat Abdelfattah Kamel** | Authentication, JWT, Role Middlewares & OTP Security | 
| **Shaimaa Mohamed Abdelazim** | Products, Advanced Search, Multer & Cloudinary Image Lifecycle | 
| **Faronia Hefzy Maurice Yacoub** | Transactional Emails (OTP, Password Reset & Order Notifications) | 
| **Shady Emad Nassif** | Shopping Cart, Coupons & Wishlist Management | 
| **Mohamed Ayman Mohamed El-Dawoudy** | Orders, Mongoose Transactions & Stripe Integration | 
| **Mohamed Ayman Saad Elewa** | Admin Analytics Dashboard, Swagger OpenAPI 3.0 & Postman Collection | 
