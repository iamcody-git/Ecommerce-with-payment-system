# Cosmis E-Commerce Platform - Architecture Design

## System Overview

Cosmis is a **multi-tenant e-commerce platform** built as a **monorepo** with three independent applications sharing a single backend API and database. The system implements **rule-based ML analytics** for inventory forecasting using only JavaScript.

---

## 1. High-Level System Architecture

```mermaid
graph LR
    subgraph "Presentation Layer"
        FE[Customer Frontend - Vite/React]
        AP[Admin Portal - Vite/React]
    end

    subgraph "API Layer"
        B[Express.js Backend]
        subgraph "Services"
            ML[ML Analytics Engine]
            INV[Inventory Logic]
            PAY[Payment Integration]
        end
    end

    subgraph "Data & External"
        DB[(MongoDB Atlas)]
        CLD[Cloudinary Assets]
        PGA[Payment Gateways]
    end

    FE & AP <-->|REST API / JSON| B
    B <--> ML & INV & PAY
    B <--> DB
    B --> CLD
    PAY <--> PGA
```

## 2. Component Architecture

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                              LAYER 3: PRESENTATION                               │
├────────────────────────────────────────────────────────────────────────────────┤
│                                                                                │
│  ┌──────────────────────────────┐           ┌──────────────────────────────┐  │
│  │  Frontend (Customer)         │           │   Admin Portal               │  │
│  │  Port 5173                   │           │   Port 5174                  │  │
│  │                              │           │                              │  │
│  │  - Product catalogue         │           │  - Inventory management      │  │
│  │  - Shopping cart             │           │  - Order management          │  │
│  │  - Checkout                  │           │  - Analytics dashboard       │  │
│  │  - Order history             │           │  - Stock adjustments         │  │
│  │  - Chatbot                   │           │  - Sales forecasting         │  │
│  │                              │           │  - ML analytics viewer       │  │
│  └────────────┬─────────────────┘           └────────────┬─────────────────┘  │
│               │                                           │                    │
│               │ HTTP/JSON (Axios)                         │ HTTP/JSON (Axios)  │
│               │                                           │                    │
└───────────────┼─────────────────┬─────────────────────────┼────────────────────┘
                │                 │                         │
