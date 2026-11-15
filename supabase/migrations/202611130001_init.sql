-- ============================================================
-- BanglaWheels – Initial Schema
-- Migration: 202611130001_init.sql
-- ============================================================

-- ── Extensions ───────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Helper: updated_at trigger ───────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ══════════════════════════════════════════════════════════════
-- 1. PROFILES
-- Extends auth.users; role 'buyer' | 'admin'
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name    TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT 'buyer'
                 CHECK (role IN ('buyer', 'admin')),
  phone        TEXT,
  address      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auto-create profile on sign-up
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'buyer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles: users read own"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles: users update own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "profiles: admins read all"
  ON profiles FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 2. CATEGORIES
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS categories (
  category_id   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_name TEXT NOT NULL UNIQUE,
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "categories: public read"
  ON categories FOR SELECT USING (true);

CREATE POLICY "categories: admins write"
  ON categories FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 3. PRODUCTS
-- stock_status is DERIVED (not stored); compute via:
--   CASE WHEN stock_quantity = 0 THEN 'out_of_stock' ELSE 'in_stock' END
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS products (
  product_id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id     UUID NOT NULL REFERENCES categories(category_id) ON DELETE RESTRICT,
  series          TEXT,
  product_name    TEXT NOT NULL,
  description     TEXT,
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  stock_quantity  INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_name     ON products USING gin(to_tsvector('english', product_name));

CREATE TRIGGER products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "products: public read"
  ON products FOR SELECT USING (true);

CREATE POLICY "products: admins write"
  ON products FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 4. PRODUCT IMAGES
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS product_images (
  image_id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  image_url   TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_images_product ON product_images(product_id);

ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "product_images: public read"
  ON product_images FOR SELECT USING (true);

CREATE POLICY "product_images: admins write"
  ON product_images FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 5. CARTS & CART ITEMS
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS carts (
  cart_id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart_items (
  cart_item_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cart_id      UUID NOT NULL REFERENCES carts(cart_id) ON DELETE CASCADE,
  product_id   UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  quantity     INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  UNIQUE (cart_id, product_id)
);

CREATE INDEX idx_cart_items_cart    ON cart_items(cart_id);
CREATE INDEX idx_cart_items_product ON cart_items(product_id);

ALTER TABLE carts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "carts: owner only"
  ON carts FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "cart_items: owner only"
  ON cart_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM carts c WHERE c.cart_id = cart_items.cart_id AND c.user_id = auth.uid())
  );

-- ══════════════════════════════════════════════════════════════
-- 6. WISHLISTS & WISHLIST ITEMS
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS wishlists (
  wishlist_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wishlist_items (
  wishlist_item_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wishlist_id      UUID NOT NULL REFERENCES wishlists(wishlist_id) ON DELETE CASCADE,
  product_id       UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  added_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (wishlist_id, product_id)
);

CREATE INDEX idx_wishlist_items_wishlist ON wishlist_items(wishlist_id);

ALTER TABLE wishlists      ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlist_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wishlists: owner only"
  ON wishlists FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "wishlist_items: owner only"
  ON wishlist_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM wishlists w WHERE w.wishlist_id = wishlist_items.wishlist_id AND w.user_id = auth.uid())
  );

-- ══════════════════════════════════════════════════════════════
-- 7. RESTOCK ALERTS
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS restock_alerts (
  alert_id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  alert_status TEXT NOT NULL DEFAULT 'active'
                 CHECK (alert_status IN ('active', 'notified', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notified_at TIMESTAMPTZ,
  UNIQUE (user_id, product_id)
);

CREATE INDEX idx_restock_alerts_product ON restock_alerts(product_id);

ALTER TABLE restock_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "restock_alerts: owner read/write"
  ON restock_alerts FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "restock_alerts: admins read"
  ON restock_alerts FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 8. ORDERS & ORDER ITEMS
-- order_status: Pending | Paid | Shipped | Delivered
-- payment_method: COD only
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS orders (
  order_id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  order_date       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivery_address TEXT NOT NULL,
  total_amount     NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  payment_method   TEXT NOT NULL DEFAULT 'COD'
                     CHECK (payment_method = 'COD'),
  order_status     TEXT NOT NULL DEFAULT 'Pending'
                     CHECK (order_status IN ('Pending', 'Paid', 'Shipped', 'Delivered')),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_user   ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(order_status);

CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS order_items (
  order_item_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id      UUID NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
  product_id    UUID NOT NULL REFERENCES products(product_id) ON DELETE RESTRICT,
  quantity      INTEGER NOT NULL CHECK (quantity > 0),
  unit_price    NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0)
);

CREATE INDEX idx_order_items_order   ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);

ALTER TABLE orders      ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "orders: buyer reads own"
  ON orders FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "orders: buyer inserts own"
  ON orders FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "orders: admins manage all"
  ON orders FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

CREATE POLICY "order_items: buyer reads own"
  ON order_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM orders o WHERE o.order_id = order_items.order_id AND o.user_id = auth.uid())
  );

