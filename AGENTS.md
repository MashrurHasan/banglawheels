# AGENTS.md – BanglaWheels Coding Rules

This file governs all AI agents (and human contributors) working on this codebase.

## Feature Ownership

Each feature lives **exclusively** inside its own `src/features/<folder>`. Never reach
across feature boundaries; share only through `src/lib/`, `src/components/`, or
`src/config/`.

| Member | Folders | Deliverable IDs |
|--------|---------|----------------|
| Member 1 | `auth`, `orders`, `discovery`, `admin-metrics` | 1.1, 1.2, 7.1, 11.1, 11.2, 13.2 |
| Member 2 | `catalog`, `admin-catalog`, `reviews` | 2.1–2.3, 3.1–3.3, 12.2, 13.1 |
| Member 3 | `cart`, `checkout`, `admin-orders`, `review-submit` | 4.1, 4.2, 5.1, 5.2, 6.1, 6.2, 12.1 |
| Member 4 | `wishlist`, `notifications`, `collection` | 8.1, 8.2, 9.1–9.3, 10.1, 10.2 |

## Git Rules

- **Never** run `git commit`, `git push`, or `git config`. The human commits.
- Never stage or touch `.git` internals.

## Secrets & Environment

- Read Supabase settings exclusively from `import.meta.env`:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- **Never** print, log, or embed real secrets in code or comments.
- Keep `.env.example` up to date whenever a new env var is introduced.
- `.env.local` is in `.gitignore` — never commit it.
- **No service-role key** in any frontend file, ever.

## Database & Security

- Every table must have Row Level Security (RLS) enabled with explicit policies.
- Policy rules:
  - **Guests**: read catalog (`products`, `categories`, `product_images`) and public collections.
  - **Buyers**: touch only their own rows in `profiles`, `carts`, `cart_items`, `wishlists`,
    `wishlist_items`, `restock_alerts`, `orders`, `order_items`, `reviews`,
    `collections`, `collection_items`, `notifications`.
  - **Admins**: manage catalog tables and all orders; can read/update any order status and flag reviews.

## Domain Rules

- Payment method: **Cash on Delivery (COD) only**. No payment gateway integration.
- Order status values (exact strings, no others):
  - `Pending` → `Shipped` → `Delivered`  (admin transitions)
  - `Paid` = cash collected on delivery (admin marks after delivery)
- Roles: `guest` (unauthenticated), `buyer`, `admin` (stored in `profiles.role`).
- `stock_status` is **derived** from `stock_quantity` at query time — never stored as a column.

## Sprint Gating

- Read `VITE_SPRINT_LEVEL` (default 4) from env.
- Any route/nav item whose sprint > current level must be **hidden** and replaced by
  a "Coming in Sprint N" page.
- Never hard-code sprint numbers in feature components; always reference `src/config/sprints.ts`.

## UI / Style

- Mobile-first layout with Tailwind CSS.
- Simple, clean UI. Do not add extra libraries unless strictly necessary and agreed.
- Shared layout components: `src/components/Layout.tsx`, `src/components/Navbar.tsx`.

## Build

- Always ensure `npm run build` passes before marking work done.
- TypeScript strict mode is on; no `any` casts without a comment explaining why.