┌───────────────┴─────────────────┴─────────────────────────┴────────────────────┐
│                                      LAYER 2: API                                │
│                                                                                │
│  ┌────────────────────────────────────────────────────────────────────────┐    │
│  │                         Backend (Express.js)                            │    │
│  │                              Port 3000                                  │    │
│  │                                                                        │    │
│  │  ┌─────────────────────────────────────────────────────────────────┐   │    │
│  │  │                    Middleware Layer                              │   │    │
│  │  │                                                                 │   │    │
│  │  │  express.json()                                                 │   │    │
│  │  │  cors({origin: [5173, 5174]})                                   │   │    │
│  │  │  authUser (JWT verify for customers)                            │   │    │
│  │  │  adminAuth (ADMIN_EMAIL verify for admins)                      │   │    │
│  │  │  chatRateLimit (10 req/min)                                     │   │    │
│  │  │  upload (multer + cloudinary)                                   │   │    │
│  │  └─────────────────────────────────────────────────────────────────┘   │    │
│  │                                                                        │    │
│  │  ┌─────────────────────────────────────┬────────────────────────────┐  │    │
│  │  │         Route Controllers            │      Route Handlers        │  │    │
│  │  │                                      │                             │  │    │
│  │  │  /api/user    → userController      │  /api/product → productCtrl │  │    │
│  │  │  /api/product → productController   │  /api/cart     → cart       │  │    │
│  │  │  /api/cart    → cartController      │  /api/order    → orderCtrl  │  │    │
│  │  │  /api/order   → orderController     │  /api/chat     → chat       │  │    │
│  │  │  /api/cart     → cartController      │  /api/inventory → inventory │  │    │
│  │  └─────────────────────────────────────┴────────────────────────────┘  │    │
│  │                                                                        │    │
│  │  ┌─────────────────────────────────────────────────────────────────┐   │    │
│  │  │                      Controllers                                 │   │    │
│  │  │                                                                 │   │    │
│  │  │  • userController.register/login/admin                          │   │    │
│  │  │  • productController.add/list/remove/similar/recommend          │   │    │
│  │  │  • cartController.get/add/update/remove/sync                    │   │    │
│  │  │  • orderController.place/cancel/list/status/payment gates       │   │    │
│  │  │  • inventoryController.summary/forecast/adjust/                 │   │    │
│  │  │    movements/settings                                            │   │    │
│  │  │  • analyticsController.getSalesAnalytics/getForecastSummary     │   │    │
│  │  │  • chatController.sendChatMessage                               │   │    │
│  │  └─────────────────────────────────────────────────────────────────┘   │    │
│  │                                                                        │    │
│  │  ┌─────────────────────────────────────────────────────────────────┐   │    │
│  │  │                       Business Logic / Utils                     │   │    │
│  │  │                                                                 │   │    │
│  │  │  ┌─────────────────────────────┐   ┌─────────────────────────┐  │   │    │
│  │  │  │  ML/Analytics Utilities      │   │      Order Processing   │  │   │    │
│  │  │  │                             │   │                          │  │   │    │
│  │  │  │  • linearRegression.js       │   │  • orderInventory.js   │  │   │    │
│  │  │  │  • logisticRegression.js     │   │                        │  │   │    │
│  │  │  │  • salesAggregation.js       │   │  • getValidatedItems   │  │   │    │
│  │  │  │  • inventoryMetrics.js       │   │  • reserve/commit      │  │   │    │
│  │  │  │  • salesForecast.js          │   │  • releaseOrder         │  │   │    │
│  │  │  │                             │   │  • getCompletedOrders   │  │   │    │
│  │  │  │  • productSimilarity.js      │   │                         │  │   │    │
│  │  │  │  • chatResponses.js          │   │  • getEligibleSales    │  │   │    │
│  │  │  │  • OrderInventoryUtil        │   │                         │  │   │    │
│  │  │  └─────────────────────────────┘   └─────────────────────────┘  │   │    │
│  │  └─────────────────────────────────────────────────────────────────┘   │    │
│  │                                                                        │    │
│  └────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────────────────────────────────────────────────�─┘
                                    │
                                    │  MongoDB Driver
                                    │
┌──────────────────────────────────────────────────────┐   ┌────────────────────┐
│                    LAYER 1: DATASTORE                │   │    EXTERNAL       │
│                                                      │   │   SERVICES        │
│  ┌─────────────────┐  ┌──────────────────────┐     │   │                  │
│  │  MongoDB Atlas  │  │  InventoryMovement   │     │   │   ┌────────────┐  │
│  │  Collections:    │  │  Model               │     │   │   │  Cloudinary│  │
│  │  • users        │  │  • products          │     │   │   │  Storage    │  │
│  │  • products     │  │  • orders            │     │   │   │  (images)   │  │
│  │  • orders       │  │  • inventoryMovement │     │   │   └──────┬─────┘  │
│  │  • users        │  │                     │     │   │           │          │
│  └─────────────────┘  └──────────────────────┘     │   │     ┌─────┴─────┐   │
└──────────────────────────────────────────────────────┘   │   │   ┌────────┬─┐  │
                                                           │   │   │Payment  │ │  │
┌──────────────────────────────────────────────────────┐   │   │   │ Gateways │ │  │
│              EXTERNAL SERVICES                        │   │   │   └─Khalti─┬─┘  │
│                                                       │   │   │             │   └─eSewa│
│  ┌──────────────────────────────────────────────────┐ │   │   │             │         │
│  │       Payment Gateways (via backend)             │ │   │   │             │  ┌─Razorpay│
│  │                                                  │ │   │   │   ┌────────────────────────┐
│  │  • Khalti (Nepal)                               │ │   │   │   │                    │
│  │  • eSewa ( Nepal)                               │ │   │   │   │    ML/Analytics   │
│  └──────────────────────────────────────────────────┘ │   │   │   └──────────────────┘  → Predictive│
└──────────────────────────────────────────────────────┘   └─┘                          │
                                                           │                           │
                                                           └──→ Sales data from MongoDB
                                                       └──→ Chronological training
