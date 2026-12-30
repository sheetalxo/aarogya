import { escapeCsvCell } from '@/lib/types';

export type MappedField =
  | 'ignore'
  | 'name'
  | 'brand_name'
  | 'generic_name'
  | 'composition'
  | 'manufacturer'
  | 'strength'
  | 'pack_size'
  | 'category'
  | 'mrp'
  | 'selling_price'
  | 'ptr'
  | 'ptc'
  | 'stock_quantity'
  | 'batch_number'
  | 'expiry_date'
  | 'prescription_type'
  | 'sku_code';

export const MAPPABLE_FIELDS: Array<{ key: MappedField; label: string; required?: boolean }> = [
  { key: 'ignore', label: 'Ignore Column' },
  { key: 'name', label: 'Medicine Name', required: true },
  { key: 'brand_name', label: 'Brand Name' },
  { key: 'generic_name', label: 'Generic Name' },
  { key: 'composition', label: 'Salt / Composition' },
  { key: 'manufacturer', label: 'Manufacturer / Company' },
  { key: 'strength', label: 'Strength' },
  { key: 'pack_size', label: 'Pack Size' },
  { key: 'category', label: 'Category' },
  { key: 'mrp', label: 'MRP (₹)' },
  { key: 'selling_price', label: 'Selling Price / Rate (₹)' },
  { key: 'ptr', label: 'PTR (₹)' },
  { key: 'ptc', label: 'PTC (₹)' },
  { key: 'stock_quantity', label: 'Stock Quantity' },
  { key: 'batch_number', label: 'Batch Number (Admin)' },
  { key: 'expiry_date', label: 'Expiry Date (Admin)' },
  { key: 'prescription_type', label: 'Prescription Type' },
  { key: 'sku_code', label: 'SKU / Item Code' },
];

const COLUMN_ALIASES: Record<Exclude<MappedField, 'ignore'>, string[]> = {
  name: ['medicine name', 'item name', 'product name', 'item', 'medicine', 'product', 'drug name', 'name', 'particulars'],
  brand_name: ['brand', 'brand name'],
  generic_name: ['generic', 'generic name', 'molecule'],
  composition: ['composition', 'salt', 'salt composition', 'contents', 'formula', 'ingredients'],
  manufacturer: ['manufacturer', 'company', 'company name', 'mfr', 'mfg', 'mfg by', 'mkt by', 'marketer'],
  strength: ['strength', 'dose', 'dosage', 'power', 'potency'],
  pack_size: ['pack', 'pack size', 'packing', 'unit', 'uom', 'strip'],
  category: ['category', 'group', 'type', 'section', 'dept'],
  mrp: ['mrp', 'm.r.p', 'm.r.p.', 'max retail price', 'mrp rs'],
  selling_price: ['rate', 'selling price', 'sale rate', 'sale price', 'sp', 'net rate', 's.rate', 'price', 'discount price'],
  ptr: ['ptr', 'p.t.r', 'price to retailer'],
  ptc: ['ptc', 'p.t.c', 'price to consumer', 'cost price', 'pts'],
  stock_quantity: ['qty', 'quantity', 'stock', 'stock qty', 'cl qty', 'closing qty', 'bal qty', 'balance', 'available qty'],
  batch_number: ['batch', 'batch no', 'batch number', 'lot', 'lot no'],
  expiry_date: ['expiry', 'exp', 'exp date', 'expiry date', 'exp.'],
  prescription_type: ['rx', 'prescription', 'prescription type', 'schedule', 'sch'],
  sku_code: ['sku', 'code', 'item code', 'product code', 'barcode', 'hsn'],
};

