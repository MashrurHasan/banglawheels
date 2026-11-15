# BanglaWheels 🏎

> Hot Wheels Online Dealership – CSE 412 Software Engineering Project

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite + TypeScript |
| Styling | Tailwind CSS 3 (mobile-first) |
| Routing | React Router 7 |
| Backend / DB | Supabase (Auth, Postgres, Storage) |
| Deployment | Vercel (client-side routing via `vercel.json`) |

---

## Quick Start

### 1. Prerequisites

- Node.js ≥ 20
- A free [Supabase](https://supabase.com) project

### 2. Clone & Install

```bash
git clone <repo-url>
cd banglawheels
npm install
```

### 3. Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
VITE_SPRINT_LEVEL=1   # or 2, 3, 4
```

> **Never commit `.env.local`** — it is in `.gitignore`.

### 4. Database Setup

In the Supabase SQL Editor, run the files **in order**:

1. `supabase/migrations/202611130001_init.sql` — creates all tables, indexes, RLS policies and triggers
2. `supabase/seed.sql` — inserts 3 categories and 12 Hot Wheels products

#### Promote a user to admin

After a user registers, run in Supabase SQL Editor:

```sql
UPDATE profiles SET role = 'admin' WHERE id = '<user-uuid>';
```

Find the UUID under **Authentication → Users** in the Supabase Dashboard.

### 5. Run Locally

```bash
npm run dev
```

### 6. Build

```bash
npm run build
```

---

## Sprint Gating

Set `VITE_SPRINT_LEVEL` in `.env.local` to control which features are visible:

| Value | Features unlocked |
|-------|------------------|
| `1` | Catalog, search, auth, admin catalog |
| `2` | + Cart, checkout, orders, admin orders |
| `3` | + Wishlist, notifications, collections |
| `4` | + Discovery feed, reviews, admin metrics |

Routes and nav items for future sprints show a friendly **"Coming in Sprint N"** page.
A **"Sprint N demo"** badge is shown in the footer.

---

## Project Structure

```
banglawheels/
├── docs/
│   ├── backlog.csv          ← WBS source of truth
│   └── PLAN.md              ← deliverable table, sprint goals, folder ownership
├── public/
├── src/
│   ├── assets/
│   ├── components/          ← shared: Layout, Navbar, Footer, ComingSoonPage
│   ├── config/
│   │   └── sprints.ts       ← sprint gating logic
│   ├── features/
│   │   ├── auth/            ← M1: 1.1, 1.2
│   │   ├── orders/          ← M1: 7.1
│   │   ├── discovery/       ← M1: 11.1, 11.2
│   │   ├── admin-metrics/   ← M1: 13.2
│   │   ├── catalog/         ← M2: 2.1–2.3
│   │   ├── admin-catalog/   ← M2: 3.1–3.3
│   │   ├── reviews/         ← M2: 12.2, 13.1
│   │   ├── cart/            ← M3: 4.1, 4.2
│   │   ├── checkout/        ← M3: 5.1, 5.2
│   │   ├── admin-orders/    ← M3: 6.1, 6.2
│   │   ├── review-submit/   ← M3: 12.1
│   │   ├── wishlist/        ← M4: 8.1, 8.2
│   │   ├── notifications/   ← M4: 9.1–9.3
│   │   └── collection/      ← M4: 10.1, 10.2
│   ├── lib/
│   │   └── supabase.ts      ← Supabase client (reads from env)
│   ├── App.tsx              ← router + sprint-gated routes
│   ├── main.tsx
│   └── index.css
├── supabase/
│   ├── migrations/
│   │   └── 202611130001_init.sql
│   └── seed.sql
├── AGENTS.md                ← coding rules for all contributors / AI agents
├── .env.example
├── vercel.json              ← SPA rewrite rule
├── tailwind.config.js
├── vite.config.ts
└── package.json
```

---

## Roles

| Role | Capabilities |
|------|-------------|
| `guest` | Browse catalog, view public collections and reviews |
| `buyer` | + Register/login, cart, checkout, orders, wishlist, restock alerts, collections, submit reviews |
| `admin` | + Manage catalog, orders, inventory, review moderation, store metrics |

## Order Status Flow

```
Pending → Shipped → Delivered
                  → Paid  (cash collected on delivery)
```

Payment is **Cash on Delivery (COD) only**.

---

## RLS Summary

Every table has Row Level Security enabled. Key policies:

- **Guests**: read `products`, `categories`, `product_images`, public `collections` & `collection_items`
- **Buyers**: CRUD on their own `profiles`, `carts`, `cart_items`, `wishlists`, `wishlist_items`, `restock_alerts`, `orders`, `order_items`, `reviews`, `collections`, `collection_items`, `notifications`
- **Admins**: manage all catalog tables and all orders; flag reviews; write notifications

---

## Contributing

See [`AGENTS.md`](./AGENTS.md) for the full rules (git hygiene, secrets, RLS, sprint gating).

> **Never run `git commit`, `git push`, or `git config`** — the human commits.
