# Cosmis E-Commerce Platform - Workflow Documentation

## Overview

This document describes the end-to-end workflows for the Cosmis e-commerce platform, covering customer journeys, admin operations, order processing, inventory management, and ML-powered analytics pipelines.

---

## 1. System Interaction Map

```mermaid
graph TD
    User((Customer)) -->|Browse/Buy| Frontend[Frontend React App]
    Admin((Admin)) -->|Manage/Forecast| AdminPortal[Admin Portal React App]
    
    Frontend -->|API Requests| Backend[Express.js Backend]
    AdminPortal -->|API Requests| Backend
    
    Backend -->|Store Data| MongoDB[(MongoDB Atlas)]
    Backend -->|Upload Images| Cloudinary[Cloudinary CDN]
    Backend -->|Process Payments| Khalti[Khalti Gateway]
    Backend -->|Process Payments| eSewa[eSewa Gateway]
```

## 2. Customer Journey Workflows

### 1.1 Product Discovery & Browsing
```
Customer visits Frontend (port 5173)
        │
        ▼
┌─────────────────────────────────────┐
│ Home Page                           │
│ ├── Hero section with CTA           │
│ ├── Best Sellers (from API)         │
│ ├── Latest Collection (from API)    │
│ └── Our Policy section              │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ Collection Page                     │
│ ├── Search bar (debounced)          │
│ ├── Category filters                │
│ ├── Product grid (from API)         │
│ └── Pagination/Infinite scroll      │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ Product Detail Page                 │
│ ├── Image gallery                   │
│ ├── Price, description, specs       │
│ ├── Stock availability check        │
│ ├── "Add to Cart" button            │
│ └── Related products (similarity)   │
└─────────────────────────────────────┘
```

**API Calls:**
- `GET /api/product/list` — All products (cached 10s)
- `GET /api/product/single/:id` — Single product
- `GET /api/product/recommendations/:id` — Similar products (TF-IDF cosine similarity)

### 1.2 Cart Management
```
User clicks "Add to Cart"
        │
        ▼
┌─────────────────────────────────────┐
│ ShopContext.addToCart(itemId)       │
│ ├── Check local stock availability  │
│ ├── Optimistic UI update            │
│ ├── Navigate to /cart               │
│ └── If logged in: POST /api/cart/add│
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ Cart Page (/cart)                   │
│ ├── List items with quantities      │
│ ├── Update quantity (± buttons)     │
│ ├── Remove item                     │
│ ├── Subtotal + delivery fee (Rs.100)│
│ └── "Proceed to Checkout"           │
└─────────────────────────────────────┘
        │
        ▼ (quantity change)
┌─────────────────────────────────────┐
│ ShopContext.updateQuantity()        │
│ ├── Validate against stock          │
│ ├── Optimistic update               │
│ └── If logged in: POST /api/cart/update
└─────────────────────────────────────┘
```

**Cart Sync on Login:**
```
User logs in (token obtained)
        │
        ▼
┌─────────────────────────────────────┐
│ useEffect in ShopContext            │
│ ├── Detect guest → logged-in        │
│ ├── POST /api/cart/get (server cart)│
│ ├── Merge: server + local (sum qty) │
│ ├── POST /api/cart/sync (merged)    │
│ └── Update local state              │
└─────────────────────────────────────┘
```

