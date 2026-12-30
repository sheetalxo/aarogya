import { getDb, getDefaultPharmacyId } from '@/lib/db';
import {
  DEFAULT_COMPLIANCE_CHECKLIST,
  DEFAULT_TRUST_ITEMS,
} from '@/lib/db/seed';
import {
  type ComplianceItem,
  type MedicineCategory,
  type Pharmacist,
  type Pharmacy,
  type PublicPharmacyPayload,
  type TrustItem,
  type WebsiteSettings,
} from '@/lib/types';

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getPublicPharmacyData(slugOverride?: string): Promise<PublicPharmacyPayload> {
  const db = await getDb();
  let pharmacy: Pharmacy | null = null;

  if (slugOverride) {
    pharmacy = await db
      .prepare('SELECT * FROM pharmacies WHERE slug = ? LIMIT 1')
      .bind(slugOverride)
      .first<Pharmacy>();
  }

  if (!pharmacy) {
    const id = await getDefaultPharmacyId(db);
    pharmacy = await db
      .prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1')
      .bind(id)
      .first<Pharmacy>();
  }

  if (!pharmacy) {
    throw new Error('Pharmacy profile not initialized.');
  }

  const settings = await db
    .prepare('SELECT * FROM website_settings WHERE pharmacy_id = ? LIMIT 1')
    .bind(pharmacy.id)
    .first<WebsiteSettings>();

  const pharmacistsRes = await db
    .prepare(
      'SELECT * FROM pharmacists WHERE pharmacy_id = ? AND is_active = 1 ORDER BY is_primary DESC, created_at ASC'
    )
    .bind(pharmacy.id)
    .all<Pharmacist>();

  const categoriesRes = await db
    .prepare(
      `SELECT c.*,
              COUNT(CASE WHEN m.is_active = 1 THEN 1 END) AS medicine_count
       FROM medicine_categories c
       LEFT JOIN medicines m ON m.category_id = c.id AND m.pharmacy_id = c.pharmacy_id
       WHERE c.pharmacy_id = ? AND c.is_active = 1
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .bind(pharmacy.id)
    .all<MedicineCategory>();

  const statsRow = await db
    .prepare(
      `SELECT COUNT(*) AS total_active,
              SUM(CASE WHEN is_available = 1 AND stock_quantity > 0 THEN 1 ELSE 0 END) AS available_count
       FROM medicines
       WHERE pharmacy_id = ? AND is_active = 1`
    )
    .bind(pharmacy.id)
    .first<{ total_active: number; available_count: number | null }>();

  const resolvedSettings: WebsiteSettings = settings ?? {
    id: '',
    pharmacy_id: pharmacy.id,
    primary_color: '#176B50',
    secondary_color: '#E8F3EC',
    website_title: `${pharmacy.name} — Medicine Availability`,
    meta_description: 'Search medicines and check current pharmacy availability.',
    hero_heading: 'Your Health. Our Priority.',
    hero_subheading:
      'Find your medicines, check availability and access trusted pharmacy information — all in one place.',
    hero_image_url: '/images/hero-pharmacy.jpg',
    hero_cta_label: 'Explore Medicines',
    trust_items_json: JSON.stringify(DEFAULT_TRUST_ITEMS),
    footer_text: 'Informational pharmacy portal. No online medicine sales.',
    privacy_policy: '',
    terms_conditions: '',
    compliance_checklist_json: JSON.stringify(DEFAULT_COMPLIANCE_CHECKLIST),
    enable_turnstile: 0,
    updated_at: pharmacy.updated_at,
  };

  const trustItems = safeParseJson<TrustItem[]>(resolvedSettings.trust_items_json, DEFAULT_TRUST_ITEMS);
  const pharmacists = pharmacistsRes.results;
  const primaryPharmacist = pharmacists[0];

  const hasValidLicence =
    Boolean(pharmacy.drug_licence_number.trim()) &&
    Boolean(pharmacy.licence_holder_name.trim());
  const hasValidAddress =
    Boolean(pharmacy.address_line1.trim()) &&
    pharmacy.pincode.trim().length === 6;
  const hasValidPharmacist = Boolean(
    primaryPharmacist &&
      primaryPharmacist.full_name.trim() &&
      primaryPharmacist.registration_number.trim()
  );
  const hasRecentInventory = Boolean(
    pharmacy.last_inventory_update &&
      Date.now() - new Date(pharmacy.last_inventory_update).getTime() <= 7 * 24 * 60 * 60 * 1000
  );

  return {
    pharmacy,
    settings: resolvedSettings,
    trustItems,
    pharmacists,
    categories: categoriesRes.results,
    stats: {
      totalActive: statsRow?.total_active ?? 0,
      availableCount: statsRow?.available_count ?? 0,
      categoryCount: categoriesRes.results.length,
      lastUpdated: pharmacy.last_inventory_update,
    },
    verifiedFlags: {
      hasValidLicence,
      hasValidAddress,
      hasValidPharmacist,
      hasRecentInventory,
    },
  };
}

export function parseComplianceChecklist(raw: string | null | undefined): ComplianceItem[] {
  return safeParseJson<ComplianceItem[]>(raw, DEFAULT_COMPLIANCE_CHECKLIST);
}
