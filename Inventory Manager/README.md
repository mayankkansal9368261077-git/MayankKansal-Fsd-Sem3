# StockFlow — Multi-Shop Retail Inventory Management Frontend

A modern, responsive, multi-shop Retail Inventory Management System frontend built with **React**, **Vite**, **JavaScript**, **CSS**, **React Router DOM**, **Axios**, **Recharts**, and **Lucide React**.

## Features
- **Authentication & Multi-Shop Isolation**: Shop registration and login pages with show/hide password, remember me, JWT Axios interceptor, and automatic 401 redirect. Every request relies on the backend deriving the shop from the JWT token — no manual `shopId` is ever sent.
- **Dashboard**: 6 KPI summary cards, 4 interactive Recharts visualizations (Monthly Sales & Revenue, Purchase vs Sales, Top Selling Products, Stock Category Distribution), and a recent transactions table.
- **Products Management**: Search by name/SKU, filter by category and low-stock status, Grid/Table toggle, add/edit/delete modals with confirmation.
- **Google Drive Product Images**: Paste share links like `https://drive.google.com/file/d/FILE_ID/view?usp=sharing` to auto-convert to `https://drive.google.com/uc?export=view&id=FILE_ID` with live preview and automatic placeholder fallback.
  - *Tip*: Set Google Drive sharing permission to **Anyone with the link – Viewer**.
- **Product Details & Stock History**: Full product metadata and chronological stock movement log.
- **Stock Management**: Add, remove, or adjust stock with notes and supplier/customer tracking (persisted via backend before updating displayed stock).
- **Suppliers & Customers**: Full CRUD with search, GSTIN support, purchase/sales history modals, and totals.
- **Purchase Bills**: Multi-item bills with live calculations, discount, optional GST, and printable invoice view.
- **Sales Bills (POS)**: Retail point-of-sale interface with saved/walk-in customer support, live stock availability checks, over-selling prevention, and printable customer invoices.
- **Reports**: Daily Sales, Monthly Sales & Revenue, Purchase Reports, Profit Estimation, Top Selling Products, Low Stock Products, and Stock Valuation — with date filters and CSV export.
- **Settings**: Shop profile, owner details, API base URL info, and logout.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure the API base URL (optional — defaults to `/api`, which the Vite dev server proxies to `http://localhost:5000`):
   Copy `.env.example` to `.env` and edit `VITE_API_BASE_URL` if needed.
3. Start development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Backend Setup

1. Start MongoDB locally or prepare a MongoDB Atlas connection string.
2. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and `PORT`.
3. Install and start the backend:
   ```bash
   cd backend
   npm install
   npm start
   ```
4. Verify the backend at `http://localhost:5000/api/health`.

MongoDB transactions are used for stock adjustments, purchases, and sales. Local MongoDB must run as a replica set for transactions; MongoDB Atlas provides transaction support.

## Expected Backend API Endpoints
Base URL: `http://localhost:5000/api`

- **Auth**: `POST /auth/register`, `POST /auth/login`
- **Products**: `GET /products`, `GET /products/:id`, `POST /products`, `PUT /products/:id`, `DELETE /products/:id`, `GET /products/:id/history`
- **Suppliers**: `GET /suppliers`, `POST /suppliers`, `PUT /suppliers/:id`, `DELETE /suppliers/:id`
- **Customers**: `GET /customers`, `POST /customers`, `PUT /customers/:id`, `DELETE /customers/:id`
- **Stock**: `POST /stock/adjust`
- **Purchase Bills**: `GET /purchases`, `POST /purchases`
- **Sales Bills**: `GET /sales`, `POST /sales`
- **Reports**: `GET /reports/summary`, `GET /reports/monthly`
