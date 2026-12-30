import type { MetadataRoute } from 'next';
import { getPublicPharmacyData } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fallbackBase =
    process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL')
      ? process.env.APP_URL.replace(/\/+$/, '')
      : 'https://aarogyacarepharmacy.in';

  let baseUrl = fallbackBase;
  let lastMod = new Date();
  try {
    const data = await getPublicPharmacyData();
    if (data.pharmacy.public_url) {
      baseUrl = data.pharmacy.public_url.replace(/\/+$/, '');
    }
    if (data.pharmacy.updated_at) {
      const parsed = new Date(data.pharmacy.updated_at);
      if (!Number.isNaN(parsed.getTime())) lastMod = parsed;
    }
  } catch {
    // fallback safely
  }

  return [
    { url: `${baseUrl}/`, lastModified: lastMod, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/medicines`, lastModified: lastMod, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/licence`, lastModified: lastMod, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/pharmacist`, lastModified: lastMod, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: lastMod, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/privacy`, lastModified: lastMod, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: lastMod, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