```

---

## 2. Component Architecture

### 2.1 Frontend (Customer) - Single Page React App

```
Frontend/
├── src/
│   ├── assets/
│   │   └── assets.js           # SVG icons, brand colors
│   ├── components/
│   │   ├── Navbar.jsx          # Responsive navigation, search, cart toggle
│   │   ├── Footer.jsx           # Store info, policies, contact
│   │   ├── Hero.jsx             # Landing banner
│   │   ├── Title.jsx            # Section header component
│   │   ├── LatestCollection.jsx  # Product carousel
│   │   ├── BestSeller.jsx       # Special promotion section
│   │   ├── ProductItems.jsx     # Individual product card
│   │   ├── SearchBar.jsx        # Search input with debounce
│   │   ├── CartTotal.jsx        # Cart summary in Navbar
│   │   ├── NewsletterBox.jsx    # Email signup component
│   │   ├── Chatbot.jsx          # Live chat widget
│   │   └── OurPolicy.jsx        # Return/shipping policy
│   ├── context/
│   │   ├── ShopContext.jsx     # Global state (cart, products, auth)
│   │   └── ShopContextProvider # Provider wrapper
│   ├── pages/
│   │   ├── Home.jsx           # Customer landing page
│   │   ├── Collection.jsx     # Browse products
│   │   ├── Product.jsx        # Product detail page
│   │   ├── Cart.jsx           # Shopping cart
│   │   ├── PlaceOrder.jsx     # Checkout form
│   │   ├── Orders.jsx         # Order history
│   │   ├── Login.jsx          # Customer authentication
│   │   ├── About.jsx          # Store about page
│   │   ├── Contact.jsx        # Contact form
│   │   ├── EsewaReturn.jsx    # eSewa payment confirmation
│   │   └── KhaltiReturn.jsx   # Khalti payment confirmation
│   ├── App.jsx                # Main app, routes, axios interceptors
│   ├── main.jsx               # React entry point
│   └── vite.config.js         # Vite configuration (port 5173)
```

### 2.2 Admin Portal - Single Page React App

```
Admin/
├── src/
│   ├── components/
│   │   ├── Login.jsx          # Admin authentication
│   │   ├── Sidebar.jsx        # Navigation menu
│   │   ├── Navbar.jsx         # Admin header
│   │   └── assets/assets.js   # SVG icons
│   ├── pages/
│   │   ├── Add.jsx            # Add new product form
│   │   ├── List.jsx           # Product listing table
│   │   ├── Order.jsx          # Order management
│   │   ├── Inventory.jsx      # Inventory intelligence dashboard
│   │   ├── Forecasting.jsx    # ML analytics viewer
│   │   └── components/        # Reusable admin components
│   │   └── utils/
│   │       └── salesForecast.js # Forecast utilities
│   ├── App.jsx                # Admin routes, auth interception
│   └── main.jsx               # Entry point
└── vite.config.js             # Vite config (port 5174)
```

### 2.3 Backend - Express.js API Server

```
Backend/
├── config/
│   ├── db.js                  # MongoDB connection
│   └── cloudinary.js          # Cloudinary client setup
├── controllers/
│   ├── userController.js     # auth: login, register, admin
│   ├── productController.js  # CRUD, recommendations, similarity
│   ├── cartController.js     # Cart CRUD operations
│   ├── orderController.js    # Orders, payments, inventory hooks
│   ├── inventoryController.js # Inventory analytics endpoints
│   ├── analyticsController.js  # ML forecasting (linear + logistic)
│   └── chatController.js     # Chatbot responses
├── middleware/
│   ├── Auth.js               # JWT verification for customers
│   ├── adminAuth.js          # ADMIN_EMAIL verification for admins
│   ├── chatRateLimit.js      # 10 requests/min rate limiter
│   └── multer.js             # File upload configuration
├── models/
│   ├── userModel.js          # User schema + cartData
│   ├── productModel.js       # Product schema + stock tracking
│   ├── orderModel.js         # Order schema + payment tracking
│   └── inventoryMovementModel.js  # Stock movement history
├── routes/
│   ├── userRoute.js          # /api/user/*
│   ├── productRoute.js       # /api/product/*
│   ├── cartRoute.js          # /api/cart/*
│   ├── orderRoute.js         # /api/order/* (payments)
│   ├── chatRoute.js          # /api/chat/*
│   └── inventoryRoute.js     # /api/inventory/*
├── utils/
│   ├── linearRegression.js   # Linear regression (least squares)
│   ├── logisticRegression.js # Logistic regression (gradient descent)
│   ├── salesAggregation.js   # MongoDB pipelines for ML data
│   ├── salesForecast.js      # Product-level forecasting
│   ├── inventoryMetrics.js   # Reorder point calculations
│   ├── orderInventory.js     # Stock reservation/commit/release
│   ├── productSimilarity.js  # TF-IDF cosine similarity
│   └── chatResponses.js      # Chatbot FAQ + search logic
├── tests/
│   └── unit.test.js         # ML model unit tests
├── server.js                 # Express app entry point
├── package.json
├── .env                      # (not committed)
└── README.md
```

---

## 3. Data Models (MongoDB Schemas)

### 3.1 User Model

```javascript
{
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true, bcrypt: true },
  cartData: { type: Object, default: {} },
  role: { type: String, default: "user" } // "user" or "admin"
}
```

### 3.2 Product Model

```javascript
{
  name: { type: String, required: true },
  description: { type: String, required: true },
  type: { type: String, required: true }, // category
  brand: { type: String, required: true }, // sub-category
  price: { type: Number, required: true },
  bestseller: { type: Boolean, default: false },
  stock: { type: Number, default: 0, min: 0 },
  leadTimeDays: { type: Number, default: 7, min: 1 },
  safetyStock: { type: Number, default: 5, min: 0 },
  image: { type: [String], required: true }, // Array of 4 URLs
  date: { type: Date, default: Date.now }
}
```

### 3.3 Order Model

```javascript
{
  userId: { type: String, required: true, index: true }, // ObjectId as string
  items: [{ // Array of ordered items
    _id: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true }
  }],
  amount: { type: Number, required: true }, // In currency units
  status: { 
    type: String, 
    required: true, 
    default: "pending",
    enum: ["pending", "Packing", "Shipped", "Out for delivery", 
            "OrderPlaced", "Delivered", "Cancelled", "Payment Failed"]
  },
  address: { type: Object, required: true, firstName: "", lastName: "", email: "", phone: "" },
  paymentMethod: { 
    type: String, 
    required: true, 
    default: "COD", 
    enum: ["COD", "Khalti", "Esewa"] 
  },
  payment: { type: Boolean, required: true, default: false },
  paymentDetails: { type: Object, default: null }, // Gateway-specific
  inventoryState: {
    type: String,
    required: true,
    default: "none",
    enum: ["none", "reserved", "committed", "releasing", "released"]
  },
  khaltiPidx: { type: String, default: "" }, // For Khalti verification
  date: { type: Date, required: true, default: Date.now, index: true },
  dateAdded: { type: Date, default: Date.now }
}
```

### 3.4 Inventory Movement Model

```javascript
{
  productId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  productName: { type: String, required: true },
  orderId: { type: String, default: "" }, // ObjectId as string or empty
  type: {
    type: String,
    required: true,
    enum: ["opening", "restock", "adjustment", "reservation", "sale", "release"]
  },
  quantityChange: { type: Number, required: true }, // Can be negative
  stockAfter: { type: Number, required: true },
  reason: { type: String, required: true },
  date: { type: Date, default: Date.now, index: true }
}
```

---

## 4. API Endpoints Specification

### 4.1 Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/user/register` | No | Register new customer account |
| POST | `/api/user/login` | No | Customer login → JWT token |
| POST | `/api/user/admin` | No | Admin login → JWT token |

