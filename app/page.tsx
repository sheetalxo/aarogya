import type { Metadata } from 'next';
import PublicLayout from '@/components/public/PublicLayout';
import PublicStorefront from '@/components/public/PublicStorefront';
import { getPublicPharmacyData } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const data = await getPublicPharmacyData();
    const title =
      data.settings.website_title || `${data.pharmacy.name} — Medicine Availability & Store Info`;
    const description =
      data.settings.meta_description ||
      'Search medicines, check current availability, and view licensed pharmacy and pharmacist details.';
    return {
      title,
      description,
      openGraph: { title, description, type: 'website' },
      twitter: { card: 'summary_large_image', title, description },
    };
  } catch {
    return {
      title: 'Aarogya Care Pharmacy — Medicine Availability',
      description: 'Search medicines and view verified pharmacy details.',
    };
  }
}

export default async function HomePage() {
  const data = await getPublicPharmacyData();
  const { pharmacy, settings } = data;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Pharmacy',
    name: pharmacy.name,
    description: settings.meta_description || pharmacy.description,
    telephone: pharmacy.phone || undefined,
    email: pharmacy.email || undefined,
    openingHours: pharmacy.opening_hours || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: [pharmacy.address_line1, pharmacy.address_line2].filter(Boolean).join(', '),
      addressLocality: pharmacy.city,
      addressRegion: pharmacy.state,
      postalCode: pharmacy.pincode,
      addressCountry: 'IN',
    },
  };

  return (
    <PublicLayout data={data}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <PublicStorefront data={data} />
    </PublicLayout>
  );
}
