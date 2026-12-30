-- Normalized Multi-Tenant Pharmacy Schema for Cloudflare D1 (SQLite)
-- All monetary amounts are stored as INTEGER paise (INR * 100) to avoid floating-point errors.

PRAGMA foreign_keys = ON;

-- 1. Pharmacies (multi-tenant root)
CREATE TABLE IF NOT EXISTS pharmacies (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  pharmacy_type TEXT NOT NULL DEFAULT 'retail' CHECK (pharmacy_type IN ('retail', 'hospital', 'clinic')),
  drug_licence_number TEXT NOT NULL DEFAULT '',
  licence_type TEXT NOT NULL DEFAULT 'Form 20 & 21 (Retail)',
  licence_holder_name TEXT NOT NULL DEFAULT '',
  licence_holder_photo_url TEXT NOT NULL DEFAULT '',
  gst_number TEXT NOT NULL DEFAULT '',
  address_line1 TEXT NOT NULL DEFAULT '',
  address_line2 TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'Uttar Pradesh',
  pincode TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  opening_hours TEXT NOT NULL DEFAULT '',
  google_maps_url TEXT NOT NULL DEFAULT '',
  public_url TEXT NOT NULL DEFAULT '',
  show_selling_price INTEGER NOT NULL DEFAULT 1,
  show_stock_count INTEGER NOT NULL DEFAULT 0,
  show_ptr_ptc INTEGER NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER NOT NULL DEFAULT 10,
  is_demo INTEGER NOT NULL DEFAULT 1,
  last_inventory_update TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Admin Users (scoped to pharmacy_id)
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'pharmacist')),
  is_active INTEGER NOT NULL DEFAULT 1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (pharmacy_id, email),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
);

-- 3. Admin Sessions (token_hash stored, never raw token)
CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  pharmacy_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE,
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
);

-- 4. Medicine Categories
CREATE TABLE IF NOT EXISTS medicine_categories (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (pharmacy_id, slug),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
);

