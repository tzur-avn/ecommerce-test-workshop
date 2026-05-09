# PROJECT.md — E-Commerce Site
> **Read this entire file before writing any code or suggesting any changes.**

---

## App Overview
A full-stack e-commerce web application. Users can register, log in, browse items, manage a cart, and complete checkout. Built with React (frontend), Python/FastAPI (backend), and MySQL (database).

**Current status:** 🚧 In development — not yet in production.

---

## Tech Stack
| Layer | Technology |
|---|---|
| Frontend | React (with React Router) |
| Backend | Python + FastAPI |
| Database | MySQL |
| Auth | JWT (access + refresh tokens) |
| Hosting | TBD |

---

## Screen / Module Map

### Frontend Screens
| Screen | Route | Status | Description |
|---|---|---|---|
| Home / Item Listing | `/` | ✅ Done | Browse all products, filter/search |
| Product Detail | `/product/:id` | ✅ Done | Single product view, add to cart |
| Login | `/login` | ✅ Done | Email + password login |
| Register | `/register` | ✅ Done | Create new account |
| Cart | `/cart` | ✅ Done | View/edit cart items |
| Checkout | `/checkout` | ✅ Done | Enter shipping address, confirm order |
| Order Confirmation | `/order/:id` | ✅ Done | Success page after purchase |
| My Orders | `/orders` | ✅ Done | Order history for logged-in user |

> **Status legend:** ⬜ Not started | 🚧 In progress | ✅ Done

### Backend Modules
| Module | Status | Description |
|---|---|---|
| Auth (register/login/refresh) | ✅ Done | JWT-based authentication |
| Products API | ✅ Done | List, filter, get by ID |
| Cart API | ✅ Done | Add, update qty, remove, get cart |
| Orders API | ✅ Done | Create order (checkout), get by ID, list history |
| Payments | ⬜ Not started | TBD (Stripe / PayPal) |

---

## Data Models

### User
```
id (PK), email (unique), hashed_password, full_name, created_at
```

### Product
```
id (PK), name, description, price (DECIMAL), stock_qty (INT),
image_url, category, is_active (BOOL), created_at
```

### Cart
```
id (PK), user_id (FK → User), created_at
```

### CartItem
```
id (PK), cart_id (FK → Cart), product_id (FK → Product),
quantity (INT), added_at
```

### Order
```
id (PK), user_id (FK → User), total_price (DECIMAL),
status (ENUM: pending/paid/shipped/delivered/cancelled),
shipping_address (JSON), created_at
```

### OrderItem
```
id (PK), order_id (FK → Order), product_id (FK → Product),
quantity (INT), unit_price (DECIMAL)
```

---

## Business Logic Rules
> These are the non-obvious rules. Claude must respect these in every implementation.

- **One cart per user.** A user always has exactly one active cart. Never create a second one — reuse the existing cart.
- **Stock validation happens on checkout,** not on add-to-cart. Products can be added freely, but checkout fails if stock is insufficient.
- **Price is stored at order time.** When an order is created, copy the current `product.price` into `OrderItem.unit_price`. Never re-fetch price from Product after the order is placed.
- **Soft deletes for products.** Never `DELETE` a product row. Set `is_active = false` so old orders still reference it.
- **JWT flow:** Access token expires in 15 minutes. Refresh token expires in 7 days. Refresh is done silently on the frontend.
- **Guest users cannot checkout.** They can browse but must register/login before adding to cart.

---

## API Conventions
- All endpoints are prefixed with `/api/v1/`
- Auth-required endpoints expect `Authorization: Bearer <token>` header
- Error responses: `{ "detail": "message" }`
- Success list responses: `{ "items": [...], "total": N }`

---

## What's Done
- Project scaffolding (FastAPI + React + MySQL connection)
- Auth module: register, login, refresh, logout, /me endpoints (JWT access + httpOnly refresh cookie)
- Login and Register pages with AuthContext for global state + silent refresh on load
- Products API: list (search + category filter + pagination), categories list, get by ID
- Home page (product grid, search bar, category dropdown, pagination) and Product Detail page
- Cart API: get cart, add item, update qty, remove item, clear cart (one cart per user enforced)
- Cart page with quantity controls and order summary; Add to Cart on ProductDetail with "Added ✓" feedback
- Orders API: checkout (stock validation + price snapshot + cart clear), get order, list order history
- Checkout page (shipping form + order summary); Order Confirmation page with address and item breakdown
- My Orders page: order list with status badges, item breakdown, and link to order detail
- Global navigation: sticky 52px Apple-style Navbar with backdrop blur, auth-aware links (Sign In/Register or My Orders/Sign Out), live cart badge, and active-route highlighting
- Seed script: `python seed.py` populates 12 demo products across 4 categories + a demo user (demo@store.com / demo1234); idempotent, safe to re-run
- Admin role: `is_admin` flag on User; `get_current_admin` FastAPI dependency; auto-migration adds the column on existing dev DBs
- Admin product CRUD: `POST/PATCH/DELETE /products` locked to admin; `GET /products/admin` returns inactive products too; soft delete only (is_active=false)
- Admin UI: /admin/products list with edit/soft-delete/restore + /admin/products/new + /admin/products/:id/edit; Navbar shows "Admin" link only when `user.is_admin`; route guarded by `<RequireAdmin>`
- Seeded admin: admin@store.com / admin1234

## In Progress
_Nothing yet._

## Planned (in rough priority order)
1. ~~Project scaffolding~~ ✅
2. ~~Auth (register, login, JWT)~~ ✅
3. ~~Products API + listing screen~~ ✅
4. ~~Cart API + cart screen~~ ✅
5. ~~Checkout flow~~ ✅
6. ~~Orders history~~ ✅
7. Payments integration

---

## Open Questions / TBD
- Payment provider: Stripe vs PayPal?
- Hosting: AWS / Render / Railway?
- Do we need an admin panel to manage products?
- Multi-language support needed?