### 1.3 Checkout & Payment Flow
```
User clicks "Proceed to Checkout"
        │
        ▼
┌─────────────────────────────────────┐
│ PlaceOrder Page                     │
│ ├── Delivery address form           │
│ ├── Order summary                   │
│ ├── Payment method selector:        │
│ │   ├── Cash on Delivery (COD)      │
│ │   ├── Khalti                      │
│ │   └── eSewa                       │
│ └── "Place Order" button            │
└─────────────────────────────────────┘
        │
        ▼ (COD)
┌─────────────────────────────────────┐
│ POST /api/order/place               │
│ ├── Validate items & stock          │
│ ├── Reserve inventory (atomic)      │
│ ├── Create order (status: pending)  │
│ ├── Clear user cart                 │
│ └── Return order confirmation       │
└─────────────────────────────────────┘
        │
        ▼ (Khalti)
┌─────────────────────────────────────┐
│ POST /api/order/khalti/initiate     │
│ ├── Validate & reserve inventory    │
│ ├── Create order (status: Khalti Pending)│
│ ├── Call Khalti /epayment/initiate/ │
│ ├── Return payment_url + pidx       │
│ └── Redirect to payment_url         │
└─────────────────────────────────────┘
        │
        ▼ (User completes payment on Khalti)
┌─────────────────────────────────────┐
│ Khalti redirects to /payment/khalti-return│
│ ├── Extract pidx from URL           │
│ ├── POST /api/order/khalti/verify   │
│ │   ├── Call Khalti /epayment/lookup/│
│ │   ├── Verify amount & status      │
│ │   ├── Commit inventory            │
│ │   ├── Update order (payment: true)│
│ │   └── Clear cart                  │
│ └── Show success/failure page       │
└─────────────────────────────────────┘
        │
        ▼ (eSewa - similar flow)
┌─────────────────────────────────────┐
│ POST /api/order/esewa/initiate      │
│ ├── Create signed form fields       │
│ ├── Return form data for auto-submit│
│ └── Redirect to eSewa gateway       │
└─────────────────────────────────────┘
        │
        ▼ (Return)
┌─────────────────────────────────────┐
│ /payment/esewa-return               │
│ ├── Decode base64 response          │
│ ├── Verify signature (HMAC-SHA256)  │
│ ├── Call eSewa status API           │
│ ├── Commit inventory on success     │
│ └── Show result                     │
└─────────────────────────────────────┘
```

### 1.4 Order History
```
User navigates to /orders
        │
        ▼
┌─────────────────────────────────────┐
│ Orders Page                         │
│ ├── POST /api/order/userorders      │
│ ├── Display orders (newest first)   │
│ ├── Status badges                   │
│ ├── Cancel button (if eligible)     │
│ └── View details                    │
└─────────────────────────────────────┘
        │
        ▼ (Cancel)
┌─────────────────────────────────────┐
│ POST /api/order/cancel              │
│ ├── Check: not paid, not shipped    │
│ ├── Release inventory reservation   │
│ ├── Update status: Cancelled        │
│ └── Return success                  │
└─────────────────────────────────────┘
```

### 1.5 Chatbot Interaction
```
User opens chat widget
        │
        ▼
┌─────────────────────────────────────┐
│ Chatbot Component                   │
│ ├── Predefined quick questions      │
│ └── Free-text input                 │
└─────────────────────────────────────┘
        │
        ▼ (User sends message)
┌─────────────────────────────────────┐
│ POST /api/chat (rate-limited: 10/min)│
│ ├── Check common FAQ patterns       │
│ ├── If match: return canned answer  │
│ ├── Else: search products (TF-IDF)  │
│ │   ├── Tokenize query              │
│ │   ├── Fuzzy match (edit distance) │
│ │   ├── Cosine similarity ranking   │
│ │   └── Top 5 results               │
│ ├── If "best seller": filter bestseller=true│
│ ├── If "recommend": similar products│
│ └── Return answer + product cards   │
└─────────────────────────────────────┘
```

---

## 2. Admin Portal Workflows

### 2.1 Authentication
```
Admin visits Admin Portal (port 5174)
        │
        ▼
┌─────────────────────────────────────┐
│ Login Page                          │
│ ├── Email + password form           │
│ └── POST /api/user/admin            │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ Backend: adminAuth middleware       │
│ ├── Verify JWT signature            │
│ ├── Check decoded.email === ADMIN_EMAIL│
│ └── Set req.userId, proceed         │
└─────────────────────────────────────┘
        │
        ▼ (Success)
┌─────────────────────────────────────┐
│ Store token in localStorage         │
│ Axios interceptor: add Bearer token │
│ Redirect to dashboard               │
└─────────────────────────────────────┘
```

