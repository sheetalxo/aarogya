import type { Metadata } from 'next';
import MedicinesPageClient from '@/components/public/MedicinesPageClient';
import PublicLayout from '@/components/public/PublicLayout';
import { getPublicPharmacyData } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicPharmacyData();
  return {
    title: `Medicines — ${data.pharmacy.name}`,
    description: `Search medicines by name, brand, generic composition, or manufacturer and check live counter availability at ${data.pharmacy.name}.`,
  };
}

export default async function MedicinesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const [data, params] = await Promise.all([getPublicPharmacyData(), searchParams]);

  return (
    <PublicLayout data={data}>
      <MedicinesPageClient
        data={data}
        initialQuery={params.q || ''}
        initialCategory={params.category || 'all'}
      />
    </PublicLayout>
  );
}