### 4.2 Products

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/product/list` | No | Get all products |
| GET | `/api/product/recommendations/:id` | No | Get similar products |
| POST | `/api/product/add` | Admin | Add new product (with image upload) |
| DELETE | `/api/product/remove/:id` | Admin | Remove product |
| POST | `/api/product/single/:id` | No | Get single product (internal) |

### 4.3 Cart

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/cart/get` | Yes | Get user's cart items |
| POST | `/api/cart/add` | Yes | Add item to cart |
| POST | `/api/cart/update` | Yes | Update cart quantity |
| POST | `/api/cart/remove` | Yes | Remove item from cart |
| POST | `/api/cart/sync` | Yes | Sync guest→logged-in cart |

### 4.4 Orders

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/order/place` | Yes | Place cash-on-delivery order |
| POST | `/api/order/userorders` | Yes | Get logged-in user's orders |
| POST | `/api/order/list` | Admin | Get all orders |
| POST | `/api/order/status` | Admin | Update order status |
| DELETE | `/api/order/remove/:id` | Admin | Delete delivered order |
| POST | `/api/order/cancel` | Yes | Customer cancel order |

**Payment Gateways:**
- POST `/api/order/khalti/initiate` - Initiate Khalti payment
- POST `/api/order/khalti/verify` - Verify Khalti payment
- POST `/api/order/esewa/initiate` - Initiate eSewa payment
- POST `/api/order/esewa/verify` - Verify eSewa payment

### 4.5 Inventory (Admin Only)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/inventory/summary` | Admin | Get inventory summary with metrics |
| GET | `/api/inventory/forecast` | Admin | Per-product linear forecast |
| GET | `/api/inventory/analytics` | Admin | Full ML analytics (3-month horizon) |
| GET | `/api/inventory/forecast-summary` | Admin | Quick forecast summary |
| GET | `/api/inventory/movements/:productId` | Admin | Stock movement history |
| POST | `/api/inventory/adjust` | Admin | Adjust stock (restock/adjustment) |
| POST | `/api/inventory/settings` | Admin | Update reorder settings |

