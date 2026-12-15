# 🍕 Slice: Pizza Delivery Platform (MERN)

A full-stack pizza ordering and inventory platform with separate **customer** and **admin** roles,
Razorpay test-mode payments, real-time order tracking (Socket.IO) and scheduled low-stock email alerts (node-cron).

**Stack:** React 18 + Vite · Node.js + Express · MongoDB + Mongoose · Socket.IO · Razorpay · Nodemailer · node-cron · Zod

## Quick start

Requires Node 18+ and a running MongoDB (local or Atlas).

```bash
npm run install:all
cp server/.env.example server/.env      # then edit values (see below)
npm run seed                            # admin account + inventory + pizza varieties
npm run dev:server                      # http://localhost:5000
npm run dev:client                      # http://localhost:5173
npm test                                # unit tests (pricing, signatures, tokens)
```

**Zero-config demo:** with no SMTP and no Razorpay keys the app still works end to end.
Emails (verification, reset, stock alerts) are printed to the server console, and payments run in
a clearly flagged **mock mode** where a confirm dialog stands in for Razorpay's "Success / Failure".
Mock mode is only possible when `RAZORPAY_KEY_ID`/`SECRET` are empty on the server.

### Using real Razorpay test mode
1. Create a free Razorpay account, switch the dashboard to **Test Mode**, and generate keys under *Settings → API Keys*.
2. Put them in `server/.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. At checkout, the Razorpay popup opens. Pick any method in test mode and click **Success**
   (test card `4111 1111 1111 1111`, any future expiry, any CVV, OTP `1234` where asked).

### Real emails
Set `SMTP_*` in `server/.env` (Mailtrap, Gmail app password, SES, etc.).

### Admin
`npm run seed` creates the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (default `admin@pizzaapp.test` / `Admin@12345`).
Sign in at **`/admin/login`**. That page is not linked anywhere in the customer UI.

## Feature checklist

| Feature | Where |
|---|---|
| Registration + email verification (hashed, 24h tokens) | `routes/auth.js`, `pages/Register`, `pages/VerifyEmail` |
| JWT login; unverified users blocked, with resend link | `routes/auth.js`, `middleware/auth.js` |
| Forgot / reset password via emailed link (hashed, 1h, single use) | `routes/auth.js`, `pages/ForgotPassword`, `pages/ResetPassword` |
| Dashboard with pizza varieties (sold-out aware) | `pages/Dashboard`, `routes/menu.js` |
| Custom builder: 5 bases → 5 sauces → cheese → multi-select veggies | `pages/Builder` |
| Order summary with server-computed totals before payment | `pages/Summary`, `POST /api/orders/quote` |
| Razorpay checkout (test mode) + HMAC signature verification | `services/payments.js`, `routes/orders.js`, `utils/signature.js` |
| Live order status: Order Received → In Kitchen → Sent to Delivery | `socket.js`, `components/StatusTracker`, 20s polling fallback |
| Separate admin login (no admin registration route exists) | `routes/adminAuth.js`, `pages/admin/AdminLogin` |
| Inventory dashboard: bases, sauces, cheeses, vegetables | `pages/admin/AdminInventory` |
| Stock auto-decrement after each paid order (atomic) | `services/inventory.js#reserveStock` |
| Manual stock set / +- adjust / per-item threshold | `PATCH /api/admin/inventory/:id` |
| Cron low-stock email to admin | `jobs/stockAlert.js` (`STOCK_CHECK_CRON`) |
| Order management panel with live status updates | `pages/admin/AdminOrders`, `PATCH /api/admin/orders/:id/status` |

## Architecture notes (design decisions worth discussing)

- **The server never trusts the client for money.** The cart carries only ids and quantities; `orderBuilder.js`
  re-reads prices from MongoDB, validates that each id is the right ingredient category and active, and computes totals.
- **Payment flow:** `checkout` creates a *Pending Payment* order and a Razorpay order (stock untouched) → the popup runs →
  `verify` checks the HMAC signature (constant-time), claims the order with an atomic `pending → processing` update
  (so double submits cannot double-decrement), reserves stock, and flips the order to *Order Received*.
- **No overselling without transactions:** each ingredient is decremented with `updateOne({quantity: {$gte: n}}, {$inc: …})`.
  If any ingredient is short, earlier decrements are rolled back; a customer who already paid is cancelled and refunded.
  This works on a standalone MongoDB (no replica set needed).
- **Alert de-duplication:** `alertSentAt` is stamped after a successful email and cleared when stock recovers or the
  threshold changes, so admins get one email per shortage rather than one every 10 minutes. A failed send leaves it unset and retries next tick.
- **Role separation:** public `/register` can only create `role: "user"`. User login refuses admins, admin login refuses
  users, and every `/api/admin/*` route enforces `requireRole('admin')` against the database (not just the token claim).
- **Real-time:** Socket.IO authenticates with the JWT; customers join a private `user:<id>` room, admins join `admins`.
- **Security basics:** bcrypt (cost 12), Helmet, CORS allow-list, rate limiting on auth routes, Zod validation,
  one-time tokens stored only as SHA-256 hashes, no account enumeration on forgot-password / resend.

## API overview

```
POST /api/auth/register | verify-email | resend-verification | login | forgot-password | reset-password   GET /api/auth/me
POST /api/admin/auth/login
GET  /api/menu/pizzas | /api/menu/ingredients
POST /api/orders/quote | /api/orders/checkout | /api/orders/:id/verify      GET /api/orders/mine
GET  /api/admin/inventory      POST /api/admin/inventory      PATCH /api/admin/inventory/:id
POST /api/admin/inventory/check-alerts        (run the cron check on demand)
GET  /api/admin/orders         PATCH /api/admin/orders/:id/status
```

## Trade-offs and what I'd do next
- JWT lives in `localStorage` for simplicity; an httpOnly cookie plus CSRF protection is the hardened option.
- Add a Razorpay **webhook** (`payment.captured`) to recover orders whose browser closed before `verify` ran.
- Add integration tests (supertest + mongodb-memory-server) and a Dockerfile / docker-compose with Mongo.
- Delivered statuses beyond "Sent to Delivery", per-customer address book, and order cancellation by the customer.
