# Cosmis Project Documentation

## Overview
The Cosmis project is a full-stack e-commerce application with both Admin and Customer-facing portals. It features inventory management, sales forecasting, order processing, and user authentication across a React admin portal and a customer frontend. The product catalog has been migrated to **electronics** (laptops, mobiles, tablets, accessories).

## Technology Stack

### Frontend Architecture
- **Framework**: React 19 with Vite (5173/5174 development servers)
- **Styling**: Tailwind CSS 4.0 with JIT mode
- **State Management**: React Context (ShopContext) for frontend, Redux-like patterns in admin
- **Routing**: React Router DOM v7 with nested routes
- **UI Components**: 
  - Admin Portal: Navbar, Sidebar with NavLinks, Product List, Inventory, Order Management, Forecasting charts
  - Frontend: Home, About, Contact, Login pages with product browsing
- **API Client**: Axios with response interceptors for automatic token clearing on 401
- **Notifications**: react-toastify for user feedback
- **Image Handling**: Cloudinary for uploads, local asset imports for UI icons/logos

### Backend Architecture
- **Framework**: Express.js with modular route separation
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT-based with role-based access control
  - Admin: Email/password login with admin JWT (`/api/user/admin`)
  - Users: Register, login with bcrypt password hashing
- **File Uploads**: Multer + Cloudinary for image storage
- **API Structure**: RESTful endpoints organized by resource (user, product, order, inventory, cart, chat)
- **Rate Limiting**: chatRateLimit middleware on chat endpoint

### Key Dependencies (Backend)
- `express`, `mongoose`, `bcrypt`, `jsonwebtoken`, `cloudinary`, `multer`, `cors`, `dotenv`, `validator`
- `nodemon` for development

### Key Dependencies (Frontend/Admin)
- `react`, `react-dom`, `react-router-dom`, `react-toastify`
- `@tailwindcss/vite`, `@vitejs/plugin-react`, `eslint`, `globals`

### Development
- **Frontend**: `npm run dev` (port 5173/5174 with proxy to localhost:3000)
- **Backend**: `npm run dev` (port 3000)
- **Environment**: `.env` file required with MONGO_URL, JWT_SECRET, Cloudinary credentials, admin credentials

## Admin Portal Features

### Product Management
| Feature | Description | API Endpoint |
|---------|-------------|--------------|
| List products | Fetch all products with pagination support | `GET /api/product/list` |
| Add product | Multi-image upload (up to 4 images) with validation | `POST /api/product/add` (multer+cloudinary) |
| Remove product | Delete by product ID (admin auth required) | `DELETE /api/product/remove/:id` |
| Single product | Fetch by ID | `GET /api/product/single/:id` |
| Recommendations | Rank products by content similarity | `GET /api/product/recommendations/:id` |

### Inventory Intelligence
- Real-time stock tracking with low-stock alerts
- Reorder point = (avg daily demand × lead time) + safety stock
- Stock movement history with audit trail
- Classification: Fast-moving / Slow-moving / Regular
- Reorder recommendations with suggested quantities

| Feature | Description | API Endpoint |
|---------|-------------|--------------|
| Inventory summary | Products with metrics, policy, reorder status | `GET /api/inventory/summary` |
| Adjust inventory | Stock change with reason audit trail | `POST /api/inventory/adjust` |
| Inventory settings | Per-product lead time & safety stock | `POST /api/inventory/settings` |
| Stock movements | Last 100 movements per product | `GET /api/inventory/movements/:productId` |
| Sales forecast | 6-month history + 3-month linear forecast | `GET /api/inventory/forecast` |

### Machine Learning Sales Analytics (New)
The system implements real-data-driven ML forecasting using MongoDB historical data:

| Feature | Description | API Endpoint |
|---------|-------------|--------------|
| **Linear Regression Forecasting** | Predicts monthly Revenue, Order Count, Units Sold with MAE/RMSE/MAPE/R² evaluation | `GET /api/inventory/analytics` |
| **Logistic Regression Restock** | Trained on real product-month observations; outputs probability + metrics (Accuracy, Precision, Recall, F1, ROC-AUC) | `GET /api/inventory/analytics` |
| **Forecast Summary** | Lightweight KPI summary for dashboard cards | `GET /api/inventory/forecast-summary` |

**Linear Regression**:
- Least-squares method on chronological monthly data
- Separate models for Revenue, Orders, Units Sold
- Forecast horizon: 3 months (configurable)
- Confidence assessment based on data volatility (CV) and R²

**Logistic Regression**:
- Gradient descent with L2 regularization
- Features: avg daily sales, sales last 30/60 days, stock, lead time, safety stock, stockout frequency, sales variability
- Target: restock need (demand > available stock during lead time)
- Chronological train/test split (no random shuffle)

### Sales Forecasting Dashboard (Upgraded)
- **KPI Cards**: Total Revenue, Orders, Units, AOV, Predicted Next-Month Revenue/Orders/Units
- **Trend Charts**: Actual-vs-Predicted for Revenue, Orders, Units (3-chart grid)
- **Model Evaluation Panel**: MAE, RMSE, MAPE, R² per metric; test/train sizes
- **Data Sufficiency Warnings**: Explicit alerts when < 6 months data or insufficient product-month observations
- **Product Restock Table**: Per-product restock probability, recommended reorder quantity

### Order Management
- Status tracking: OrderPlaced → Packing → Shipped → Out for delivery → Delivered
- Cancelled orders (unpaid, non-delivered)
- Delete only for delivered/completed orders
- Payment tracking (COD, online payment status)

| Feature | Description | API Endpoint |
|---------|-------------|--------------|
| List orders | All orders with pagination | `POST /api/order/list` (admin auth) |
| Status update | Change order status | `POST /api/order/status` (admin auth) |
| Delete order | Remove delivered/completed orders | `DELETE /api/order/remove/:id` (admin auth) |
| Place order | New order creation with payment initiation | `POST /api/order/place` (user auth) |
| User orders | Fetch orders for logged-in user | `POST /api/order/userorders` (user auth) |

### Payment Integration
- **Razorpay**: Primary payment gateway
- **Esewa**: Alternative payment gateway
- **Khalti**: Alternative payment gateway
- Payment initiation + verification flow for each gateway

### User Authentication
- **Admin**: Hardcoded credentials from `.env` (ADMIN_EMAIL, ADMIN_PASSWORD)
- **Regular users**: Email/password with bcrypt hashing, JWT tokens (30-day expiry)
- Token-based auth: `Authorization: Bearer <token>` header on all protected routes
- Automatic token clearing on 401 responses in admin portal

## Backend API Route Structure

```
GET  /api/user        → register, login
POST /api/user/admin  → admin login (hardcoded credentials)
GET  /api/product     → list products
POST /api/product/add → add product (multipart/form-data, cloudinary)
DELETE /api/product/remove/:id → remove product
GET  /api/product/single/:id → product detail
GET  /api/product/recommendations/:id → similar products

GET  /api/inventory/summary → inventory with metrics
GET  /api/inventory/forecast → product-level monthly sales history
GET  /api/inventory/analytics → ML analytics (regression, evaluation, forecasts)
GET  /api/inventory/forecast-summary → lightweight forecast summary
GET  /api/inventory/movements/:productId → movement history
POST /api/inventory/adjust → stock adjustment
POST /api/inventory/settings → reorder settings

GET  /api/order/list → all orders (admin)
POST /api/order/status → update status (admin)
DELETE /api/order/remove/:id → delete order (admin)
POST /api/order/place → place new order (user)
POST /api/order/userorders → user's orders (user)

POST /api/order/cancel → cancel unpaid order (user)
POST /api/order/khalti/initiate → Khalti payment init (user)
POST /api/order/khalti/verify → Khalti payment verify (user)
POST /api/order/esewa/initiate → Esewa payment init (user)
POST /api/order/esewa/verify → Esewa payment verify (user)

POST /api/cart/get → fetch cart (user)
POST /api/cart/add → add item (user)
POST /api/cart/update → update qty (user)
POST /api/cart/remove → remove item (user)

POST /api/chat → send message (rate-limited)
```

## Product Categories (Electronics)

### Brands
- Dell
- HP
- Lenovo
- Apple
- Samsung
- ASUS
- Acer

### Types
- Laptop
- Mobile
- Tablet
- Headphone
- Charger
- Smartwatch

## Database Schema (Key Collections)

### `users` collection
- `name`: String
- `email`: String (unique, validated)
- `password`: String (bcrypt hash)
- `role`: String ("user" or "admin")
- `createdAt`: Date

### `products` collection
- `name`: String
- `description`: String
- `price`: Number
- `type`: String (laptop, mobile, tablet, headphone, charger, smartwatch)
- `brand`: String (dell, hp, lenovo, apple, samsung, asus, acer)
- `bestseller`: Boolean
- `image`: [String] (Cloudinary secure_urls)
- `stock`: Number (default 0)
- `leadTimeDays`: Number (default 7)
- `safetyStock`: Number (default 5)
- `movementSpeed`: String (Fast-moving/Slow-moving/Regular)
- `reorderPoint`: Number (computed)
- `recommendedReorderQuantity`: Number (computed)
- `date`: Date (creation timestamp)

### `orders` collection
- `userId`: ObjectId (reference to user)
- `items`: Array of {productId, name, quantity, price}
- `payment`: Boolean (done/pending)
- `paymentMethod`: String (Razorpay/Esewa/COD)
- `status`: String (OrderPlaced/Packed/Shipped/Out for delivery/Delivered/Cancelled)
- `amount`: Number
- `date`: Date

### `inventoryMovements` collection
- `productId`: ObjectId
- `productName`: String
- `orderId`: String
- `type`: String (restock/adjustment)
- `quantityChange`: Number
- `stockAfter`: Number
- `reason`: String (3-200 chars)
- `date`: Date

## Environment Configuration (.env)

```
MONGO_URL=mongodb://localhost:27017/cosmis
JWT_SECRET=your_256_bit_secret_key_minimum
ADMIN_EMAIL=admin@cosmis.com
ADMIN_PASSWORD=secure_admin_password
CLOUDINARY_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_SECRET_KEY=your_api_secret
PORT=3000
```

