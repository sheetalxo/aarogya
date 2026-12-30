import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PublicLayout from '@/components/public/PublicLayout';
import { DEFAULT_TERMS_CONDITIONS } from '@/lib/db/seed';
import { getPublicPharmacyData } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicPharmacyData();
  return {
    title: `Terms & Conditions — ${data.pharmacy.name}`,
    description: `Terms and conditions for using ${data.pharmacy.name}.`,
  };
}

export default async function TermsPage() {
  const data = await getPublicPharmacyData();
  const body = data.settings.terms_conditions || DEFAULT_TERMS_CONDITIONS;

  return (
    <PublicLayout data={data}>
      <section className="px-6 py-16">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5C7068] hover:text-[#173B30] transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight mb-3">Terms and Conditions</h1>
          <p className="text-sm text-[#5C7068] mb-10">{data.pharmacy.name}</p>
          <div className="bg-white border border-[#E7EEE9] rounded-xl p-8 space-y-5 text-[15px] leading-relaxed text-[#173B30]">
            {body.split(/\n\n+/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