### 2.2 Product Management
```
┌─────────────────────────────────────┐
│ Add Product Page (/add)             │
│ ├── Form: name, description, type,  │
│ │   brand, price, stock             │
│ ├── 4 image upload fields           │
│ └── Submit                          │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ POST /api/product/add (adminAuth)   │
│ ├── Multer: upload 4 images to      │
│ │   Cloudinary (diskStorage)        │
│ ├── Create product document         │
│ └── Return success                  │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ List Products Page (/list)          │
│ ├── GET /api/product/list           │
│ ├── Table: image, name, price,      │
│ │   stock, actions                  │
│ └── Delete button per row           │
└─────────────────────────────────────┘
        │
        ▼ (Delete)
┌─────────────────────────────────────┐
│ DELETE /api/product/remove/:id      │
│ ├── adminAuth check                 │
│ └── Remove from DB                  │
└─────────────────────────────────────┘
```

### 2.3 Order Management
```
┌─────────────────────────────────────┐
│ Orders Page (/orders)               │
│ ├── POST /api/order/list (adminAuth)│
│ ├── Table: ID, user, amount, status,│
│ │   payment, date, actions          │
│ └── Status dropdown per order       │
└─────────────────────────────────────┘
        │
        ▼ (Status change)
┌─────────────────────────────────────┐
│ POST /api/order/status (adminAuth)  │
│ ├── Validate transition:            │
│ │   OrderPlaced → Packing → Shipped │
│ │   → Out for delivery → Delivered  │
│ │   Cancelled (only if not paid/     │
│ │   not shipped)                    │
│ ├── If Cancelled: release inventory │
│ └── Update order status             │
└─────────────────────────────────────┘
        │
        ▼ (Delete delivered)
┌─────────────────────────────────────┐
│ DELETE /api/order/remove/:id        │
│ ├── Check status = Delivered        │
│ └── Delete order                    │
└─────────────────────────────────────┘
```

### 2.4 Inventory Intelligence Workflow
```
Admin navigates to /inventory
        │
        ▼
┌─────────────────────────────────────┐
│ GET /api/inventory/summary (15s poll)│
│ ├── Aggregate all products          │
│ ├── For each: calculate metrics     │
│ │   ├── unitsSold (last 10 days)    │
│ │   ├── avgDailyDemand              │
│ │   ├── reorderPoint = avgDaily×lead│
│ │   │   Time + safetyStock          │
│ │   ├── reorderRecommended          │
│ │   ├── recommendedReorderQty       │
│ │   └── movementSpeed classification│
│ ├── Sort: reorder desc, stock asc   │
│ └── Return: products[], policy      │
└─────────────────────────────────────┘
        │
        ▼ (UI renders)
┌─────────────────────────────────────┐
│ Inventory Dashboard                 │
│ ├── KPI cards: Low stock, OOS,      │
│ │   Fast-moving, Slow-moving        │
│ ├── Alert banner if issues          │
│ ├── Per-product cards:              │
│ │   ├── Current stock & status      │
│ │   ├── Metrics grid (6 values)     │
│ │   ├── Stock adjustment form       │
│ │   │   └── POST /api/inventory/adjust│
│ │   ├── Reorder settings form       │
│ │   │   └── POST /api/inventory/settings│
│ │   └── Movement history toggle     │
│ │       └── GET /api/inventory/     │
│ │           movements/:productId    │
└─────────────────────────────────────┘
```

**Stock Adjustment Flow:**
```
Admin enters quantity change (+/-) + reason
        │
        ▼
┌─────────────────────────────────────┐
│ POST /api/inventory/adjust          │
│ ├── Validate: product exists,       │
│ │   change ≠ 0, reason 3-200 chars  │
│ ├── Atomic findOneAndUpdate:        │
│ │   $inc: { stock: change }         │
│ │   (with stock ≥ 0 check for -ve)  │
│ ├── Create inventoryMovement:       │
│ │   type: restock/adjustment        │
│ │   quantityChange, stockAfter      │
│ │   reason                          │
│ ├── Rollback on movement failure    │
│ └── Return new stock                │
└─────────────────────────────────────┘
```

### 2.5 Sales Forecasting & ML Analytics Workflow
```
Admin navigates to /forecasting
        │
        ▼
┌─────────────────────────────────────┐
│ Parallel fetch (15s poll):          │
│ ├── GET /api/inventory/forecast     │
│ │   └── Per-product linear forecast │
│ └── GET /api/inventory/analytics    │
│     └── Full ML analytics pipeline  │
└─────────────────────────────────────┘
```