CREATE POLICY "order_items: buyer inserts own"
  ON order_items FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM orders o WHERE o.order_id = order_items.order_id AND o.user_id = auth.uid())
  );

CREATE POLICY "order_items: admins manage all"
  ON order_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 9. REVIEWS
-- Verified buyer reviews (linked to order_item_id).
-- is_flagged for admin moderation (deliverable 13.1).
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS reviews (
  review_id     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id    UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES order_items(order_item_id) ON DELETE CASCADE,
  rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_flagged    BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (user_id, order_item_id)   -- one review per purchased item
);

CREATE INDEX idx_reviews_product ON reviews(product_id);
CREATE INDEX idx_reviews_user    ON reviews(user_id);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reviews: public read non-flagged"
  ON reviews FOR SELECT USING (is_flagged = FALSE);

CREATE POLICY "reviews: buyer inserts own (verified)"
  ON reviews FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reviews: buyer updates own"
  ON reviews FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "reviews: admins manage all"
  ON reviews FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ══════════════════════════════════════════════════════════════
-- 10. COLLECTIONS & COLLECTION ITEMS
-- visibility: 'public' | 'private'
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS collections (
  collection_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  description   TEXT,
  visibility    TEXT NOT NULL DEFAULT 'private'
                  CHECK (visibility IN ('public', 'private')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_collections_user       ON collections(user_id);
CREATE INDEX idx_collections_visibility ON collections(visibility);

CREATE TRIGGER collections_updated_at
  BEFORE UPDATE ON collections
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS collection_items (
  collection_item_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  collection_id      UUID NOT NULL REFERENCES collections(collection_id) ON DELETE CASCADE,
  product_id         UUID REFERENCES products(product_id) ON DELETE SET NULL,  -- nullable: custom items
  model_name         TEXT NOT NULL,
  photo_url          TEXT,
  notes              TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_collection_items_collection ON collection_items(collection_id);

ALTER TABLE collections      ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "collections: owner manages own"
  ON collections FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "collections: guests read public"
  ON collections FOR SELECT USING (visibility = 'public');

CREATE POLICY "collection_items: owner manages own"
  ON collection_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM collections c WHERE c.collection_id = collection_items.collection_id AND c.user_id = auth.uid())
  );

CREATE POLICY "collection_items: guests read public collections"
  ON collection_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM collections c WHERE c.collection_id = collection_items.collection_id AND c.visibility = 'public')
  );

-- ══════════════════════════════════════════════════════════════
-- 11. NOTIFICATIONS
-- ══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS notifications (
  notification_id   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,   -- e.g. 'restock', 'order_update'
  message           TEXT NOT NULL,
  is_read           BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user    ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(user_id, is_read);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications: owner only"
  ON notifications FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "notifications: admins insert"
  ON notifications FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );
