import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Mail, Phone, UserCheck } from 'lucide-react';
import PublicLayout from '@/components/public/PublicLayout';
import { getPublicPharmacyData } from '@/lib/queries';
import { sanitizeHexColor, sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicPharmacyData();
  return {
    title: `Registered Pharmacist — ${data.pharmacy.name}`,
    description: `View registered pharmacist qualifications and state pharmacy council registration for ${data.pharmacy.name}.`,
  };
}

export default async function PharmacistPage() {
  const data = await getPublicPharmacyData();
  const { pharmacy, settings, pharmacists } = data;
  const primaryColor = sanitizeHexColor(settings.primary_color, '#176B50');

  return (
    <PublicLayout data={data}>
      <section className="py-16 md:py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <p className="text-[13px] font-medium text-[#5C7068] mb-2">
              Qualified Supervision
            </p>
            <h1 className="text-3xl md:text-[42px] font-semibold tracking-tight text-[#173B30] mb-4">
              Registered Pharmacist
            </h1>
            <p className="text-[16px] text-[#5C7068] leading-relaxed">
              Every prescription dispensed at {pharmacy.name} is verified and overseen by our registered pharmacist on duty.
            </p>
          </div>

          {pharmacists.length === 0 ? (
            <div className="bg-white border border-[#E7EEE9] rounded-2xl p-12 text-center max-w-xl">
              <UserCheck className="w-8 h-8 text-[#71847C] mx-auto mb-3" />
              <p className="text-base font-medium text-[#173B30]">Pharmacist details coming soon</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {pharmacists.map((phm) => {
                const photoUrl = sanitizeHttpUrl(phm.photo_url);
                return (
                  <div
                    key={phm.id}
                    className="bg-white border border-[#E7EEE9] rounded-2xl p-8 flex flex-col sm:flex-row gap-6 items-start"
                  >
                    <div className="w-32 h-32 rounded-2xl overflow-hidden border border-[#E7EEE9] bg-[#F8FAF8] shrink-0">
                      {photoUrl ? (
                        <img
                          src={photoUrl}
                          alt={phm.full_name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#71847C]">
                          <UserCheck className="w-10 h-10" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 w-full">
                      <h2 className="text-2xl font-semibold text-[#173B30] leading-snug">
                        {phm.full_name}
                      </h2>
                      <p className="text-sm font-medium mt-1" style={{ color: primaryColor }}>
                        {phm.qualification || 'Registered Pharmacist'}
                      </p>

                      <dl className="mt-5 divide-y divide-[#E7EEE9] border-t border-[#E7EEE9] text-sm">
                        <div className="py-3 flex items-center justify-between gap-4">
                          <dt className="text-[#5C7068]">Registration No.</dt>
                          <dd className="font-mono tabular-nums font-medium text-[#173B30]">
                            {phm.registration_number || '—'}
                          </dd>
                        </div>
                        <div className="py-3 flex items-center justify-between gap-4">
                          <dt className="text-[#5C7068]">Authority</dt>
                          <dd className="text-[#173B30] text-right">
                            {phm.registration_authority}
                          </dd>
                        </div>
                        {phm.contact_phone && (
                          <div className="py-3 flex items-center justify-between gap-4">
                            <dt className="text-[#5C7068] inline-flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5" /> Phone
                            </dt>
                            <dd className="text-[#173B30] tabular-nums">{phm.contact_phone}</dd>
                          </div>
                        )}
                        {phm.contact_email && (
                          <div className="py-3 flex items-center justify-between gap-4">
                            <dt className="text-[#5C7068] inline-flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5" /> Email
                            </dt>
                            <dd className="text-[#173B30] truncate">{phm.contact_email}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E7EEE9] rounded-2xl overflow-hidden">
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#E8F3EC]">
                <img
                  src="/images/story-counter.jpg"
                  alt="Pharmacist assisting customer at dispensing counter"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-5 sm:p-6">
                <h3 className="text-base font-semibold text-[#173B30] mb-1">
                  Personal Guidance at the Counter
                </h3>
                <p className="text-sm text-[#5C7068] leading-relaxed">
                  Every prescription is checked in person so customers receive clear dosage instructions and verified formulations.
                </p>
              </div>
            </div>
            <div className="bg-white border border-[#E7EEE9] rounded-2xl overflow-hidden">
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#E8F3EC]">
                <img
                  src="/images/story-quality.jpg"
                  alt="Pharmacist inspecting medicine batch and shelf storage"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-5 sm:p-6">
                <h3 className="text-base font-semibold text-[#173B30] mb-1">
                  Organized Storage & Batch Checks
                </h3>
                <p className="text-sm text-[#5C7068] leading-relaxed">
                  Medicines are stored carefully in clean shelving with routine batch and expiry reviews across all listed categories.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-10 bg-white border border-[#E7EEE9] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-semibold text-[#173B30] mb-1">
                Need help confirming a medicine or composition?
              </h3>
              <p className="text-sm text-[#5C7068]">
                Check our online availability index first, or speak with the pharmacist at our counter.
              </p>
            </div>
            <Link
              href="/medicines"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 self-start md:self-auto"
              style={{ backgroundColor: primaryColor }}
            >
              Browse Medicines
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
