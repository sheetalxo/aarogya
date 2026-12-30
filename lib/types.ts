export type PharmacyType = 'retail' | 'hospital' | 'clinic';
export type AdminRole = 'owner' | 'admin' | 'pharmacist';
export type PrescriptionType = 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X' | 'General';
export type ImportMode = 'update' | 'full_sync';
export type ImportStatus = 'completed' | 'rolled_back' | 'failed';
export type ImportRowAction = 'inserted' | 'updated' | 'skipped' | 'invalid' | 'deactivated';

export interface Pharmacy {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  logo_url: string;
  pharmacy_type: PharmacyType;
  drug_licence_number: string;
  licence_type: string;
  licence_holder_name: string;
  licence_holder_photo_url: string;
  gst_number: string;
  address_line1: string;
  address_line2: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  opening_hours: string;
  google_maps_url: string;
  public_url: string;
  show_selling_price: number;
  show_stock_count: number;
  show_ptr_ptc: number;
  low_stock_threshold: number;
  is_demo: number;
  last_inventory_update: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pharmacist {
  id: string;
  pharmacy_id: string;
  full_name: string;
  photo_url: string;
  registration_number: string;
  registration_authority: string;
  qualification: string;
  contact_phone: string;
  contact_email: string;
  is_primary: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface MedicineCategory {
  id: string;
  pharmacy_id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  is_active: number;
  medicine_count?: number;
  created_at: string;
  updated_at: string;
}

export interface PublicMedicine {
  id: string;
  pharmacy_id: string;
  category_id: string | null;
  category_name: string | null;
  name: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  manufacturer: string;
  strength: string;
  pack_size: string;
  mrp_paise: number;
  selling_price_paise: number | null;
  ptr_paise?: number | null;
  ptc_paise?: number | null;
  stock_quantity?: number;
  is_available: number;
  prescription_type: PrescriptionType;
  image_url: string;
  updated_at: string;
}

export interface AdminMedicine {
  id: string;
  pharmacy_id: string;
  category_id: string | null;
  category_name?: string | null;
  name: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  manufacturer: string;
  strength: string;
  pack_size: string;
  mrp_paise: number;
  selling_price_paise: number | null;
  ptr_paise: number | null;
  ptc_paise: number | null;
  stock_quantity: number;
  is_available: number;
  is_active: number;
  prescription_type: PrescriptionType;
  image_url: string;
  sku_code: string;
  batch_count?: number;
  nearest_expiry?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MedicineBatch {
  id: string;
  pharmacy_id: string;
  medicine_id: string;
  batch_number: string;
  expiry_date: string;
  quantity: number;
  mrp_paise: number;
  selling_price_paise: number | null;
  ptr_paise: number | null;
  ptc_paise: number | null;
  import_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrustItem {
  id: string;
  label: string;
  description: string;
  requirement: 'licence' | 'address' | 'pharmacist' | 'inventory' | 'custom';
}

export interface ComplianceItem {
  id: string;
  title: string;
  description: string;
  category: 'Core' | 'UP FSDA' | 'Hospital' | 'Inventory';
  applies_to: 'all' | 'hospital';
  status: 'pending' | 'configured' | 'verified';
  notes: string;
}

export interface WebsiteSettings {
  id: string;
  pharmacy_id: string;
  primary_color: string;
  secondary_color: string;
  website_title: string;
  meta_description: string;
  hero_heading: string;
  hero_subheading: string;
  hero_image_url: string;
  hero_cta_label: string;
  trust_items_json: string;
  footer_text: string;
  privacy_policy: string;
  terms_conditions: string;
  compliance_checklist_json: string;
  enable_turnstile: number;
  updated_at: string;
}

export interface AdminUserSafe {
  id: string;
  pharmacy_id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

export interface InventoryImport {
  id: string;
  pharmacy_id: string;
  admin_user_id: string | null;
  admin_name?: string | null;
  filename: string;
  file_size_bytes: number;
  import_mode: ImportMode;
  status: ImportStatus;
  total_rows: number;
  inserted_count: number;
  updated_count: number;
  skipped_count: number;
  invalid_count: number;
  deactivated_count: number;
  column_mapping_json: string;
  notes: string;
  created_at: string;
}

export interface InventoryImportRow {
  id: string;
  import_id: string;
  row_number: number;
  medicine_id: string | null;
  action: ImportRowAction;
  raw_name: string;
  error_message: string;
  created_at: string;
}

export interface PublicPharmacyPayload {
  pharmacy: Pharmacy;
  settings: WebsiteSettings;
  trustItems: TrustItem[];
  pharmacists: Pharmacist[];
  categories: MedicineCategory[];
  stats: {
    totalActive: number;
    availableCount: number;
    categoryCount: number;
    lastUpdated: string | null;
  };
  verifiedFlags: {
    hasValidLicence: boolean;
    hasValidAddress: boolean;
    hasValidPharmacist: boolean;
    hasRecentInventory: boolean;
  };
}

export function formatINRFromPaise(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || Number.isNaN(paise)) return '—';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeHttpUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isSampleValue(val: string | null | undefined): boolean {
  if (!val || !val.trim()) return true;
  const lower = val.toLowerCase();
  return lower.includes('sample') || lower.includes('demo') || lower.includes('pending');
}

export function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'item';
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'Not yet updated';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}