-- 5. Medicines
CREATE TABLE IF NOT EXISTS medicines (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  category_id TEXT,
  name TEXT NOT NULL,
  brand_name TEXT NOT NULL DEFAULT '',
  generic_name TEXT NOT NULL DEFAULT '',
  composition TEXT NOT NULL DEFAULT '',
  manufacturer TEXT NOT NULL DEFAULT '',
  strength TEXT NOT NULL DEFAULT '',
  pack_size TEXT NOT NULL DEFAULT '',
  mrp_paise INTEGER NOT NULL DEFAULT 0 CHECK (mrp_paise >= 0),
  selling_price_paise INTEGER CHECK (selling_price_paise IS NULL OR selling_price_paise >= 0),
  ptr_paise INTEGER CHECK (ptr_paise IS NULL OR ptr_paise >= 0),
  ptc_paise INTEGER CHECK (ptc_paise IS NULL OR ptc_paise >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  is_available INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  prescription_type TEXT NOT NULL DEFAULT 'OTC' CHECK (prescription_type IN ('OTC', 'Schedule H', 'Schedule H1', 'Schedule X', 'General')),
  image_url TEXT NOT NULL DEFAULT '',
  sku_code TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES medicine_categories(id) ON DELETE SET NULL
);

-- 6. Medicine Batches (Admin-only confidential batch & expiry tracking)
CREATE TABLE IF NOT EXISTS medicine_batches (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  medicine_id TEXT NOT NULL,
  batch_number TEXT NOT NULL DEFAULT '',
  expiry_date TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  mrp_paise INTEGER NOT NULL DEFAULT 0 CHECK (mrp_paise >= 0),
  selling_price_paise INTEGER CHECK (selling_price_paise IS NULL OR selling_price_paise >= 0),
  ptr_paise INTEGER CHECK (ptr_paise IS NULL OR ptr_paise >= 0),
  ptc_paise INTEGER CHECK (ptc_paise IS NULL OR ptc_paise >= 0),
  import_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
  FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
);

-- 7. Pharmacists
CREATE TABLE IF NOT EXISTS pharmacists (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  photo_url TEXT NOT NULL DEFAULT '',
  registration_number TEXT NOT NULL DEFAULT '',
  registration_authority TEXT NOT NULL DEFAULT 'Uttar Pradesh Pharmacy Council',
  qualification TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
);

-- 8. Inventory Imports
CREATE TABLE IF NOT EXISTS inventory_imports (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  admin_user_id TEXT,
  filename TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  import_mode TEXT NOT NULL DEFAULT 'update' CHECK (import_mode IN ('update', 'full_sync')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'rolled_back', 'failed')),
  total_rows INTEGER NOT NULL DEFAULT 0,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  invalid_count INTEGER NOT NULL DEFAULT 0,
  deactivated_count INTEGER NOT NULL DEFAULT 0,
  column_mapping_json TEXT NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- 9. Inventory Import Rows (supports audit & rollback)
CREATE TABLE IF NOT EXISTS inventory_import_rows (
  id TEXT PRIMARY KEY,
  import_id TEXT NOT NULL,
  pharmacy_id TEXT NOT NULL,
  row_number INTEGER NOT NULL,
  medicine_id TEXT,
  action TEXT NOT NULL CHECK (action IN ('inserted', 'updated', 'skipped', 'invalid', 'deactivated')),
  raw_name TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  previous_snapshot_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (import_id) REFERENCES inventory_imports(id) ON DELETE CASCADE,
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
);

-- 10. Website Settings (editable branding, colours, hero, legal, compliance)
CREATE TABLE IF NOT EXISTS website_settings (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL UNIQUE,
  primary_color TEXT NOT NULL DEFAULT '#176B50',
  secondary_color TEXT NOT NULL DEFAULT '#E8F3EC',
  website_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  hero_heading TEXT NOT NULL DEFAULT 'Your Health. Our Priority.',
  hero_subheading TEXT NOT NULL DEFAULT 'Find your medicines, check availability and access trusted pharmacy information — all in one place.',
  hero_image_url TEXT NOT NULL DEFAULT '/images/hero-pharmacy.jpg',
  hero_cta_label TEXT NOT NULL DEFAULT 'Explore Medicines',
  trust_items_json TEXT NOT NULL DEFAULT '[]',
  footer_text TEXT NOT NULL DEFAULT '',
  privacy_policy TEXT NOT NULL DEFAULT '',
  terms_conditions TEXT NOT NULL DEFAULT '',
  compliance_checklist_json TEXT NOT NULL DEFAULT '[]',
  enable_turnstile INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
);

-- 11. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  pharmacy_id TEXT NOT NULL,
  admin_user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}',
  ip_address TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Indexes for fast multi-tenant queries & medicine search
CREATE INDEX IF NOT EXISTS idx_admin_users_pharmacy ON admin_users(pharmacy_id, email);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_token ON admin_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_pharmacy ON admin_sessions(pharmacy_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_categories_pharmacy ON medicine_categories(pharmacy_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_medicines_pharmacy_active ON medicines(pharmacy_id, is_active, is_available);
CREATE INDEX IF NOT EXISTS idx_medicines_pharmacy_category ON medicines(pharmacy_id, category_id);
CREATE INDEX IF NOT EXISTS idx_medicines_pharmacy_name ON medicines(pharmacy_id, name);
CREATE INDEX IF NOT EXISTS idx_medicines_search ON medicines(pharmacy_id, search_text);
CREATE INDEX IF NOT EXISTS idx_batches_pharmacy_medicine ON medicine_batches(pharmacy_id, medicine_id);
CREATE INDEX IF NOT EXISTS idx_batches_expiry ON medicine_batches(pharmacy_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_pharmacists_pharmacy ON pharmacists(pharmacy_id, is_primary);
CREATE INDEX IF NOT EXISTS idx_imports_pharmacy ON inventory_imports(pharmacy_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_import_rows_import ON inventory_import_rows(import_id, row_number);
CREATE INDEX IF NOT EXISTS idx_audit_logs_pharmacy ON audit_logs(pharmacy_id, created_at DESC);
