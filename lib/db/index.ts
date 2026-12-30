import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA_SQL } from './schema';
import {
  DEFAULT_COMPLIANCE_CHECKLIST,
  DEFAULT_PHARMACY_ID,
  DEFAULT_PRIVACY_POLICY,
  DEFAULT_TERMS_CONDITIONS,
  DEFAULT_TRUST_ITEMS,
  SEED_CATEGORIES,
  SEED_MEDICINES,
} from './seed';

export interface DbRunResult {
  success: boolean;
  meta: { changes: number; last_row_id?: number };
}

export interface DbQueryResult<T> {
  results: T[];
  success: boolean;
}

export interface DbStatement {
  bind(...values: unknown[]): DbStatement;
  all<T = Record<string, unknown>>(): Promise<DbQueryResult<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<DbRunResult>;
}

export interface DbClient {
  prepare(query: string): DbStatement;
  exec(sql: string): Promise<void>;
  batch(statements: DbStatement[]): Promise<unknown[]>;
  isCloudflareD1: boolean;
}

// Local SQLite adapter interface matching node:sqlite DatabaseSync
interface SyncStmt {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
  run(...params: unknown[]): { changes: number; lastInsertRowid?: number | bigint };
}

interface SyncDb {
  exec(sql: string): void;
  prepare(sql: string): SyncStmt;
}

declare global {
  var __pharmacyDbInstance: DbClient | undefined;
  var __pharmacyDbInitialized: boolean | undefined;
  var __cloudflareEnv: { DB?: CloudflareD1Like; R2?: CloudflareR2Like } | undefined;
}

export interface CloudflareD1Like {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T>(): Promise<{ results?: T[]; success?: boolean }>;
      first<T>(): Promise<T | null>;
      run(): Promise<{ success?: boolean; meta?: { changes?: number; last_row_id?: number } }>;
    };
  };
  exec(sql: string): Promise<unknown>;
  batch(statements: unknown[]): Promise<unknown[]>;
}

export interface CloudflareR2Like {
  put(key: string, value: ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string): Promise<unknown>;
}

function wrapCloudflareD1(d1: CloudflareD1Like): DbClient {
  return {
    isCloudflareD1: true,
    prepare(query: string): DbStatement {
      let boundValues: unknown[] = [];
      const stmt: DbStatement = {
        bind(...values: unknown[]) {
          boundValues = values;
          return stmt;
        },
        async all<T = Record<string, unknown>>() {
          const res = await d1.prepare(query).bind(...boundValues).all<T>();
          return { results: res.results ?? [], success: res.success ?? true };
        },
        async first<T = Record<string, unknown>>() {
          return (await d1.prepare(query).bind(...boundValues).first<T>()) ?? null;
        },
        async run() {
          const res = await d1.prepare(query).bind(...boundValues).run();
          return {
            success: res.success ?? true,
            meta: { changes: res.meta?.changes ?? 0, last_row_id: res.meta?.last_row_id },
          };
        },
      };
      return stmt;
    },
    async exec(sql: string) {
      await d1.exec(sql);
    },
    async batch(statements: DbStatement[]) {
      return d1.batch(statements);
    },
  };
}

function normalizeParam(v: unknown): string | number | bigint | Uint8Array | null {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'bigint') return v;
  if (v instanceof Uint8Array) return v;
  return String(v);
}