### 4.6 Chatbot

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/chat` | No | Send chat message |

---

## 5. Business Logic Algorithms

### 5.1 Inventory Metrics

**Reorder Point Formula:**
```
Reorder Point = (Average Daily Demand × Supplier Lead Time) + Safety Stock

Where:
  Average Daily Demand = Total Units Sold / Number of Days in Window
  Number of Days = min(10, data_months × 30)
```

**Classification:**
- **Out of Stock:** stock = 0
- **Fast-moving:** Average Daily Demand ≥ 10 units/day
- **Slow-moving:** Zero sales in 10-day window
- **Regular:** Normal sales velocity

### 5.2 Linear Regression (Time Series Forecasting)

**Implementation:** Least-Squares Method

```javascript
// Data: chronological series [y0, y1, y2, ..., yn]
// Model: y = slope × x + intercept  (x = [0, 1, 2, ..., n])

// Calculate coefficients:
// xMean = (n-1) / 2
// yMean = sum(y) / n

// slope = sum((xi - xMean) * (yi - yMean)) / sum((xi - xMean)^2)
// intercept = yMean - slope * xMean

// Forecast: y(t+n) = intercept + slope × t

// Evaluation (Chronological split 80% train, 20% test):
// MAE = mean(|actual - predicted|)
// RMSE = sqrt(mean((actual - predicted)^2))
// MAPE = mean(|error| / |actual|) × 100
// R² = 1 - (SS_res / SS_tot)
```

### 5.3 Logistic Regression (Restock Probability)

**Training Data Generation:**
For each (product, month) pair with ≥ 3 months history:
```
Features:
  1. avgDailySales = sum(monthly sales) / (months × 30)
  2. salesLast30d = most recent month sales
  3. salesLast60d = most recent 2 months total
  4. stock = current inventory
  5. leadTimeDays = supplier lead time (days)
  6. safetyStock = safety stock threshold
  7. stockoutFreq = count(0 sales months) / total months
  8. salesVariability = CV = std / mean of monthly sales

Target: 1 if forecast_demand > stock, else 0
  forecast_demand = last_month_sales (prophesied)