**ML Analytics Pipeline (`/api/inventory/analytics`):**
```
Request: ?monthsBack=12&horizon=3
        │
        ▼
┌─────────────────────────────────────┐
│ 1. Aggregate Monthly Sales          │
│    └── aggregateMonthlySales(12)    │
│       ├── MongoDB aggregation       │
│       │   ├── Match eligible orders │
│       │   │   (committed, paid, COD)│
│       │   ├── Group by month        │
│       │   │   revenue, orders, units│
│       │   └── Fill missing months=0 │
│       └── Return: [{month, rev,     │
│           orders, units}, ...]      │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ 2. Aggregate Product Monthly Sales  │
│    └── aggregateProductMonthlySales │
│       ├── Unwind order items        │
│       ├── Group by product+month    │
│       ├── Build productMap:         │
│       │   productId → {monthlySales:│
│       │   [], currentMonthSales}    │
│       └── Return: productMap,       │
│           completedMonths, currentM │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ 3. Linear Regression (3 series)     │
│    ├── revenueSeries, orderSeries,  │
│    │   unitsSeries                  │
│    ├── fitLinearRegression(each)    │
│    │   └── y = slope×x + intercept  │
│    ├── forecastNextMonths(horizon)  │
│    ├── evaluateLinearRegression     │
│    │   └── Chronological split 80/20│
│    │       MAE, RMSE, MAPE, R²      │
│    └── assessForecastConfidence     │
│        └── CV, R² thresholds        │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ 4. Logistic Regression (Restock)    │
│    └── If enough data (3+ products, │
│        6+ months):                  │
│       ├── buildRestockTrainingData()│
│       │   ├── For each product-month│
│       │   │   Features: avgDaily,   │
│       │   │   salesLast30/60d, stock,│
│       │   │   leadTime, safetyStock,│
│       │   │   stockoutFreq, varCoeff│
│       │   │   Target: needsRestock  │
│       │   └── Chronological samples │
│       ├── chronologicalSplit 70/30  │
│       ├── trainLogisticRegression   │
│       │   └── Gradient descent + L2 │
│       ├── evaluate: accuracy,       │
│       │   precision, recall, F1, AUC│
│       └── Predict per product:      │
│           probability, needsRestock,│
│           recommendedUnits          │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ 5. Build Response                   │
│    ├── Summary: revenue/orders/units│
│    │   series + forecasts + models  │
│    ├── Model evaluation metrics     │
│    ├── Forecast confidence          │
│    ├── Product forecasts array      │
│    ├── Data sufficiency assessment  │
│    └── Metadata + notes             │
└─────────────────────────────────────┘
```

**Forecasting Dashboard UI:**
```
┌─────────────────────────────────────┐
│ KPI Cards (7 metrics)               │
│ ├── Historical totals               │
│ └── Predicted next month (blue)     │
├─────────────────────────────────────┤
│ Model Evaluation Panel              │
│ ├── MAE, RMSE, MAPE, R² per metric  │
│ └── Data period, months, generated  │
├─────────────────────────────────────┤
│ Trend Charts (3: Revenue, Orders,   │
│ Units)                              │
│ ├── SVG line charts                 │
│ ├── Actual (pink) + Forecast (blue) │
│ └── Dashed forecast, model equation │
├─────────────────────────────────────┤
│ Product Selector + Detail           │
│ ├── Dropdown: all products          │
│ ├── 4 metric cards                  │
│ └── SalesChart: 6 months + 3 forecast│
├─────────────────────────────────────┤
│ Restock Planning Table              │
│ ├── All products with:              │
│ │   MTD sold, forecast, stock,      │
│ │   restock probability (progress)  │
│ │   Suggested action                │
└─────────────────────────────────────┘
```

---

## 3. Inventory Management Workflows

### 3.1 Order Inventory Reservation (Atomic)
```
Order placed (any payment method)
        │
        ▼
┌─────────────────────────────────────┐
│ reserveOrderInventory(order)        │
│ ├── For each item:                  │
│ │   findOneAndUpdate:               │
│ │   { _id, stock: { $gte: qty } }   │
│ │   $inc: { stock: -qty }           │
│ │   Return updated product          │
│ ├── If ANY fails:                   │
│ │   Rollback all reserved (reverse) │
│ │   Throw error                     │
│ ├── Create inventoryMovement:       │
│ │   type: reservation (online) or   │
│ │   sale (COD)                      │
│ │   quantityChange: -qty            │
│ │   reason: "Reserved for pending   │
│ │   payment" / "Cash-on-delivery"   │
│ └── Update order.inventoryState:    │
│     reserved / committed            │
└─────────────────────────────────────┘
```