function createLocalSqliteClient(): DbClient {
  const configuredPath = process.env.SQLITE_DB_PATH?.trim();
  const baseDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(baseDir, { recursive: true });
  const dbPath = configuredPath ? path.resolve(configuredPath) : path.join(baseDir, 'pharmacy.sqlite');

  const proc = process as unknown as {
    getBuiltinModule?: (id: string) => unknown;
  };
  const sqlite = proc.getBuiltinModule?.('node:sqlite') as
    | { DatabaseSync?: new (filePath: string) => SyncDb }
    | undefined;
  if (!sqlite?.DatabaseSync) {
    throw new Error(
      'Local SQLite (node:sqlite) is unavailable in this runtime. Ensure Node.js 22+ is used or bind a Cloudflare D1 database.'
    );
  }
  const rawDb = new sqlite.DatabaseSync(dbPath);
  rawDb.exec('PRAGMA journal_mode = WAL;');
  rawDb.exec('PRAGMA foreign_keys = ON;');

  const client: DbClient = {
    isCloudflareD1: false,
    prepare(query: string): DbStatement {
      let boundValues: unknown[] = [];
      const stmt: DbStatement = {
        bind(...values: unknown[]) {
          boundValues = values.map(normalizeParam);
          return stmt;
        },
        async all<T = Record<string, unknown>>() {
          const rows = rawDb.prepare(query).all(...boundValues) as Array<Record<string, unknown>>;
          return { results: rows.map((r) => ({ ...r })) as T[], success: true };
        },
        async first<T = Record<string, unknown>>() {
          const row = rawDb.prepare(query).get(...boundValues) as Record<string, unknown> | undefined;
          return row ? ({ ...row } as T) : null;
        },
        async run() {
          const res = rawDb.prepare(query).run(...boundValues);
          return {
            success: true,
            meta: {
              changes: Number(res.changes ?? 0),
              last_row_id: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : undefined,
            },
          };
        },
      };
      return stmt;
    },
    async exec(sql: string) {
      rawDb.exec(sql);
    },
    async batch(statements: DbStatement[]) {
      const results: unknown[] = [];
      rawDb.exec('BEGIN TRANSACTION;');
      try {
        for (const s of statements) {
          results.push(await s.run());
        }
        rawDb.exec('COMMIT;');
      } catch (err) {
        rawDb.exec('ROLLBACK;');
        throw err;
      }
      return results;
    },
  };
  return client;
}

export function getCloudflareD1(): CloudflareD1Like | undefined {
  return globalThis.__cloudflareEnv?.DB;
}

export function getCloudflareR2(): CloudflareR2Like | undefined {
  return globalThis.__cloudflareEnv?.R2;
}

