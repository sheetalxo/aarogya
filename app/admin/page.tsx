import type { Metadata } from 'next';
import AdminWorkspace from '@/components/admin/AdminWorkspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Panel — Pharmacy Inventory Management',
  description: 'Manage medicines, Excel imports, pharmacy licence details, pharmacist profile, and counter QR code.',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminWorkspace />;
}
