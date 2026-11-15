# BanglaWheels – Project Plan

> **CSE 412 – Software Engineering Project**
> Source of truth: `docs/backlog.csv` (28 deliverables, IDs 1.1 – 13.2)

---

## ⚠️ Mismatch / Adjustment Notice

| # | Description |
|---|-------------|
| 1 | **Deliverable 1.1 scope expanded**: The WBS names it "Buyer Registration & Secure Login", but the project requires it to cover **both** buyer and admin login with role-based redirect and admin-route protection. This adjustment is reflected in the ownership table and in AGENTS.md. |
| 2 | **Deliverable 13.1 cross-module ownership**: ID 13.1 (Review Moderation & Flagging System) lives in Module 13 (Store Administration) but is owned by **Member 2** (who also owns `reviews` / `admin-catalog`). The `src/features/reviews/AdminReviewsPage.tsx` placeholder is created under Member 2's `reviews` folder. This is intentional per the prompt; the `reviews` feature folder serves double duty. |
| 3 | **No missing or extra IDs**: All 28 WBS deliverables are accounted for across the 4 members with zero gaps. |

---

## A) Full Deliverable Table

| ID | Deliverable Name | Role | Sprint | Feature Folder | Member |
|----|-----------------|------|--------|---------------|--------|
| 1.1 | Buyer Registration & Secure Login *(+ admin login)* | Buyer / Admin | 1 | `auth` | M1 |
| 1.2 | User Profile & Delivery Address Management | User | 1 | `auth` | M1 |
| 2.1 | Hot Wheels Catalog Browsing & Pagination | Guest / Buyer | 1 | `catalog` | M2 |
| 2.2 | Multi-Faceted Search & Category Filtering | Guest / Buyer | 1 | `catalog` | M2 |
| 2.3 | Hot Wheels Product Details & Image Gallery | Guest / Buyer | 1 | `catalog` | M2 |
| 3.1 | Category & Series Taxonomy Setup | Dealership Admin | 1 | `admin-catalog` | M2 |
| 3.2 | Product CRUD & Multi-Image Upload | Dealership Admin | 1 | `admin-catalog` | M2 |
| 3.3 | Inventory Stock Adjustment & Status Flags | Dealership Admin | 1 | `admin-catalog` | M2 |
| 4.1 | Persistent Cart Management | Buyer | 2 | `cart` | M3 |
| 4.2 | Inventory Stock Validation Guard | System / Buyer | 2 | `cart` | M3 |
| 5.1 | Delivery Information & COD Checkout Form | Buyer | 2 | `checkout` | M3 |
| 5.2 | Order Placement & Inventory Deduction | Buyer / System | 2 | `checkout` | M3 |
| 6.1 | Admin Order Dashboard & Filter by Status | Dealership Admin | 2 | `admin-orders` | M3 |
| 6.2 | Order Status Transition & Invoice Slip | Dealership Admin | 2 | `admin-orders` | M3 |
| 7.1 | Order History & Status Timeline | Buyer | 2 | `orders` | M1 |
| 8.1 | Wishlist Add/Remove & Dedicated View | Buyer | 3 | `wishlist` | M4 |
| 8.2 | Quick Move-to-Cart from Wishlist | Buyer | 3 | `wishlist` | M4 |
| 9.1 | Restock Alert Subscription Toggle | Buyer | 3 | `notifications` | M4 |
| 9.2 | Automated Restock Notification Dispatch | System | 3 | `notifications` | M4 |
| 9.3 | In-App Notification Center & Read State | Buyer | 3 | `notifications` | M4 |
| 10.1 | Showcase Creation & Item Curation | Collector | 3 | `collection` | M4 |
| 10.2 | Public / Private Showcase Privacy Controls | Collector | 3 | `collection` | M4 |
| 11.1 | Collector Showcase Discovery Feed | Guest / Collector | 4 | `discovery` | M1 |
| 11.2 | Collector Public Showcase Profile View | Guest / Collector | 4 | `discovery` | M1 |
| 12.1 | Verified Buyer Star Rating & Review Submission | Buyer | 4 | `review-submit` | M3 |
| 12.2 | Public Product Reviews & Aggregate Rating Display | Guest / Buyer | 4 | `reviews` | M2 |
| 13.1 | Review Moderation & Flagging System | Dealership Admin | 4 | `reviews` | M2 |
| 13.2 | Store Metrics & Inventory Health Overview | Dealership Admin | 4 | `admin-metrics` | M1 |

---

## B) Sprint Goals

| Sprint | "What we demo" |
|--------|---------------|
| **Sprint 1** | A guest can browse the full Hot Wheels catalog, search/filter by category/series, view product details & image gallery; an admin can log in and manage categories, products, and stock levels. |
| **Sprint 2** | A logged-in buyer can add items to a persistent cart (with inventory guard), complete a COD checkout, place an order, and track order status; the admin can view, filter, and update all orders with invoices. |
| **Sprint 3** | A buyer can wishlist products, subscribe to restock alerts and receive in-app notifications; a collector can create a public or private showcase of their Hot Wheels collection. |
| **Sprint 4** | Guests and collectors can browse a community discovery feed of public showcases; verified buyers can submit star ratings and reviews; admins can moderate/flag reviews and view store metrics & inventory health. |

---

## C) Feature Folder Ownership

```
src/features/
├── auth/              ← Member 1  (1.1, 1.2)
├── orders/            ← Member 1  (7.1)
├── discovery/         ← Member 1  (11.1, 11.2)
├── admin-metrics/     ← Member 1  (13.2)
│
├── catalog/           ← Member 2  (2.1, 2.2, 2.3)
├── admin-catalog/     ← Member 2  (3.1, 3.2, 3.3)
├── reviews/           ← Member 2  (12.2, 13.1)
│
├── cart/              ← Member 3  (4.1, 4.2)
├── checkout/          ← Member 3  (5.1, 5.2)
├── admin-orders/      ← Member 3  (6.1, 6.2)
├── review-submit/     ← Member 3  (12.1)
│
├── wishlist/          ← Member 4  (8.1, 8.2)
├── notifications/     ← Member 4  (9.1, 9.2, 9.3)
└── collection/        ← Member 4  (10.1, 10.2)
```

> [!NOTE]
> `reviews/AdminReviewsPage.tsx` (ID 13.1) lives in Member 2's `reviews` folder even
> though Module 13 is "Store Administration". This was an intentional cross-module
> ownership decision in the WBS assignment. See mismatch notice above.