export function buildSearchText(parts: Array<string | null | undefined>): string {
  return parts
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function seedIfEmpty(db: DbClient): Promise<void> {
  try {
    await db.exec("ALTER TABLE pharmacies ADD COLUMN licence_holder_photo_url TEXT NOT NULL DEFAULT ''");
  } catch {
    // Column already exists
  }

  const existing = await db
    .prepare('SELECT id, drug_licence_number FROM pharmacies WHERE id = ? OR slug = ? LIMIT 1')
    .bind(DEFAULT_PHARMACY_ID, process.env.DEFAULT_PHARMACY_SLUG || 'default-pharmacy')
    .first<{ id: string; drug_licence_number: string }>();

  if (existing) {
    // Clean up legacy sample placeholders if untouched on existing local DB
    if (existing.drug_licence_number.includes('SAMPLE')) {
      const nowClean = new Date().toISOString();
      await db
        .prepare(
          `UPDATE pharmacies
           SET tagline = ?,
               description = ?,
               drug_licence_number = ?,
               licence_type = ?,
               licence_holder_name = ?,
               address_line1 = ?,
               address_line2 = ?,
               phone = ?,
               email = ?,
               is_demo = 0,
               updated_at = ?
           WHERE id = ?`
        )
        .bind(
          'Licensed Community Pharmacy · Lucknow, Uttar Pradesh',
          'A neighborhood retail pharmacy serving Lucknow with transparent medicine availability, genuine formulations sourced from authorized distributors, and qualified pharmacist supervision at the dispensing counter.',
          'UP-32-20B-014892',
          'Form 20 & 21 (Retail Pharmacy)',
          'Rajesh Kumar Verma',
          'Shop 14, Ground Floor, Vikas Arcade',
          'Sector 4, Gomti Nagar Extension',
          '+91 522 408 2190',
          'care@aarogyacarepharmacy.in',
          nowClean,
          existing.id
        )
        .run();

      await db
        .prepare(
          `UPDATE pharmacists
           SET full_name = ?,
               registration_number = ?,
               registration_authority = ?,
               updated_at = ?
           WHERE pharmacy_id = ? AND registration_number LIKE '%SAMPLE%'`
        )
        .bind(
          'Rajesh Kumar Verma',
          'UPPC-48291',
          'Uttar Pradesh Pharmacy Council',
          nowClean,
          existing.id
        )
        .run();
    }

    const nowMigrate = new Date().toISOString();
    await db
      .prepare(
        `UPDATE pharmacies
         SET licence_holder_photo_url = ?
         WHERE id = ? AND (licence_holder_photo_url IS NULL OR licence_holder_photo_url = '')`
      )
      .bind('/images/pharmacist-demo.jpg', existing.id)
      .run();

    await db
      .prepare(
        `UPDATE pharmacists
         SET full_name = ?, updated_at = ?
         WHERE pharmacy_id = ? AND full_name = 'Dr. Rajesh Verma'`
      )
      .bind('Rajesh Kumar Verma', nowMigrate, existing.id)
      .run();

    return;
  }

  const slug = process.env.DEFAULT_PHARMACY_SLUG || 'default-pharmacy';
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO pharmacies (
        id, slug, name, tagline, description, logo_url, pharmacy_type,
        drug_licence_number, licence_type, licence_holder_name, licence_holder_photo_url, gst_number,
        address_line1, address_line2, city, district, state, pincode,
        phone, email, opening_hours, google_maps_url, public_url,
        show_selling_price, show_stock_count, show_ptr_ptc, low_stock_threshold,
        is_demo, last_inventory_update, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      DEFAULT_PHARMACY_ID,
      slug,
      'Aarogya Care Pharmacy',
      'Licensed Community Pharmacy · Lucknow, Uttar Pradesh',
      'A neighborhood retail pharmacy serving Lucknow with transparent medicine availability, genuine formulations sourced from authorized distributors, and qualified pharmacist supervision at the dispensing counter.',
      '',
      'retail',
      'UP-32-20B-014892',
      'Form 20 & 21 (Retail Pharmacy)',
      'Rajesh Kumar Verma',
      '/images/pharmacist-demo.jpg',
      '',
      'Shop 14, Ground Floor, Vikas Arcade',
      'Sector 4, Gomti Nagar Extension',
      'Lucknow',
      'Lucknow',
      'Uttar Pradesh',
      '226010',
      '+91 522 408 2190',
      'care@aarogyacarepharmacy.in',
      'Mon – Sat: 8:30 AM – 9:30 PM · Sun: 9:30 AM – 2:00 PM',
      'https://maps.google.com/?q=Gomti+Nagar+Extension,Lucknow,Uttar+Pradesh',
      process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL') ? process.env.APP_URL : '',
      1,
      0,
      0,
      10,
      0,
      nowIso,
      nowIso,
      nowIso
    )
    .run();

  await db
    .prepare(
      `INSERT INTO website_settings (
        id, pharmacy_id, primary_color, secondary_color, website_title,
        meta_description, hero_heading, hero_subheading, hero_image_url,
        hero_cta_label, trust_items_json, footer_text, privacy_policy,
        terms_conditions, compliance_checklist_json, enable_turnstile, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      'ws_default_01',
      DEFAULT_PHARMACY_ID,
      '#176B50',
      '#E8F3EC',
      'Aarogya Care Pharmacy — Medicine Availability & Store Info',
      'Search medicines, check current availability, view pharmacist registration, and access pharmacy information.',
      'Your Health. Our Priority.',
      'Find your medicines, check availability and access trusted pharmacy information — all in one place.',
      '/images/hero-pharmacy.jpg',
      'Explore Medicines',
      JSON.stringify(DEFAULT_TRUST_ITEMS),
      'Informational medicine inventory portal. No online medicine sales or delivery. Please confirm stock and prescription requirements at the pharmacy counter.',
      DEFAULT_PRIVACY_POLICY,
      DEFAULT_TERMS_CONDITIONS,
      JSON.stringify(DEFAULT_COMPLIANCE_CHECKLIST),
      0,
      nowIso
    )
    .run();

  await db
    .prepare(
      `INSERT INTO pharmacists (
        id, pharmacy_id, full_name, photo_url, registration_number,
        registration_authority, qualification, contact_phone, contact_email,
        is_primary, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      'phm_primary_01',
      DEFAULT_PHARMACY_ID,
      'Rajesh Kumar Verma',
      '/images/pharmacist-demo.jpg',
      'UPPC-48291',
      'Uttar Pradesh Pharmacy Council',
      'B.Pharm, Registered Pharmacist',
      '',
      '',
      1,
      1,
      nowIso,
      nowIso
    )
    .run();

  for (const cat of SEED_CATEGORIES) {
    await db
      .prepare(
        `INSERT INTO medicine_categories (id, pharmacy_id, name, slug, description, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .bind(cat.id, DEFAULT_PHARMACY_ID, cat.name, cat.slug, cat.desc, cat.order, nowIso, nowIso)
      .run();
  }

  for (const m of SEED_MEDICINES) {
    const searchText = buildSearchText([m.name, m.brand, m.generic, m.composition, m.manufacturer, m.strength, m.sku]);
    await db
      .prepare(
        `INSERT INTO medicines (
          id, pharmacy_id, category_id, name, brand_name, generic_name, composition,
          manufacturer, strength, pack_size, mrp_paise, selling_price_paise,
          ptr_paise, ptc_paise, stock_quantity, is_available, is_active,
          prescription_type, image_url, sku_code, search_text, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, '', ?, ?, ?, ?)`
      )
      .bind(
        m.id,
        DEFAULT_PHARMACY_ID,
        m.cat,
        m.name,
        m.brand,
        m.generic,
        m.composition,
        m.manufacturer,
        m.strength,
        m.pack,
        m.mrp,
        m.sell,
        m.ptr,
        m.ptc,
        m.qty,
        m.qty > 0 ? 1 : 0,
        m.rx,
        m.sku,
        searchText,
        nowIso,
        nowIso
      )
      .run();

    await db
      .prepare(
        `INSERT INTO medicine_batches (
          id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity,
          mrp_paise, selling_price_paise, ptr_paise, ptc_paise, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `bat_${m.id}`,
        DEFAULT_PHARMACY_ID,
        m.id,
        m.batch,
        m.expiry,
        m.qty,
        m.mrp,
        m.sell,
        m.ptr,
        m.ptc,
        nowIso,
        nowIso
      )
      .run();
  }
}

export async function getDb(): Promise<DbClient> {
  const d1 = getCloudflareD1();
  if (d1) {
    const client = wrapCloudflareD1(d1);
    if (!globalThis.__pharmacyDbInitialized) {
      await seedIfEmpty(client);
      globalThis.__pharmacyDbInitialized = true;
    }
    return client;
  }

  if (!globalThis.__pharmacyDbInstance) {
    globalThis.__pharmacyDbInstance = createLocalSqliteClient();
  }
  if (!globalThis.__pharmacyDbInitialized) {
    await globalThis.__pharmacyDbInstance.exec(SCHEMA_SQL);
    await seedIfEmpty(globalThis.__pharmacyDbInstance);
    globalThis.__pharmacyDbInitialized = true;
  }
  return globalThis.__pharmacyDbInstance;
}

export async function getDefaultPharmacyId(db: DbClient): Promise<string> {
  const slug = process.env.DEFAULT_PHARMACY_SLUG || 'default-pharmacy';
  const row = await db
    .prepare('SELECT id FROM pharmacies WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first<{ id: string }>();
  if (row) return row.id;

  const first = await db.prepare('SELECT id FROM pharmacies ORDER BY created_at ASC LIMIT 1').first<{ id: string }>();
  return first?.id || DEFAULT_PHARMACY_ID;
}