### 3.2 Payment Confirmation → Commit
```
Payment verified (Khalti/eSewa/webhook)
        │
        ▼
┌─────────────────────────────────────┐
│ commitOrderInventory(orderId)       │
│ ├── Check order.inventoryState      │
│ │   === "reserved"                  │
│ ├── Update movements:               │
│ │   type: reservation → sale        │
│ │   reason: "Payment confirmed"     │
│ ├── Update order:                   │
│ │   inventoryState: "committed"     │
│ └── Return                          │
└─────────────────────────────────────┘
```

### 3.3 Cancellation → Release
```
Order cancelled (admin or customer)
        │
        ▼
┌─────────────────────────────────────┐
│ releaseOrderInventory(orderId, reason)│
│ ├── findOneAndUpdate order:         │
│ │   inventoryState ∈ [reserved,     │
│ │   committed]                      │
│ │   $set: { inventoryState:         │
│ │   "releasing", status: "Cancelled"│
│ ├── For each item:                  │
│ │   $inc: { stock: +qty }           │
│ │   Create movement: type=release   │
│ └── Update order:                   │
│     inventoryState: "released"      │
└─────────────────────────────────────┘
```

### 3.4 Inventory Movement History
```
GET /api/inventory/movements/:productId
        │
        ▼
┌─────────────────────────────────────┐
│ Query inventoryMovementModel        │
│ ├── Filter: productId               │
│ ├── Sort: date descending           │
│ ├── Limit: 100                      │
│ └── Return: movements[]             │
└─────────────────────────────────────┘
```

**Movement Types:**
- `opening` — Initial stock
- `restock` — Admin added stock
- `adjustment` — Manual correction
- `reservation` — Online order pending
- `sale` — COD order / committed
- `release` — Cancelled order stock return

---

## 4. Authentication & Token Flow

### 4.1 Customer Login/Register
```
POST /api/user/register
        │
        ├── bcrypt.hash(password, 10)
        ├── Create user document
        ├── Generate JWT: { id: user._id }
        │   Expires: 30d
        └── Return: { token, user }

POST /api/user/login
        │
        ├── Find user by email
        ├── bcrypt.compare(password)
        ├── Generate JWT
        └── Return: { token, user }
```

### 4.2 Token Usage
```
All authenticated requests:
        │
        ▼
┌─────────────────────────────────────┐
│ Headers: { Authorization:           │
│   "Bearer <jwt>" }                  │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ Middleware: Auth.js                 │
│ ├── Extract token from header       │
│ ├── jwt.verify(token, JWT_SECRET)   │
│ ├── req.userId = decoded.id         │
│ └── next()                          │
└─────────────────────────────────────┘
        │
        ▼ (401 handling)
┌─────────────────────────────────────┐
│ Frontend axios interceptor          │
│ ├── On 401: clear localStorage      │
│ ├── Redirect to login               │
└─────────────────────────────────────┘
```

### 4.3 Admin Authentication
```
POST /api/user/admin
        │
        ├── Check email === ADMIN_EMAIL
        ├── Check password === ADMIN_PASSWORD
        ├── Generate JWT: { role: "admin", email }
        └── Return: { token }

Middleware: adminAuth.js
        │
        ├── Verify JWT
        ├── Check decoded.email === ADMIN_EMAIL
        └── next() or 401
```

---

## 5. Background/Polling Workflows

### 5.1 Frontend Product Polling
```
useEffect in ShopContext:
        │
        ├── setInterval(getProductData, 10000)
        └── window.addEventListener("focus", getProductData)
```

### 5.2 Admin Inventory Polling
```
useEffect in Inventory page:
        │
        ├── fetchInventory() immediately
        └── setInterval(fetchInventory(silent), 15000)
```

### 5.3 Admin Forecasting Polling
```
useEffect in Forecasting page:
        │
        ├── fetchForecast() + fetchAnalytics()
        └── setInterval(both, 15000)
```

---

## 6. Error Handling Patterns

