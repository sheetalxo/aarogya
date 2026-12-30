import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function GET() {
  const sampleRows = [
    {
      'ITEM NAME': 'Dolo 650 Tablet',
      BRAND: 'Dolo',
      'GENERIC NAME': 'Paracetamol',
      SALT: 'Paracetamol IP 650mg',
      COMPANY: 'Micro Labs Ltd',
      STRENGTH: '650 mg',
      PACK: 'Strip of 15 tablets',
      CATEGORY: 'Pain Relief',
      MRP: 34.2,
      RATE: 30.8,
      PTR: 24.4,
      PTC: 26.8,
      QTY: 200,
      BATCH: 'DL2509A',
      EXPIRY: '2028-03',
      SCHEDULE: 'OTC',
      SKU: 'ML-DOLO650',
    },
    {
      'ITEM NAME': 'Pan-D Capsule PR',
      BRAND: 'Pan-D',
      'GENERIC NAME': 'Pantoprazole + Domperidone',
      SALT: 'Pantoprazole 40mg + Domperidone 30mg',
      COMPANY: 'Alkem Laboratories',
      STRENGTH: '40mg/30mg',
      PACK: 'Strip of 15 capsules',
      CATEGORY: 'Digestive Care',
      MRP: 215.0,
      RATE: 193.0,
      PTR: 153.0,
      PTC: 168.0,
      QTY: 95,
      BATCH: 'PD2508C',
      EXPIRY: '2028-01',
      SCHEDULE: 'Schedule H',
      SKU: 'ALK-PAND15',
    },
    {
      'ITEM NAME': 'Vitamin D3 60K Sachet',
      BRAND: 'Calcirol',
      'GENERIC NAME': 'Cholecalciferol',
      SALT: 'Cholecalciferol IP 60000 IU',
      COMPANY: 'Cadila Pharmaceuticals',
      STRENGTH: '60000 IU',
      PACK: 'Sachet of 1 g',
      CATEGORY: 'Vitamins',
      MRP: 62.5,
      RATE: 56.0,
      PTR: 44.6,
      PTC: 49.0,
      QTY: 120,
      BATCH: 'CR2507K',
      EXPIRY: '2027-11',
      SCHEDULE: 'OTC',
      SKU: 'CAD-CAL60K',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Medicine Inventory');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="medicine-inventory-template.xlsx"',
    },
  });
}