export function autoDetectColumnMapping(headers: string[]): Record<string, MappedField> {
  const mapping: Record<string, MappedField> = {};
  const used = new Set<MappedField>();

  for (const h of headers) {
    const norm = h
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/[^a-z0-9. ]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    let matched: MappedField = 'ignore';
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES) as Array<[Exclude<MappedField, 'ignore'>, string[]]>) {
      if (used.has(field)) continue;
      if (aliases.includes(norm)) {
        matched = field;
        used.add(field);
        break;
      }
    }

    if (matched === 'ignore') {
      for (const [field, aliases] of Object.entries(COLUMN_ALIASES) as Array<[Exclude<MappedField, 'ignore'>, string[]]>) {
        if (used.has(field)) continue;
        if (aliases.some((alias) => alias.length >= 4 && norm.includes(alias))) {
          matched = field;
          used.add(field);
          break;
        }
      }
    }
    mapping[h] = matched;
  }

  return mapping;
}

export function parseRupeesToPaise(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim().replace(/[₹,\s]/g, '').replace(/^rs\.?/i, '');
  if (!str) return null;
  const num = Number(str);
  if (!Number.isFinite(num) || num < 0) return Number.NaN;
  return Math.round(num * 100);
}

export function parseQuantity(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim().replace(/[,\s]/g, '');
  if (!str) return null;
  const num = Number(str);
  if (!Number.isFinite(num) || num < 0) return Number.NaN;
  return Math.floor(num);
}

export function parseExpiryDate(raw: unknown): { value: string; valid: boolean } {
  if (raw === null || raw === undefined) return { value: '', valid: true };
  const str = String(raw).trim();
  if (!str) return { value: '', valid: true };

  // YYYY-MM or YYYY-MM-DD
  if (/^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(str)) {
    return { value: str.slice(0, 7), valid: true };
  }

  // MM/YYYY or MM-YYYY or MM/YY
  const mmyy = str.match(/^(0?[1-9]|1[0-2])[\/\-](\d{2}|\d{4})$/);
  if (mmyy) {
    const month = mmyy[1].padStart(2, '0');
    const year = mmyy[2].length === 2 ? `20${mmyy[2]}` : mmyy[2];
    return { value: `${year}-${month}`, valid: true };
  }

  // DD/MM/YYYY
  const ddmmyyyy = str.match(/^(0?[1-9]|[12]\d|3[01])[\/\-](0?[1-9]|1[0-2])[\/\-](\d{4})$/);
  if (ddmmyyyy) {
    return { value: `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}`, valid: true };
  }

  // Excel serial date (e.g. 46204)
  if (/^\d{5}$/.test(str)) {
    const serial = Number(str);
    const epoch = new Date(Date.UTC(1899, 11, 30));
    epoch.setUTCDate(epoch.getUTCDate() + serial);
    if (!Number.isNaN(epoch.getTime())) {
      const y = epoch.getUTCFullYear();
      const m = String(epoch.getUTCMonth() + 1).padStart(2, '0');
      if (y >= 2000 && y <= 2100) {
        return { value: `${y}-${m}`, valid: true };
      }
    }
  }

  return { value: str, valid: false };
}

export function normalizePrescriptionType(raw: unknown): 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X' | 'General' {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.includes('h1')) return 'Schedule H1';
  if (s.includes('schedule x') || s === 'x') return 'Schedule X';
  if (s.includes('schedule h') || s === 'h' || s === 'rx') return 'Schedule H';
  if (s.includes('general')) return 'General';
  return 'OTC';
}

export function safeCellText(raw: unknown, maxLen = 200): string {
  const str = String(raw ?? '').trim();
  // Strip spreadsheet formula prefix if someone passes raw formula text
  const cleaned = str.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').slice(0, maxLen);
  return cleaned;
}

export interface NormalizedImportRow {
  rowNumber: number;
  name: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  manufacturer: string;
  strength: string;
  pack_size: string;
  category: string;
  mrp_paise: number;
  selling_price_paise: number | null;
  ptr_paise: number | null;
  ptc_paise: number | null;
  stock_quantity: number;
  batch_number: string;
  expiry_date: string;
  prescription_type: 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X' | 'General';
  sku_code: string;
  isValid: boolean;
  isDuplicate: boolean;
  errors: string[];
}