### 6.1 API Error Response Format
```json
{
  "success": false,
  "message": "Human-readable error message"
}
```

### 6.2 HTTP Status Codes
| Code | Use Case |
|------|----------|
| 200 | Success |
| 400 | Validation error (bad input) |
| 401 | Unauthorized (token invalid/expired) |
| 404 | Not found |
| 409 | Conflict (stock insufficient, duplicate) |
| 500 | Server error |
| 502 | Bad gateway (payment provider) |

### 6.3 Frontend Toast Notifications
- `toast.success()` — Green, success
- `toast.error()` — Red, failure
- Auto-dismiss after ~3s

---

## 7. Data Validation Rules

### 7.1 Product
- name, description, type, brand: required strings
- price: required number > 0
- stock: integer ≥ 0
- image: array of 4 Cloudinary URLs
- leadTimeDays: integer ≥ 1 (default 7)
- safetyStock: integer ≥ 0 (default 5)

### 7.2 Order
- items: array, each with valid ObjectId, qty ≥ 1
- amount: calculated server-side
- address: required object
- paymentMethod: "COD" | "Khalti" | "Esewa"
- inventoryState: "none" | "reserved" | "committed" | "releasing" | "released"

### 7.3 Inventory Adjustment
- quantityChange: non-zero integer
- reason: 3-200 characters
- Stock cannot go negative

### 7.4 Reorder Settings
- leadTimeDays: integer ≥ 1
- safetyStock: integer ≥ 0

---

## 8. Payment Gateway Integration Details

### 8.1 Khalti (KPG-2)
- **Initiate:** POST `/api/v2/epayment/initiate/` with amount in paisa
- **Verify:** POST `/api/v2/epayment/lookup/` with pidx
- **Auth:** `Authorization: key <secret>` (falls back to `Key`)
- **Return URL:** Frontend `/payment/khalti-return`

### 8.2 eSewa
- **Initiate:** Generate signed form, auto-submit to gateway
- **Fields:** total_amount, transaction_uuid, product_code (HMAC-SHA256)
- **Verify:** Decode base64 response, verify signature, call status API
- **Status API:** `/api/epay/transaction/status/`

### 8.3 COD (Cash on Delivery)
- No external API
- Inventory committed immediately (not reserved)
- Payment collected on delivery

---

## 9. File Upload Flow (Product Images)

```
Admin uploads 4 images in Add Product
        │
        ▼
┌─────────────────────────────────────┐
│ Multer diskStorage (original name)  │
│ └── upload.fields([image1-4])       │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ Cloudinary upload (in controller)   │
│ ├── cloudinary.uploader.upload()    │
│ ├── Returns: secure_url             │
│ └── Store array of 4 URLs in product│
└─────────────────────────────────────┘
```

---

## 10. Deployment Considerations

### 10.1 Environment Variables Required
```
Backend/.env:
  MONGO_URL=...
  JWT_SECRET=...
  ADMIN_EMAIL=...
  ADMIN_PASSWORD=...
  CLOUDINARY_NAME=...
  CLOUDINARY_API_KEY=...
  CLOUDINARY_SECRET_KEY=...
  KHALTI_SECRET_KEY=...
  ESEWA_SECRET_KEY=...
  ESEWA_PRODUCT_CODE=...
  ESEWA_GATEWAY_URL=...
  FRONTEND_URL=...
  PORT=3000

Frontend/.env:
  VITE_BACKEND_URL=http://localhost:3000

Admin/.env:
  VITE_BACKEND_URL=http://localhost:3000
```

### 10.2 CORS Configuration
```javascript
// Backend server.js
app.use(cors({
  origin: ["http://localhost:5173", "http://localhost:5174"],
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization", "token"],
  credentials: true
}));
```

### 10.3 Vite Proxy (Development)
```javascript
// Frontend/Admin vite.config.js
server: {
  proxy: {
    '/api': 'http://localhost:3000'
  }
}
```

---

## 11. Testing Workflow

```bash
# Backend tests (Node native)
cd Backend && npm test

# Tests cover:
# - linearRegression.js
# - logisticRegression.js
# - salesAggregation.js
# - inventoryMetrics.js
```

---

*Document generated from codebase analysis. Last updated: 2026-12-16*