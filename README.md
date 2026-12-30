# AarogyaCare Pharmacy Platform

A modern, multi-tenant-ready medical store information website and admin inventory dashboard designed for Indian pharmacies (initially targeting Uttar Pradesh), built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, and **Cloudflare D1 (SQLite) / R2** architecture.

This portal is strictly informational — customers can search medicines, check availability, view prices, and inspect pharmacy licence and registered pharmacist details via browser or counter QR code. It includes **no shopping cart, no online ordering, and no medicine delivery**.

## Features

- **Public Storefront (`/`)**: Fast mobile-first hero, prominent medicine search (name, brand, generic, composition, manufacturer, strength), category filters, availability filters, pagination, medicine detail modal, honest trust indicators, licence & premises details, registered pharmacist profile, contact & Google Maps link, dynamic SEO metadata, `sitemap.xml`, `robots.txt`, and `Pharmacy` JSON-LD.
- **Protected Admin Panel (`/admin`)**:
  - One-time first-run owner setup form (locks permanently once claimed) with `scrypt` password hashing, SHA-256 hashed session tokens in HTTP-only cookies, login rate limiting, account lockout, CSRF protection, and audit logging.
  - **Dashboard Overview**: Total, available, low-stock, and out-of-stock KPIs, last inventory update, last Excel import, profile completion tracker, and recent activity log.
  - **Medicine Inventory**: Full CRUD with admin-only batch number & expiry tracking and integer paise monetary storage.
  - **Bulk Excel Import**: Supports `.xlsx`, `.xls`, and `.csv` with drag-and-drop, smart billing column auto-mapping (`ITEM NAME`, `COMPANY`, `QTY`, `MRP`, `RATE`, `BATCH`, `EXPIRY`), validation preview, **Update Existing Inventory** vs **Full Stock Synchronization**, downloadable error report CSV (with formula-injection neutralization), sample `.xlsx` template download, import history, and **one-click rollback**.
  - **Categories, Pharmacy Profile & Pharmacist Management**: Editable store details, multi-pharmacist support, and image uploads (Cloudflare R2 in production, confined local storage in Node.js dev).
  - **Website Customization**: Editable brand primary/secondary colours, hero heading/subheading/CTA/image, SEO title/description, footer text, Privacy Policy, and Terms.
  - **QR Code Generator**: Auto-generated PNG/SVG download and printable counter poster.
  - **Settings & UP FSDA Checklist**: Configurable public selling price, stock count, hospital pharmacy PTR/PTC disclosure toggles, and UP FSDA readiness checklist.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the public website and `http://localhost:3000/admin` for the admin panel.

On Node.js 22+, the app automatically initializes and seeds a local SQLite database at `./data/pharmacy.sqlite` using `node:sqlite` with clearly marked **sample data** (`is_demo = 1`). Replace all sample details in the Admin Panel before launching publicly.

## Environment Variables

See `.env.example`:

- `APP_URL` — Canonical public URL used for SEO sitemap/robots and QR codes.
- `ADMIN_PASSWORD` — Optional server-only override passcode (leave blank to use the first-run setup form).
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` — Optional Cloudflare Turnstile keys.
- `CLOUDFLARE_R2_PUBLIC_URL` — Optional public URL for your Cloudflare R2 bucket.
- `DEFAULT_PHARMACY_SLUG` — Default tenant slug (defaults to `default-pharmacy`).
- `SQLITE_DB_PATH` — Optional custom local SQLite file path for Node.js development.

## Cloudflare Workers, D1 & R2 Deployment

1. **Authenticate Wrangler**
   ```bash
   npx wrangler login
   ```
2. **Create Cloudflare D1 Database & R2 Bucket**
   ```bash
   npx wrangler d1 create pharmacy-inventory-db
   npx wrangler r2 bucket create pharmacy-assets
   ```
3. **Update `wrangler.toml`** with your real `database_id` from step 2.
4. **Apply D1 Migrations**
   ```bash
   npx wrangler d1 migrations apply pharmacy-inventory-db --remote
   ```
   Schema source files live in `db/schema.sql` and `db/migrations/0001_initial.sql`.
5. **Configure Secrets**
   ```bash
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put TURNSTILE_SECRET_KEY
   ```
6. **Build & Deploy via OpenNext for Cloudflare**
   ```bash
   npm install --save-dev @opennextjs/cloudflare wrangler
   npx @opennextjs/cloudflare build
   npx wrangler deploy
   ```
   In your Cloudflare worker entrypoint / middleware, assign `globalThis.__cloudflareEnv = env` so `lib/db/index.ts` and `lib/storage.ts` automatically use your bound `DB` (D1) and `R2` (bucket) instances.

## Regulatory Notice

Do not assume that displaying fields online automatically satisfies every government order. Always verify current **Uttar Pradesh FSDA** notifications, Drugs and Cosmetics Act/Rules requirements, and category-specific rules (such as retail vs hospital-based pharmacy PTR/PTC disclosures) before production deployment.