export function buildNormalizedRows(
  rawRows: Array<Record<string, unknown>>,
  mapping: Record<string, MappedField>
): NormalizedImportRow[] {
  const inverted: Partial<Record<MappedField, string>> = {};
  for (const [col, field] of Object.entries(mapping)) {
    if (field !== 'ignore' && !inverted[field]) {
      inverted[field] = col;
    }
  }

  const seenKeys = new Set<string>();

  return rawRows.map((raw, idx) => {
    const get = (field: MappedField) => {
      const col = inverted[field];
      return col ? raw[col] : undefined;
    };

    const errors: string[] = [];
    const name = safeCellText(get('name'), 160);
    if (!name) errors.push('Missing medicine name');

    const mrpParsed = parseRupeesToPaise(get('mrp'));
    if (Number.isNaN(mrpParsed)) errors.push('Invalid MRP value');
    const mrpPaise = mrpParsed && !Number.isNaN(mrpParsed) ? mrpParsed : 0;

    const sellParsed = parseRupeesToPaise(get('selling_price'));
    if (Number.isNaN(sellParsed)) errors.push('Invalid selling price');
    const sellingPricePaise = sellParsed !== null && !Number.isNaN(sellParsed) ? sellParsed : null;

    const ptrParsed = parseRupeesToPaise(get('ptr'));
    if (Number.isNaN(ptrParsed)) errors.push('Invalid PTR value');
    const ptrPaise = ptrParsed !== null && !Number.isNaN(ptrParsed) ? ptrParsed : null;

    const ptcParsed = parseRupeesToPaise(get('ptc'));
    if (Number.isNaN(ptcParsed)) errors.push('Invalid PTC value');
    const ptcPaise = ptcParsed !== null && !Number.isNaN(ptcParsed) ? ptcParsed : null;

    const qtyParsed = parseQuantity(get('stock_quantity'));
    if (Number.isNaN(qtyParsed)) errors.push('Invalid stock quantity');
    const stockQuantity = qtyParsed !== null && !Number.isNaN(qtyParsed) ? qtyParsed : 0;

    const exp = parseExpiryDate(get('expiry_date'));
    if (!exp.valid) errors.push(`Invalid expiry date (${safeCellText(exp.value, 30)})`);

    const strength = safeCellText(get('strength'), 60);
    const manufacturer = safeCellText(get('manufacturer'), 120);
    const skuCode = safeCellText(get('sku_code'), 60);
    const batchNumber = safeCellText(get('batch_number'), 60);
    const matchKey = (skuCode || `${name}|${strength}|${manufacturer}`).toLowerCase().trim();
    let isDuplicate = false;
    if (name && matchKey) {
      if (seenKeys.has(matchKey)) {
        isDuplicate = true;
      } else {
        seenKeys.add(matchKey);
      }
    }

    return {
      rowNumber: idx + 2,
      name,
      brand_name: safeCellText(get('brand_name'), 120),
      generic_name: safeCellText(get('generic_name'), 160),
      composition: safeCellText(get('composition'), 240),
      manufacturer,
      strength,
      pack_size: safeCellText(get('pack_size'), 80),
      category: safeCellText(get('category'), 80),
      mrp_paise: mrpPaise,
      selling_price_paise: sellingPricePaise,
      ptr_paise: ptrPaise,
      ptc_paise: ptcPaise,
      stock_quantity: stockQuantity,
      batch_number: batchNumber,
      expiry_date: exp.valid ? exp.value : '',
      prescription_type: normalizePrescriptionType(get('prescription_type')),
      sku_code: skuCode,
      isValid: errors.length === 0,
      isDuplicate,
      errors,
    };
  });
}

export function buildErrorReportCsv(
  rows: Array<{ row_number: number; raw_name: string; action: string; error_message: string }>
): string {
  const header = ['Row Number', 'Medicine Name', 'Status', 'Details'].map(escapeCsvCell).join(',');
  const lines = rows.map((r) => [r.row_number, r.raw_name, r.action, r.error_message].map(escapeCsvCell).join(','));
  return [header, ...lines].join('\r\n');
}
