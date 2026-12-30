import type { ComplianceItem, TrustItem } from '@/lib/types';

export const DEFAULT_PHARMACY_ID = 'pharm_default_up_01';

export const DEFAULT_TRUST_ITEMS: TrustItem[] = [
  {
    id: 'trust_licence',
    label: 'Licensed Premises',
    description: 'Drug licence details configured in store profile.',
    requirement: 'licence',
  },
  {
    id: 'trust_address',
    label: 'Verified Address',
    description: 'Licensed premises address published for public reference.',
    requirement: 'address',
  },
  {
    id: 'trust_pharmacist',
    label: 'Registered Pharmacist',
    description: 'Pharmacist name, photograph, and registration number on file.',
    requirement: 'pharmacist',
  },
  {
    id: 'trust_inventory',
    label: 'Updated Inventory',
    description: 'Regular stock sync from pharmacy billing exports.',
    requirement: 'inventory',
  },
];

export const DEFAULT_COMPLIANCE_CHECKLIST: ComplianceItem[] = [
  {
    id: 'comp_public_site',
    title: 'Public Pharmacy Website Active',
    description: 'Website accessible to customers via browser and counter QR code.',
    category: 'UP FSDA',
    applies_to: 'all',
    status: 'configured',
    notes: 'Verify against current UP FSDA official notifications before production launch.',
  },
  {
    id: 'comp_drug_licence',
    title: 'Drug Licence Number & Type Displayed',
    description: 'Publish valid Form 20/21 or applicable licence number and licence holder name.',
    category: 'Core',
    applies_to: 'all',
    status: 'pending',
    notes: 'Replace sample licence number in Pharmacy Profile.',
  },
  {
    id: 'comp_premises_address',
    title: 'Complete Licensed Premises Address',
    description: 'Full street address, district, state, and pincode matching licence document.',
    category: 'Core',
    applies_to: 'all',
    status: 'pending',
    notes: 'Confirm address matches physical licence.',
  },
  {
    id: 'comp_pharmacist_details',
    title: 'Registered Pharmacist Details & Photograph',
    description: 'Full name, registration number, state pharmacy council, and clear portrait photo.',
    category: 'UP FSDA',
    applies_to: 'all',
    status: 'pending',
    notes: 'Replace sample pharmacist record in Pharmacist Details.',
  },
  {
    id: 'comp_weekly_inventory',
    title: 'Weekly Inventory Update',
    description: 'Synchronize medicine availability from billing software at least weekly.',
    category: 'Inventory',
    applies_to: 'all',
    status: 'pending',
    notes: 'Use Bulk Excel Import to update stock regularly.',
  },
  {
    id: 'comp_qr_display',
    title: 'Public QR Code at Pharmacy Counter',
    description: 'Print and display the counter QR poster linking directly to this store page.',
    category: 'UP FSDA',
    applies_to: 'all',
    status: 'pending',
    notes: 'Generate printable poster from the QR Code page.',
  },
  {
    id: 'comp_hospital_ptr_ptc',
    title: 'Hospital Pharmacy PTR & PTC Disclosures',
    description: 'Display manufacturer, brand, generic name, PTR, and PTC where applicable to hospital-based pharmacies.',
    category: 'Hospital',
    applies_to: 'hospital',
    status: 'pending',
    notes: 'Enable PTR/PTC toggle in Settings if applicable to your pharmacy category.',
  },
];

export const DEFAULT_PRIVACY_POLICY = `This website is an informational medicine availability portal operated by the pharmacy listed on the homepage. We do not offer online ordering, payment processing, or medicine delivery through this portal.

Information displayed about medicines (such as MRP, generic composition, and availability status) is intended for customer reference only and should be confirmed at the pharmacy counter before dispensing.

Admin panel access is restricted to authorized pharmacy personnel using encrypted sessions. Technical server logs are kept solely for security and inventory auditing.`;

