import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import PublicLayout from '@/components/public/PublicLayout';
import { getPublicPharmacyData } from '@/lib/queries';
import { formatShortDate, sanitizeHexColor, sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicPharmacyData();
  return {
    title: `Licence Information — ${data.pharmacy.name}`,
    description: `View drug licence details, licence holder information, and licensed premises address for ${data.pharmacy.name}.`,
  };
}

export default async function LicencePage() {
  const data = await getPublicPharmacyData();
  const { pharmacy, settings, stats } = data;
  const primaryColor = sanitizeHexColor(settings.primary_color, '#176B50');
  const holderPhotoUrl =
    sanitizeHttpUrl(pharmacy.licence_holder_photo_url) ||
    sanitizeHttpUrl(data.pharmacists[0]?.photo_url);

  const fullAddress = [
    pharmacy.address_line1,
    pharmacy.address_line2,
    pharmacy.city,
    pharmacy.district && pharmacy.district !== pharmacy.city ? pharmacy.district : '',
    pharmacy.state,
    pharmacy.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <PublicLayout data={data}>
      <section className="py-16 md:py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <p className="text-[13px] font-medium text-[#5C7068] mb-2">
              Pharmacy Disclosures · Statutory Information
            </p>
            <h1 className="text-3xl md:text-[42px] font-semibold tracking-tight text-[#173B30] mb-4">
              Licensed Premises & Store Details
            </h1>
            <p className="text-[16px] text-[#5C7068] leading-relaxed">
              {pharmacy.description}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 bg-white border border-[#E7EEE9] rounded-2xl p-6 md:p-8">
              <div className="flex items-center gap-2.5 pb-5 border-b border-[#E7EEE9] mb-2">
                <ShieldCheck className="w-5 h-5" style={{ color: primaryColor }} />
                <h2 className="text-lg font-semibold text-[#173B30]">Drug Licence Record</h2>
              </div>

              <dl className="divide-y divide-[#E7EEE9] text-sm">
                <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-[#5C7068]">Pharmacy Name</dt>
                  <dd className="sm:col-span-2 font-medium text-[#173B30]">{pharmacy.name}</dd>
                </div>
                <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-[#5C7068]">Drug Licence Number</dt>
                  <dd className="sm:col-span-2 font-mono tabular-nums font-medium text-[#173B30]">
                    {pharmacy.drug_licence_number || '—'}
                  </dd>
                </div>
                <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-[#5C7068]">Licence Type</dt>
                  <dd className="sm:col-span-2 text-[#173B30]">{pharmacy.licence_type || '—'}</dd>
                </div>
                <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-[#5C7068]">Licence Holder</dt>
                  <dd className="sm:col-span-2 font-medium text-[#173B30]">
                    {pharmacy.licence_holder_name || '—'}
                  </dd>
                </div>
                {pharmacy.gst_number && (
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="text-[#5C7068]">GSTIN</dt>
                    <dd className="sm:col-span-2 font-mono tabular-nums text-[#173B30]">
                      {pharmacy.gst_number}
                    </dd>
                  </div>
                )}
                <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-[#5C7068]">Licensed Address</dt>
                  <dd className="sm:col-span-2 text-[#173B30] leading-relaxed">
                    {fullAddress || '—'}
                  </dd>
                </div>
                <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-[#5C7068]">Inventory Last Updated</dt>
                  <dd className="sm:col-span-2 text-[#173B30] tabular-nums">
                    {formatShortDate(stats.lastUpdated)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-[#E7EEE9] rounded-2xl overflow-hidden">
                <div className="aspect-[4/3] bg-[#E8F3EC] flex items-center justify-center overflow-hidden">
                  {holderPhotoUrl ? (
                    <img
                      src={holderPhotoUrl}
                      alt={pharmacy.licence_holder_name || 'Licence holder'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <UserCheck className="w-14 h-14 text-[#71847C]" />
                  )}
                </div>
                <div className="p-5">
                  <p className="text-xs font-medium text-[#5C7068] mb-1">Licence Holder</p>
                  <p className="text-lg font-semibold text-[#173B30]">
                    {pharmacy.licence_holder_name || '—'}
                  </p>
                  <p className="text-xs text-[#5C7068] mt-1 font-mono tabular-nums">
                    {pharmacy.name}
                    {pharmacy.drug_licence_number ? ` · ${pharmacy.drug_licence_number}` : ''}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E7EEE9] rounded-2xl p-6">
                <h3 className="text-base font-semibold text-[#173B30] mb-2">
                  Dispensing Standards
                </h3>
                <p className="text-sm text-[#5C7068] leading-relaxed mb-5">
                  All medicines are dispensed strictly in person at our licensed premises under qualified pharmacist supervision. Prescription medicines require a valid prescription from a registered medical practitioner.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/pharmacist"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                    style={{ color: primaryColor }}
                  >
                    View Pharmacist Details
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