```

**Loss Function:**
```
L(θ) = (1/N) * sum(-y*log(σ(Xθ)) - (1-y)*log(1-σ(Xθ))) + λ||θ||₂²

Where σ(z) = 1 / (1 + e^(-z)) is the sigmoid function
```

**Output per Product:**
```
{
  productId: "xxx",
  productName: "...",
  currentStock: N,
  predictedDemand: N,
  restockProbability: 0-100%,
  needsRestock: boolean,
  recommendedReorderQuantity: N
}
```

### 5.4 TF-IDF Product Similarity

**Inverted Index (N, D):**
- N = number of terms
- D = number of products

**tfidf(t, d) = tf(t, d) × idf(t)**

```
tf(t, d) = 1 + log(frequency of t in document d)
idf(t) = 1 + log(N / document_frequency(t))
```

**Cosine Similarity:**
```
cos(A, B) = (A ⋅ B) / (||A|| × ||B||)

Where:
  ⋅ = dot product
  |||| = Euclidean norm
```

**Query Processing:**
1. Tokenize: lowercase, 2-8 char tokens, remove stop words
2. Fuzzy match short tokens using edit distance (2 / 1 / 0 for length ≥8 / 4 / 2)
3. Match type:token, brand:token prefixes
4. Weight: base token (1) + type factor (2) + brand factor (2)

### 5.5 Sales Aggregation (MongoDB Pipeline)

```javascript
// Get eligible orders (completed, not cancelled/failed)
const match = {
  $or: [
    { inventoryState: "committed" },
    { 
      $or: [
        { $and: [{ $not: [{ $expr: { $eq: ["$inventoryState", "reserved"] }] }] }, 
                  { $and: [{ $eq: ["$payment", true] }] },
                  { $or: [{ 
                      $and: [{ $not: [{ $expr: { $eq: ["$status", "Cancelled" ] }] }] },
                            { $and: [{ $eq: ["$paymentMethod", "COD"] }] }
                           ]
                    }]
                }]
      }
    ]
  ]
}