export const DEFAULT_TERMS_CONDITIONS = `1. Informational Purpose Only: This portal displays pharmacy details and indicative medicine stock status. It does not constitute medical advice, prescription verification, or an online sale contract.

2. Prescription Medicines: Schedule H, H1, and X medicines are dispensed solely in person at the licensed premises upon presentation of a valid prescription from a registered medical practitioner, in compliance with the Drugs and Cosmetics Act and Rules.

3. Accuracy & Pricing: While inventory is updated periodically via billing exports, stock quantities and MRP/selling prices are subject to confirmation at the counter based on the active batch dispensed.

4. Regulatory Review: Pharmacy owners must verify applicable Uttar Pradesh FSDA orders and statutory disclosure requirements independently before relying on any digital listing.`;

interface SeedMedicine {
  id: string;
  cat: string;
  name: string;
  brand: string;
  generic: string;
  composition: string;
  manufacturer: string;
  strength: string;
  pack: string;
  mrp: number; // paise
  sell: number; // paise
  ptr: number; // paise
  ptc: number; // paise
  qty: number;
  rx: 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X' | 'General';
  sku: string;
  batch: string;
  expiry: string;
}

export const SEED_CATEGORIES = [
  { id: 'cat_pain', name: 'Pain Relief', slug: 'pain-relief', desc: 'Fever, headache, joint & muscle relief formulations', order: 1 },
  { id: 'cat_vitamins', name: 'Vitamins', slug: 'vitamins', desc: 'Daily multivitamins, minerals & nutritional supplements', order: 2 },
  { id: 'cat_digestive', name: 'Digestive Care', slug: 'digestive-care', desc: 'Antacids, probiotics, ORS & gastrointestinal support', order: 3 },
  { id: 'cat_personal', name: 'Personal Care', slug: 'personal-care', desc: 'Skin care, oral hygiene & daily wellness essentials', order: 4 },
  { id: 'cat_firstaid', name: 'First Aid', slug: 'first-aid', desc: 'Antiseptics, dressings, wound care & emergency supplies', order: 5 },
  { id: 'cat_other', name: 'Other', slug: 'other', desc: 'Respiratory, allergy, chronic care & general formulations', order: 6 },
];

