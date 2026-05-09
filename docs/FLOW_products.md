# Feature Flow: Products
> Plain-English spec. No code. Claude reads this before implementing anything.

---

## 1. List Products

### Happy Path
1. User lands on `/` (home page)
2. Frontend calls `GET /api/v1/products` — no auth required
3. Backend returns paginated list of active products
4. User sees product cards: name, price, image, category

### Query Parameters
| Param | Type | Default | Description |
|---|---|---|---|
| `search` | string | — | Case-insensitive filter on product name |
| `category` | string | — | Exact match on category |
| `skip` | int | 0 | Pagination offset |
| `limit` | int | 20 | Page size (max 100) |

### Edge Cases
| Scenario | Expected Behavior |
|---|---|
| No products in DB | Return empty list `{ items: [], total: 0 }` |
| Invalid `limit` value | 422 Unprocessable Entity |
| Product with `is_active = false` | Excluded from results silently |

---

## 2. Get Single Product

### Happy Path
1. User clicks a product card
2. Frontend navigates to `/products/:id`
3. `GET /api/v1/products/{product_id}` is called
4. User sees full detail: name, description, price, image, category, stock

### Edge Cases
| Scenario | Expected Behavior |
|---|---|
| Product ID does not exist | 404 Not Found |
| Product exists but `is_active = false` | 404 Not Found (treated as deleted) |

---

## 3. Create Product

### Happy Path
1. Authenticated user sends `POST /api/v1/products` with a valid JSON body
2. Backend validates the payload, inserts the product, returns the created product with its `id`
3. Response status: `201 Created`

### Request Body
| Field | Required | Type | Constraints |
|---|---|---|---|
| `name` | Yes | string | max 255 chars |
| `price` | Yes | decimal | > 0, up to 2 decimal places |
| `description` | No | string | free text |
| `stock_qty` | No | int | ≥ 0, default 0 |
| `image_url` | No | string | max 512 chars |
| `category` | No | string | max 100 chars |

### Auth
- Requires a valid Bearer access token in the `Authorization` header
- Any authenticated user can create products (no separate admin role yet — see "Not Building Yet")

### Edge Cases
| Scenario | Expected Behavior |
|---|---|
| Missing `name` or `price` | 422 Unprocessable Entity with field errors |
| `price` ≤ 0 | 422 Unprocessable Entity |
| `stock_qty` < 0 | 422 Unprocessable Entity |
| No `Authorization` header | 401 Unauthorized |
| Invalid / expired token | 401 Unauthorized |

---

## 4. List Categories

### Happy Path
1. Frontend calls `GET /api/v1/products/categories` to populate a category filter dropdown
2. Returns sorted list of distinct category strings from active products

### Edge Cases
| Scenario | Expected Behavior |
|---|---|
| No products have a category set | Returns `[]` |

---

## 5. API Endpoints Summary

| Method | Endpoint | Auth required | Description |
|---|---|---|---|
| GET | `/api/v1/products` | No | List products (with search, category, pagination) |
| GET | `/api/v1/products/categories` | No | List distinct categories |
| GET | `/api/v1/products/{id}` | No | Get product detail |
| POST | `/api/v1/products` | Yes (Bearer token) | Create a new product |

---

## 6. What We Are NOT Building Yet
- Admin-only role gating (currently any authenticated user can create products)
- Update product (`PUT /api/v1/products/{id}`)
- Soft-delete product (`DELETE /api/v1/products/{id}` — sets `is_active = false`)
- Image upload (current design expects an external `image_url`)
- Inventory management / stock adjustment endpoint
