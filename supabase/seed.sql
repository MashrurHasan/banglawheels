-- ============================================================
-- BanglaWheels – Seed Data
-- Run AFTER applying the migration.
-- ============================================================

-- ── 3 Categories ─────────────────────────────────────────────
INSERT INTO categories (category_id, category_name, description) VALUES
  ('11111111-0000-0000-0000-000000000001', 'Mainline',   'Standard mainline Hot Wheels cars sold in blister packs'),
  ('11111111-0000-0000-0000-000000000002', 'Premium',    'Car Culture, Boulevard, and other premium collector series'),
  ('11111111-0000-0000-0000-000000000003', 'Exclusive',  'Store exclusives, con specials, and Red-Line Club releases');

-- ── 12 Hot Wheels Products (2 sold out) ──────────────────────
INSERT INTO products (product_id, category_id, series, product_name, description, price, stock_quantity) VALUES
  -- Mainline (8 items)
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'HW Race Team',   '2024 Chevrolet Camaro SS',       'Race-spec Camaro in blue with HW Race Team livery',       4.99,  25),
  ('22222222-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'HW Exotics',     'Lamborghini Huracán LP 620-2',   'Wild Lamborghini in orange with flame deco',              4.99,  18),
  ('22222222-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'Street Beasts',  'Twin Mill',                      'Iconic Hot Wheels fantasy car with twin engines',         4.99,   0),   -- SOLD OUT
  ('22222222-0000-0000-0000-000000000004', '11111111-0000-0000-0000-000000000001', 'HW Race Team',   'Formula Trigger',                'Open-wheel Formula racer in white with sponsor logos',    4.99,  40),
  ('22222222-0000-0000-0000-000000000005', '11111111-0000-0000-0000-000000000001', 'HW Daredevils',  'Bone Shaker',                    'Classic hot rod skull car, fan favourite since 2006',     4.99,  12),
  ('22222222-0000-0000-0000-000000000006', '11111111-0000-0000-0000-000000000001', 'HW Exotics',     'Porsche 911 GT3 RS',             'German precision in silver with track-ready graphics',    4.99,  30),
  ('22222222-0000-0000-0000-000000000007', '11111111-0000-0000-0000-000000000001', 'HW Race Team',   'Toyota GR Supra',                'Japanese sports car hero in red with gold wheels',        4.99,  22),
  ('22222222-0000-0000-0000-000000000008', '11111111-0000-0000-0000-000000000001', 'HW Daredevils',  'Deora III',                      'Far-out surf truck concept, fluorescent green',           4.99,   0),   -- SOLD OUT
  -- Premium (2 items)
  ('22222222-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000002', 'Car Culture',    'Honda S2000',                    'Real Riders, fully detailed Japanese sports roadster',   14.99,   8),
  ('22222222-0000-0000-0000-000000000010', '11111111-0000-0000-0000-000000000002', 'Boulevard',      'Datsun 240Z',                    'Rubber tires, detailed interior, collector grade',        14.99,   5),
  -- Exclusive (2 items)
  ('22222222-0000-0000-0000-000000000011', '11111111-0000-0000-0000-000000000003', 'Red-Line Club',  'RLC Deora II (Blue Flames)',     'Members-only exclusive, die-cast perfection',             49.99,   3),
  ('22222222-0000-0000-0000-000000000012', '11111111-0000-0000-0000-000000000003', 'Super Treasure Hunt', 'Mystery Machine',           'Super TH with Spectraflame finish and Real Riders',       34.99,   2);

-- ── How to promote a user to admin ───────────────────────────
-- After a user registers, run the following in the Supabase SQL Editor
-- (replace <user-uuid> with the actual auth.users id):
--
--   UPDATE profiles
--   SET role = 'admin'
--   WHERE id = '<user-uuid>';
--
-- You can find the UUID in the Supabase Dashboard under
-- Authentication → Users, or by running:
--   SELECT id, email FROM auth.users WHERE email = 'admin@example.com';