export const SEED_MEDICINES: SeedMedicine[] = [
  { id: 'med_01', cat: 'cat_pain', name: 'Dolo 650 Tablet', brand: 'Dolo', generic: 'Paracetamol', composition: 'Paracetamol IP 650mg', manufacturer: 'Micro Labs Ltd', strength: '650 mg', pack: 'Strip of 15 tablets', mrp: 3420, sell: 3080, ptr: 2440, ptc: 2680, qty: 184, rx: 'OTC', sku: 'ML-DOLO650', batch: 'DL2504A', expiry: '2027-08' },
  { id: 'med_02', cat: 'cat_pain', name: 'Calpol 500 Tablet', brand: 'Calpol', generic: 'Paracetamol', composition: 'Paracetamol IP 500mg', manufacturer: 'GSK Pharmaceuticals', strength: '500 mg', pack: 'Strip of 15 tablets', mrp: 1580, sell: 1450, ptr: 1120, ptc: 1240, qty: 140, rx: 'OTC', sku: 'GSK-CAL500', batch: 'CP2501B', expiry: '2027-06' },
  { id: 'med_03', cat: 'cat_pain', name: 'Combiflam Tablet', brand: 'Combiflam', generic: 'Ibuprofen + Paracetamol', composition: 'Ibuprofen 400mg + Paracetamol 325mg', manufacturer: 'Sanofi India', strength: '400mg/325mg', pack: 'Strip of 20 tablets', mrp: 4550, sell: 4100, ptr: 3250, ptc: 3560, qty: 92, rx: 'Schedule H', sku: 'SNF-CMB20', batch: 'CF2411C', expiry: '2027-03' },
  { id: 'med_04', cat: 'cat_pain', name: 'Volini Pain Relief Gel', brand: 'Volini', generic: 'Diclofenac Diethylamine', composition: 'Diclofenac 1.16% + Linseed Oil + Methyl Salicylate + Menthol', manufacturer: 'Sun Pharma', strength: '30 g', pack: 'Tube of 30 g', mrp: 14500, sell: 13200, ptr: 10300, ptc: 11300, qty: 38, rx: 'OTC', sku: 'SUN-VOL30', batch: 'VL2502X', expiry: '2027-11' },
  { id: 'med_05', cat: 'cat_pain', name: 'Zerodol SP Tablet', brand: 'Zerodol SP', generic: 'Aceclofenac + Paracetamol + Serratiopeptidase', composition: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', manufacturer: 'Ipca Laboratories', strength: '100mg/325mg/15mg', pack: 'Strip of 10 tablets', mrp: 12800, sell: 11500, ptr: 9100, ptc: 10000, qty: 6, rx: 'Schedule H', sku: 'IPCA-ZSP', batch: 'ZS2409K', expiry: '2026-12' },
  { id: 'med_06', cat: 'cat_pain', name: 'Saridon Tablet', brand: 'Saridon', generic: 'Propyphenazone + Paracetamol + Caffeine', composition: 'Paracetamol 250mg + Propyphenazone 150mg + Caffeine 50mg', manufacturer: 'Bayer Zydus Pharma', strength: '250mg/150mg/50mg', pack: 'Strip of 10 tablets', mrp: 4200, sell: 3900, ptr: 3000, ptc: 3300, qty: 75, rx: 'OTC', sku: 'BYR-SRD10', batch: 'SR2503D', expiry: '2027-09' },

  { id: 'med_07', cat: 'cat_vitamins', name: 'Becosules Capsule', brand: 'Becosules', generic: 'Vitamin B-Complex + Vitamin C', composition: 'B-Complex Forte with Vitamin C 150mg', manufacturer: 'Pfizer Ltd', strength: 'Standard', pack: 'Strip of 20 capsules', mrp: 5450, sell: 4950, ptr: 3890, ptc: 4280, qty: 115, rx: 'OTC', sku: 'PFZ-BEC20', batch: 'BC2502M', expiry: '2027-10' },
  { id: 'med_08', cat: 'cat_vitamins', name: 'Shelcal 500 Tablet', brand: 'Shelcal', generic: 'Calcium + Vitamin D3', composition: 'Elemental Calcium 500mg + Vitamin D3 250 IU', manufacturer: 'Torrent Pharma', strength: '500 mg', pack: 'Strip of 15 tablets', mrp: 14400, sell: 13000, ptr: 10200, ptc: 11250, qty: 68, rx: 'OTC', sku: 'TOR-SHL500', batch: 'SH2501P', expiry: '2027-07' },
  { id: 'med_09', cat: 'cat_vitamins', name: 'Limcee 500mg Chewable', brand: 'Limcee', generic: 'Ascorbic Acid (Vitamin C)', composition: 'Vitamin C (Ascorbic Acid) 500mg', manufacturer: 'Abbott Healthcare', strength: '500 mg', pack: 'Strip of 15 tablets', mrp: 2450, sell: 2250, ptr: 1750, ptc: 1920, qty: 162, rx: 'OTC', sku: 'ABT-LMC500', batch: 'LM2505A', expiry: '2027-12' },
  { id: 'med_10', cat: 'cat_vitamins', name: 'Evion 400 Capsule', brand: 'Evion', generic: 'Vitamin E', composition: 'Tocopheryl Acetate IP 400mg', manufacturer: 'Procter & Gamble Health', strength: '400 mg', pack: 'Strip of 10 capsules', mrp: 3890, sell: 3500, ptr: 2780, ptc: 3060, qty: 8, rx: 'OTC', sku: 'PG-EV400', batch: 'EV2412N', expiry: '2027-01' },
  { id: 'med_11', cat: 'cat_vitamins', name: 'Neurobion Forte Tablet', brand: 'Neurobion Forte', generic: 'Vitamin B1, B6, B12', composition: 'Thiamine + Pyridoxine + Cyanocobalamin + Nicotinamide', manufacturer: 'Procter & Gamble Health', strength: 'Standard', pack: 'Strip of 30 tablets', mrp: 4180, sell: 3800, ptr: 2980, ptc: 3280, qty: 90, rx: 'OTC', sku: 'PG-NBF30', batch: 'NB2503R', expiry: '2027-09' },
  { id: 'med_12', cat: 'cat_vitamins', name: 'Zincovit Tablet', brand: 'Zincovit', generic: 'Multivitamin + Multimineral + Grape Seed', composition: 'Vitamin A, B, C, D, E + Zinc + Selenium + Grape Seed Extract', manufacturer: 'Apex Laboratories', strength: 'Standard', pack: 'Strip of 15 tablets', mrp: 11000, sell: 9900, ptr: 7800, ptc: 8600, qty: 0, rx: 'OTC', sku: 'APX-ZNC15', batch: 'ZN2408T', expiry: '2026-10' },

  { id: 'med_13', cat: 'cat_digestive', name: 'Pan-D Capsule PR', brand: 'Pan-D', generic: 'Pantoprazole + Domperidone', composition: 'Pantoprazole 40mg + Domperidone 30mg SR', manufacturer: 'Alkem Laboratories', strength: '40mg/30mg', pack: 'Strip of 15 capsules', mrp: 21500, sell: 19300, ptr: 15300, ptc: 16800, qty: 86, rx: 'Schedule H', sku: 'ALK-PAND15', batch: 'PD2504E', expiry: '2027-10' },
  { id: 'med_14', cat: 'cat_digestive', name: 'Digene Mint Gel', brand: 'Digene', generic: 'Antacid + Simethicone', composition: 'Magnesium Hydroxide + Simethicone + Sodium CMC + Dried Aluminium Hydroxide', manufacturer: 'Abbott Healthcare', strength: '200 ml', pack: 'Bottle of 200 ml', mrp: 15800, sell: 14400, ptr: 11200, ptc: 12400, qty: 24, rx: 'OTC', sku: 'ABT-DIG200', batch: 'DG2501F', expiry: '2027-05' },
  { id: 'med_15', cat: 'cat_digestive', name: 'Electral ORS Powder', brand: 'Electral', generic: 'Oral Rehydration Salts', composition: 'WHO Formula ORS (Sodium Chloride, Potassium Chloride, Sodium Citrate, Dextrose)', manufacturer: 'FDC Limited', strength: '21.8 g', pack: 'Sachet of 21.8 g', mrp: 2200, sell: 2000, ptr: 1570, ptc: 1730, qty: 210, rx: 'OTC', sku: 'FDC-ORS21', batch: 'EL2506A', expiry: '2028-01' },
  { id: 'med_16', cat: 'cat_digestive', name: 'Pantocid 40 Tablet', brand: 'Pantocid', generic: 'Pantoprazole', composition: 'Pantoprazole Sodium IP 40mg', manufacturer: 'Sun Pharma', strength: '40 mg', pack: 'Strip of 15 tablets', mrp: 17000, sell: 15300, ptr: 12100, ptc: 13300, qty: 54, rx: 'Schedule H', sku: 'SUN-PTC40', batch: 'PC2503G', expiry: '2027-08' },
  { id: 'med_17', cat: 'cat_digestive', name: 'Eno Regular Fruit Salt', brand: 'Eno', generic: 'Sodium Bicarbonate + Citric Acid', composition: 'Svarjiksara 2.91g + Nimbukamlam 2.04g per 5g', manufacturer: 'Haleon (GSK CH)', strength: '5 g', pack: 'Sachet of 5 g', mrp: 1000, sell: 1000, ptr: 710, ptc: 780, qty: 145, rx: 'OTC', sku: 'HLN-ENO5', batch: 'EN2504B', expiry: '2027-11' },
  { id: 'med_18', cat: 'cat_digestive', name: 'Econorm 250 Sachet', brand: 'Econorm', generic: 'Saccharomyces boulardii', composition: 'Lyophilised Saccharomyces boulardii 250mg', manufacturer: 'Dr. Reddy’s Laboratories', strength: '250 mg', pack: 'Sachet of 765 mg', mrp: 6200, sell: 5600, ptr: 4420, ptc: 4860, qty: 7, rx: 'OTC', sku: 'DRL-ECN250', batch: 'EC2412H', expiry: '2027-02' },

  { id: 'med_19', cat: 'cat_personal', name: 'Cetaphil Gentle Skin Cleanser', brand: 'Cetaphil', generic: 'Mild Soap-Free Cleanser', composition: 'Niacinamide + Panthenol + Glycerin', manufacturer: 'Galderma India', strength: '125 ml', pack: 'Bottle of 125 ml', mrp: 39900, sell: 36500, ptr: 28500, ptc: 31300, qty: 18, rx: 'General', sku: 'GLD-CTP125', batch: 'CT2502V', expiry: '2027-12' },
  { id: 'med_20', cat: 'cat_personal', name: 'Boroline Antiseptic Cream', brand: 'Boroline', generic: 'Boric Acid + Zinc Oxide', composition: 'Boric Acid IP 1% + Zinc Oxide IP 3% in Lanolin Base', manufacturer: 'GD Pharmaceuticals', strength: '40 g', pack: 'Tube of 40 g', mrp: 9800, sell: 9200, ptr: 7000, ptc: 7700, qty: 42, rx: 'General', sku: 'GDP-BOR40', batch: 'BR2501L', expiry: '2028-02' },
  { id: 'med_21', cat: 'cat_personal', name: 'Sensodyne Fresh Mint', brand: 'Sensodyne', generic: 'Potassium Nitrate + Fluoride', composition: 'Potassium Nitrate 5% + Sodium Fluoride 0.23%', manufacturer: 'Haleon (GSK CH)', strength: '75 g', pack: 'Tube of 75 g', mrp: 15500, sell: 14500, ptr: 11000, ptc: 12100, qty: 32, rx: 'General', sku: 'HLN-SNS75', batch: 'SN2503Q', expiry: '2027-09' },
  { id: 'med_22', cat: 'cat_personal', name: 'Lacto Calamine Oil Balance', brand: 'Lacto Calamine', generic: 'Kaolin + Zinc Oxide + Glycerin', composition: 'Kaolin Clay + Zinc Oxide + Glycerin Lotion', manufacturer: 'Piramal Pharma', strength: '60 ml', pack: 'Bottle of 60 ml', mrp: 14500, sell: 13500, ptr: 10300, ptc: 11300, qty: 26, rx: 'General', sku: 'PRM-LC60', batch: 'LC2502W', expiry: '2027-10' },

  { id: 'med_23', cat: 'cat_firstaid', name: 'Betadine 10% Solution', brand: 'Betadine', generic: 'Povidone-Iodine', composition: 'Povidone-Iodine IP 10% w/v', manufacturer: 'Win-Medicare', strength: '100 ml', pack: 'Bottle of 100 ml', mrp: 14200, sell: 12900, ptr: 10100, ptc: 11100, qty: 31, rx: 'OTC', sku: 'WMC-BET100', batch: 'BT2504C', expiry: '2027-11' },
  { id: 'med_24', cat: 'cat_firstaid', name: 'Dettol Antiseptic Liquid', brand: 'Dettol', generic: 'Chloroxylenol', composition: 'Chloroxylenol IP 4.8% w/v', manufacturer: 'Reckitt Benckiser', strength: '125 ml', pack: 'Bottle of 125 ml', mrp: 7500, sell: 7000, ptr: 5350, ptc: 5890, qty: 48, rx: 'General', sku: 'RB-DET125', batch: 'DT2503D', expiry: '2028-04' },
  { id: 'med_25', cat: 'cat_firstaid', name: 'Hansaplast Washproof Bandage', brand: 'Hansaplast', generic: 'Adhesive First Aid Strips', composition: 'Sterile Water-Resistant Adhesive Bandage Strips', manufacturer: 'Beiersdorf India', strength: 'Assorted', pack: 'Pack of 20 strips', mrp: 6800, sell: 6400, ptr: 4850, ptc: 5340, qty: 65, rx: 'General', sku: 'BDF-HNS20', batch: 'HN2501Z', expiry: '2028-06' },
  { id: 'med_26', cat: 'cat_firstaid', name: 'Soframycin Skin Cream', brand: 'Soframycin', generic: 'Framycetin Sulphate', composition: 'Framycetin Sulphate IP 1% w/w', manufacturer: 'Sanofi India', strength: '30 g', pack: 'Tube of 30 g', mrp: 5800, sell: 5300, ptr: 4140, ptc: 4550, qty: 0, rx: 'Schedule H', sku: 'SNF-SOF30', batch: 'SF2410M', expiry: '2026-11' },

  { id: 'med_27', cat: 'cat_other', name: 'Montair LC Tablet', brand: 'Montair LC', generic: 'Montelukast + Levocetirizine', composition: 'Montelukast Sodium 10mg + Levocetirizine 5mg', manufacturer: 'Cipla Ltd', strength: '10mg/5mg', pack: 'Strip of 15 tablets', mrp: 32500, sell: 29200, ptr: 23200, ptc: 25500, qty: 60, rx: 'Schedule H', sku: 'CPL-MLC15', batch: 'MC2503A', expiry: '2027-07' },
  { id: 'med_28', cat: 'cat_other', name: 'Allegra 120mg Tablet', brand: 'Allegra', generic: 'Fexofenadine', composition: 'Fexofenadine Hydrochloride IP 120mg', manufacturer: 'Sanofi India', strength: '120 mg', pack: 'Strip of 10 tablets', mrp: 24200, sell: 21800, ptr: 17200, ptc: 18900, qty: 44, rx: 'Schedule H', sku: 'SNF-ALG120', batch: 'AL2504P', expiry: '2027-09' },
  { id: 'med_29', cat: 'cat_other', name: 'Azithral 500 Tablet', brand: 'Azithral', generic: 'Azithromycin', composition: 'Azithromycin IP 500mg', manufacturer: 'Alembic Pharmaceuticals', strength: '500 mg', pack: 'Strip of 5 tablets', mrp: 13200, sell: 11900, ptr: 9400, ptc: 10350, qty: 5, rx: 'Schedule H1', sku: 'ALM-AZ500', batch: 'AZ2501K', expiry: '2027-05' },
  { id: 'med_30', cat: 'cat_other', name: 'Augmentin 625 Duo', brand: 'Augmentin', generic: 'Amoxycillin + Clavulanic Acid', composition: 'Amoxycillin 500mg + Clavulanic Acid 125mg', manufacturer: 'GSK Pharmaceuticals', strength: '625 mg', pack: 'Strip of 10 tablets', mrp: 22300, sell: 20100, ptr: 15900, ptc: 17500, qty: 36, rx: 'Schedule H', sku: 'GSK-AUG625', batch: 'AG2502C', expiry: '2027-04' },
  { id: 'med_31', cat: 'cat_other', name: 'Glycomet-GP 1 Tablet', brand: 'Glycomet-GP', generic: 'Glimepiride + Metformin', composition: 'Glimepiride 1mg + Metformin SR 500mg', manufacturer: 'USV Private Ltd', strength: '1mg/500mg', pack: 'Strip of 15 tablets', mrp: 17800, sell: 16000, ptr: 12700, ptc: 13970, qty: 48, rx: 'Schedule H', sku: 'USV-GLGP1', batch: 'GL2503J', expiry: '2027-08' },
  { id: 'med_32', cat: 'cat_other', name: 'Telma 40 Tablet', brand: 'Telma', generic: 'Telmisartan', composition: 'Telmisartan IP 40mg', manufacturer: 'Glenmark Pharmaceuticals', strength: '40 mg', pack: 'Strip of 15 tablets', mrp: 24500, sell: 22000, ptr: 17500, ptc: 19250, qty: 0, rx: 'Schedule H', sku: 'GLM-TLM40', batch: 'TL2411D', expiry: '2027-01' },
];