## Development Setup

### Prerequisites
- Node.js 20+ (for ESM type "module")
- MongoDB running locally or remote connection
- Cloudinary account for image uploads

### Frontend Setup
```bash
cd Frontend
npm install
npm run dev      # starts Vite on port 5173/5174
```

The frontend proxies `/api` requests to `http://localhost:3000` (backend).

### Backend Setup
```bash
cd Backend
npm install
npm run dev      # starts Express on port 3000 (nodemon)
```

### Verify
- Admin portal: http://localhost:5174
- Login with admin credentials from .env
- Frontend: http://localhost:5173

## API Response Format
All success responses: `{ success: true, data, message? }`
All error responses: `{ success: false, message }`
Status codes: 200 (success), 400 (bad request), 401 (unauthorized), 404 (not found), 500 (server error)

## Key Code Quality Notes

### Authentication Flow
1. User logs in → receives JWT token
2. Token stored in localStorage, sent as `Authorization: Bearer <token>` header
3. Backend `authUser` middleware verifies token with `jwt.verify()` using `JWT_SECRET`
4. Admin route additionally checks `decoded.email === process.env.ADMIN_EMAIL`
5. On 401 in admin portal, token is cleared and user redirected to login

### Image Upload Flow
1. Admin selects up to 4 images in Add Product form
2. Multer saves files to disk temporarily
3. Controller uploads each to Cloudinary via `cloudinary.uploader.upload()`
4. Returns `secure_url` array stored in product document
5. Important: Brand and type are lowercased/trimmed before save

### Inventory Policy Constants
- `salesWindowDays`: 10 (last 10 days for demand calculation)
- `fastMoverUnitsPerDay`: 10 (threshold for "Fast-moving" classification)
- `defaultLeadTimeDays`: 7 (supplier default)
- `defaultSafetyStock`: 5 (minimum buffer stock)

### Sales Forecasting Math
- **Linear regression**: `y = intercept + slope × x` using least-squares method
- **Restock probability**: Logistic regression trained on real product-month observations
- **Reorder point**: `(avgDailyDemand × leadTimeDays) + safetyStock`
- **Coverage gap**: `(requiredStock - currentStock) / (requiredStock + currentStock)`
- Probability ≥ 0.5 triggers restock recommendation

## Known Patterns & Conventions

### Token Management
- Admin portal uses Axios response interceptor to clear token on 401
- Token persists in localStorage across page reloads
- Login state checked at app start: `token === "" ? <Login /> : <Protected />`

### Error Handling Pattern
- All controllers wrap async operations in try/catch
- Errors logged to console with descriptive prefix
- User-facing messages from `response.data.message` or `error.message`
- Consistent `{ success: true/false, message }` JSON format

### Component Structure
- Presentational components: Navbar, Sidebar, List, Inventory, Order, Add, Forecasting
- Context provider: ShopContext (frontend only)
- Routes defined in Admin App.jsx with token-gated access
- Tailwind classes for all styling (no custom CSS beyond index.css)

### Security Considerations
- Passwords bcrypt-hashed (10 salt rounds)
- JWT short expiry (30 days)
- Admin credentials from .env (not database)
- CORS configured for specific frontend origins
- Input validation on admin routes (product ID, quantities, reasons)
- Stock adjustment prevents negative inventory with descriptive error

## Testing
```bash
cd Backend
npm test
```
25 unit tests covering:
- Admin authentication (token expiry, invalid tokens)
- Inventory metrics (reorder points, classification)
- Product similarity recommendations (cosine similarity, typo tolerance)
- Sales forecasting utilities (month keys, history building)
- Linear regression (fit, evaluate, forecast, confidence)
- Logistic regression (train, evaluate, chronological split)

## Documentation Status
The project has comprehensive component documentation and follows modern React and Express patterns. API endpoints are well-structured and follow REST principles. The ML analytics engine is transparent about data sufficiency and model limitations.

## Khalti connection troubleshooting

The `204 No Content` response to an `OPTIONS` request is the browser's CORS
preflight and is expected; it is not the Khalti payment-initiation response.
The browser sends the actual `POST /api/order/khalti/initiate` only after that
preflight succeeds.

If the backend reports that it could not connect to `dev.khalti.com`, its
outbound request to Khalti timed out. This points to connectivity from the
machine running the backend, not a confirmed Khalti outage or cyberattack.
Check that `Backend/.env` has
`KHALTI_API_URL=https://dev.khalti.com/api/v2`, that the backend machine can
resolve and reach `dev.khalti.com` over HTTPS (port 443), and that its firewall,
proxy, or hosting provider permits the outbound connection. Restart the
backend after changing environment variables. For production, use
`https://khalti.com/api/v2` and the matching production secret key instead.

If the connection works but initiation still fails, check the backend response
body and verify that `KHALTI_SECRET_KEY` is the sandbox `live_secret_key` from
the Khalti merchant dashboard. Never put the secret key in frontend code.