// Get monthly aggregates by product, then sum
db.orders.aggregate([
  { $match: match },
  { $unwind: "$items" },
  {
    $group: {
      _id: {
        productId: { $toString: "$items._id" }, // Use String
        month: {
          $dateToString: {
            format: "%Y-%m",
            date: "$date",
            timezone: "UTC"
          }
        }
      },
      unitsSold: { $sum: "$items.quantity }
    }
  }
])
```

---

## 6. Security Architecture

### 6.1 Authentication Flow

```
1. Login
   POST /api/user/{login/admin}
   Body: { email: "...", password: "..." }
   
   Backend:
     1. Find user by email
     2. bcrypt.compare(password, stored_hash)
     3. If valid: Generate JWT
        JWT Payload: {
          role: "admin" | "user",
          email: "..."
        }
        JWT Header: { alg: "HS256" }
        JWT Signing: JWT_SECRET (hs256)
        JWT Expiry: 30 days
     4. Return: { token: "jwt..." }

2. Authenticated Request
   Headers: {
     "Authorization": "Bearer <jwt>"
   }

3. Middleware Validation
   Auth.js / adminAuth.js:
     1. Extract token from "Bearer <token>"
     2. jwt.verify(token, JWT_SECRET)
     3. On success:
        - req.userId = decoded.id (for userAuth)
        - for adminAuth: verify decoded.email === ADMIN_EMAIL
     4. On error:
        - TokenExpiredError: 401 "Session expired"
        - JsonWebTokenError: 401 "Invalid token"
        - NotBeforeError: 401 "Token not valid (yet)"

4. Frontend Token Handling
   - Store in localStorage
   - Axios interceptor: Add header to all requests
   - On 401: Clear localStorage, redirect to login
```

### 6.2 Payment Signature Generation

**eSewa:**
```javascript
const signedFields = `total_amount=${amount},transaction_uuid=${uuid},product_code=${code}`
const signature = createHmac("sha256", secret)
                   .update(signedFields)
                   .digest("base64")

// Send payment request with {
//   signed_field_names: "total_amount,transaction_uuid,product_code",
//   signature: signature_string
// }
```

**Khalti:**
- Amount in paisa (1 rupee = 100 paisa)
- Purchase order ID = order._id.toString()
- Return URL = `/payment/khalti-return`
- Verify using pidx (Payment ID from response)

### 6.3 Input Validation

| Input | Rules |
|-------|-------|
| Product name/description | Non-empty string, trimmed |
| Price | Number, > 0 |
| Stock | Integer, ≥ 0 |
| Order items | Array of { _id: ObjectId, quantity: integer ≥ 1 } |
| Inventory adjustment quantity | Integer, ≠ 0 |
| Inventory adjustment reason | String, 3-200 chars |

---

## 7. Technology Stack

| Layer | Technology | Rationale |
|-------|------------|----------|
| **Frontend Framework** | React 19 | Latest features, Fast Refresh dev experience |
| **Build Tool** | Vite | Fast HMR, native ES modules, simplified config |
| **Styling** | Tailwind CSS 4.0 | Utility-first, no CSS transpilation, cascade layers |
| **Routing** | React Router DOM v7 | SPA routing, nested routes, data loading/loading |
| **State Management** | React Context API | Sufficient for app scale, no boilerplate |
| **HTTP Client** | Axios | Request/response interceptors, JSON defaults, proxy |
| **Backend Framework** | Express.js | Minimalist, huge ecosystem, middleware support |
| **Template Engine** | None | ES modules native, no HTML server-side rendering |
| **Database** | MongoDB Atlas | Scalable, JSON-like documents, geospatial support |
| **ODM** | Mongoose | ObjectId support, schemas, validation, type casting |
| **Auth** | JWT (jsonwebtoken) | Stateless, scalable, HTTP-only cookies common |
| **Password Hashing** | bcrypt | Industry standard, adaptive work factor |
| **File Upload** | Multer + Cloudinary | Streaming uploads, CDN storage, transform support |
| **Chatboy Rule Engine** | Regex patterns (chatResponses.js) | Simple, maintainable FAQ matching |
| **Similarity Search** | TF-IDF (productSimilarity.js) | No dependencies, good for text, fast |
| **ML/Analytics** | Custom Node.js (linear/logistic Regression) | No ML framework overhead, deterministic |
| **Rate Limiting** | Custom middleware | Specific per-endpoint limits |

---

## 8. Deployment Architecture

### 8.1 Development Environment
```
- Backend: http://localhost:3000
- Frontend: http://localhost:5173 (Vite)
- Admin: http://localhost:5174 (Vite)
- MongoDB: Local or Atlas connection string
- Cloudinary: Developer plan (up to 25GB storage)
- Payment gateways: Sandbox credentials in .env
```

### 8.2 Production Considerations

**Backend:**
- Deploy on Node.js hosting (Render, Railway, or self-hosted VPS)
- Environment variables from provider, not .env
- Keep .gitignore protecting .env files

**Frontend:**
- Build with `npm run build` to generate optimized bundle
- Deploy on Vercel, Netlify, or alongside backend (if monolithic)

**Database:**
- MongoDB Atlas production cluster with backup
- Configure IP whitelist for backend

**Cloudinary:**
- Cloudinary PRO or ENTERPRISE for production usage
- CDN serves images automatically

**Payment Gateways:**
- Use production API keys (sandbox keys incomplete in production)
- Test불망 with sandbox transactions first
- Monitor transaction success/failure with retries

---

## 9. Scalability Considerations

### 9.1 Horizontal Scaling
- **Backend**: Stateless, can use multiple instances behind load balancer
- **Frontend**: Static, served via CDN
- **Database**: MongoDB Atlas auto-sharding for scale

### 9.2 Caching Strategy
- Product list: 10-second polling (ShopContext)
- Product detail: No caching (small payload)
- Inventory summary: 15-second polling (admin)
- Forecasts: 15-second polling (admin)

### 9.3 Performance Optimizations
- **Frontend**:
  - Lazy loaded components
  - Debounced API calls (search)
  - Context update throttling
- **Backend**:
  - Indexes on productId, email (unique, actually), date
  - Aggregation pipelines avoid many queries
  - Stream large data
- **Network**:
  - HTTP/2 push (Vite dev; production optimized)

---

## 10. Reliability & Error Handling

### 10.1 Retry Strategies
- **Payment initiation**: Retry on timeout (with increasing delay)
- **Database writes**: Mongoose built-in transaction retry
- **External APIs**: eSewa, Khalti have their own retry logic

### 10.2 Transaction Safety
- **Inventory operations**: Free-form (try/catch/rollback)
- **Payment commit**: Only commit after gateway confirmation
- **Order state machine**:
  - reserved: Payment not yet processed, can be cancelled/modified
  - committed: Payment confirmed, inventory released, cannot cancel

### 10.3 Data Integrity
- **Idempotency**: Payment endpoints verify pidx/transaction_uuid
- **Atomic updates**: findsoneAndUpdate with filters
- **Stock consistency**: LevelDB for stock tracking

---

## 11. Observability

### 11.1 Logging
- **Backend**: console.log / console.error for debugging
- **Admin/Errors**: FAILED to log critical errors
- **Frontend**: console warning for user feedback

### 11.2 Metrics to Track (Future)
- API response times (e.g., p99 latency)
- Payment success rate
- Order size distribution (AOV, top sellers)
- Inventory turnover rate (sold/day per product)
- Stockout rate (% orders with 0 stock)

### 11.3 Error Tracking (Future)
- Integrate Sentry for frontend
- Create error tracking client for backend

---

## 12. Technology Decisions

### 12.1 Why React + Vite?
- **React 19**: Latest features, improved hooks, compound components
- **Vite**:
  - Near-instant HMR by using esbuild
  - Native ES modules (no Webpack bundle)
  - Simple configuration (no plugins typically needed)
  - Small bundle size (code splitting by default)
  - Native Node.js (no built-in transpilation)

### 12.2 Why Context API over Redux/Zustand?
- **Debugging**: React DevTools can inspect global state
- **Performance**: Only re-renders subscribed components
- **CRD**: axios defaults, top-level
  - For this app scale, context outweighs
  - Lazy loading works with react 18+
  - No boilerplate for complex state

### 12.3 Why no ORM for migrations?
- **Mongoose alone is sufficient**:
  - Schema versioning tracks changes
  - Use git to track migration diff
  - Manual migration scripts (not automatic)

### 12.4 Why no ML framework (TensorFlow.js, PyTorch)?
- **Custom algorithms**: Linear/logistic regression implementable in Node.js
- **Lightweight**: No overhead of large framework
- **Deterministic**: Same algorithm = reproducible results
- **Sufficient**: Only 3 metrics per series (RSquared, MAE, MAPE)
- **No heavy dependencies**: Deploy faster, lighter

### 12.5 Why TF-IDF instead of embeddings?
- **Speed**: TF-IDF + cosine similarity is fast, no neural networks
- **Text**: Good for search, categorization
- **No tokens**: Word2Vec, BERT require pre-trained models
- **Interpretability**: TF-IDF weights are clear

### 12.6 Why MongoDB over PostgreSQL?
- **Schemaless**: No predetermined structure
- **Flexible**: Easy to add new fields without migration
- **Aggregation**: Powerful query engine
- **Horizon**: Free tier includes 512MB-5GB data

---

## 13. Future Improvements (TO_DO)

1. **Frontend:**
   - Product filtering (type, brand, price range)
   - Image lazy loading
   - PWA offline support
   - Accessible ARIA attributes

2. **Backend:**
   - Cache product list (Redis)
   - Rate limit all endpoints
   - API versioning (/api/v1)
   - Response pagination for large lists

3. **Database:**
   - Index on cartData (by userId)
   - Compound indexes on orders (userId, status)
   - Geospatial index on orders (pickup location)

4. **Analytics:**
   - Moving average, exponential smoothing
   - Prophet (Facebook) / ARIMA
   - Product clustering for cross-sells
   - Predictive churn (abandoned orders)

---

*Architecture delivered by Claude Opus 4.5*