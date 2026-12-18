# UDYVEXA SmartFinance — Full-Stack Personal Finance & Expense Management

A full-stack personal finance management platform built for **UDYVEXA Technologies** using the preserved **HTML5 / CSS3 / Vanilla JS** interface (`frontend/`) connected to a **NestJS (TypeScript) + MongoDB Atlas (Mongoose)** REST API (`backend/`).

---

## Architecture Overview

```
UDYVEXA SMARTFINANCE/
├── frontend/                  # Preserved UDYVEXA SmartFinance UI (Vite multi-page)
│   ├── index.html             # Public landing page (Home, Gallery, About, Features, Contact)
│   ├── login.html             # User login page
│   ├── register.html          # User registration page
│   ├── dashboard.html         # Protected dashboard workspace & views
│   ├── style.css              # Design system (light & dark mode, responsive layout)
│   ├── assets/                # Official UDYVEXA logo, hero visuals, health SVGs
│   ├── js/                    # ES6 modules + apiClient.js connecting to /api
│   ├── .env.example
│   ├── vite.config.js         # Multi-page Vite configuration
│   └── vercel.json            # Headers & deployment configuration
│
└── backend/                   # NestJS + TypeScript + Mongoose + JWT + Helmet
    ├── src/
    │   ├── auth/              # Register, Login (HttpOnly cookie + Bearer JWT), Logout, Me
    │   ├── users/             # Profile & bcrypt password updates
    │   ├── categories/        # Default + custom category management
    │   ├── transactions/      # Unified income/expense CRUD, search, filter, sort, pagination
    │   ├── incomes/           # Income convenience endpoints
    │   ├── expenses/          # Expense convenience endpoints
    │   ├── budgets/           # Monthly/category budget caps & 80%/100% alert calculation
    │   ├── savings-goals/     # Savings goal buckets & add-funds contributions
    │   ├── dashboard/         # Live INR summary & account financial data reset
    │   ├── analytics/         # MongoDB aggregation trends, category shares, health status
    │   ├── config/            # Environment validation (ConfigModule)
    │   └── common/            # Guards, decorators, exception filter, finance-math.util.ts
    ├── test/                  # Unit tests for financial calculations & health rules
    └── .env.example
```

---

## Financial Business Logic

- **Total Account Balance** = `Total Income - Total Expenses`
- **Total Savings** = Sum of `currentAmount` across all Savings Goals
- **Available Balance** = `Total Account Balance - Total Savings` *(Savings contributions are allocated, not double-subtracted as expenses)*
- **Financial Health Tiers**:
  - **No Data**: Income = 0 and Expenses = 0
  - **Healthy**: Net savings rate >= 40%
  - **Good**: Net savings rate >= 20% and < 40%
  - **Bad / Caution**: Net savings rate >= 0% and < 20%
  - **Critical / Poor**: Negative Account Balance or Negative Available Balance

---

## Local Setup & Installation

### 1. Prerequisites
- **Node.js** v20+ (tested on `v24.18.0`)
- **npm** 10+ (tested on `11.16.0`)
- A **MongoDB Atlas** cluster & database user URI

### 2. Backend Configuration (`backend/`)
1. Copy `backend/.env.example` to `backend/.env`:
   ```env
   PORT=5000
   MONGODB_URI=<your_mongodb_atlas_connection_string>
   JWT_SECRET=<your_long_random_jwt_secret_min_16_chars>
   JWT_EXPIRES_IN=1d
   CLIENT_ORIGIN=http://localhost:5173
   ```
   > Never commit `.env` files to Git. `.gitignore` ignores `.env` and `node_modules/`.
2. Install dependencies (if not already installed) and run unit tests / dev server:
   ```bash
   cd backend
   npm install
   npm test
   npm run start:dev
   ```
3. Verify health endpoint at `http://localhost:5000/api/health`.

### 3. Frontend Configuration (`frontend/`)
1. Optionally create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```
2. Install dependencies and start Vite:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

---

## REST API Reference (`/api` prefix)

| Module | Endpoints | Notes |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Service & MongoDB connection state |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | JWT (HttpOnly cookie + Bearer header), bcrypt hashing, rate limiting |
| **Users** | `GET /api/users/profile`, `PATCH /api/users/profile`, `PATCH /api/users/change-password` | User-scoped profile & password updates |
| **Categories** | `GET /api/categories`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` | Seeds default income & expense categories on registration |
| **Transactions** | `GET /api/transactions`, `POST /api/transactions`, `PATCH /api/transactions/:id`, `DELETE /api/transactions/:id` | Supports `type`, `search`, `category`, `month`, `date`, `fromDate`, `toDate`, `sortBy`, `page`, `limit` |
| **Budgets** | `GET /api/budgets`, `POST /api/budgets`, `PATCH /api/budgets/:id`, `DELETE /api/budgets/:id` | Live expense aggregation & 80% / 100% alert status |
| **Savings Goals** | `GET /api/goals`, `POST /api/goals`, `PATCH /api/goals/:id`, `POST /api/goals/:id/contribute`, `DELETE /api/goals/:id` | Contribution allocation & progress tracking |
| **Dashboard** | `GET /api/dashboard/summary`, `DELETE /api/dashboard/clear-all` | Live balances, recent transactions, health evaluation |
| **Analytics** | `GET /api/analytics` | Monthly cashflow trends, savings trajectory, category percentages |

---

## Deployment Guide

### Backend (Render / Railway / Fly.io)
- Root directory: `backend`
- Build command: `npm install && npm run build`
- Start command: `npm run start:prod`
- Environment variables: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_ORIGIN` (set to your Vercel frontend URL).

### Frontend (Vercel)
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://<your-backend-domain>/api`
- `frontend/vercel.json` is included so deep links (`/dashboard`, `/incomes`, etc.) route cleanly to `index.html`.
