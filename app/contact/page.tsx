import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import PublicLayout from '@/components/public/PublicLayout';
import { getPublicPharmacyData } from '@/lib/queries';
import { sanitizeHexColor, sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicPharmacyData();
  return {
    title: `Contact & Hours — ${data.pharmacy.name}`,
    description: `Store address, phone number, email, opening hours, and directions for ${data.pharmacy.name}.`,
  };
}

export default async function ContactPage() {
  const data = await getPublicPharmacyData();
  const { pharmacy, settings } = data;
  const primaryColor = sanitizeHexColor(settings.primary_color, '#176B50');
  const mapsUrl = sanitizeHttpUrl(pharmacy.google_maps_url);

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
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-[13px] font-medium text-[#5C7068] mb-2">
                Visit the Counter
              </p>
              <h1 className="text-3xl md:text-[42px] font-semibold tracking-tight text-[#173B30] mb-4">
                Contact & Opening Hours
              </h1>
              <p className="text-[16px] text-[#5C7068] leading-relaxed">
                Call ahead to confirm stock for specific prescriptions or visit us directly at our dispensing counter.
              </p>
            </div>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity self-start md:self-auto whitespace-nowrap shrink-0"
                style={{ backgroundColor: primaryColor }}
              >
                Open in Google Maps
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>

          <div className="mb-8 rounded-2xl overflow-hidden border border-[#E7EEE9] bg-[#E8F3EC] aspect-[16/9] sm:aspect-[16/7] max-h-[380px] w-full">
            <img
              src="/images/store-exterior.jpg"
              alt={`${pharmacy.name} storefront exterior`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-10">
            <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
              <MapPin className="w-5 h-5 mb-3" style={{ color: primaryColor }} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#173B30] mb-1.5">Store Address</h2>
              <p className="text-sm text-[#5C7068] leading-relaxed">{fullAddress || '—'}</p>
            </div>
            <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
              <Phone className="w-5 h-5 mb-3" style={{ color: primaryColor }} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#173B30] mb-1.5">Phone</h2>
              {pharmacy.phone ? (
                <a
                  href={`tel:${pharmacy.phone.replace(/[^\d+]/g, '')}`}
                  className="text-sm text-[#173B30] font-medium tabular-nums hover:underline"
                >
                  {pharmacy.phone}
                </a>
              ) : (
                <p className="text-sm text-[#5C7068]">—</p>
              )}
            </div>
            <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
              <Mail className="w-5 h-5 mb-3" style={{ color: primaryColor }} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#173B30] mb-1.5">Email</h2>
              {pharmacy.email ? (
                <a
                  href={`mailto:${pharmacy.email}`}
                  className="text-sm text-[#173B30] font-medium break-all hover:underline"
                >
                  {pharmacy.email}
                </a>
              ) : (
                <p className="text-sm text-[#5C7068]">—</p>
              )}
            </div>
            <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
              <Clock className="w-5 h-5 mb-3" style={{ color: primaryColor }} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#173B30] mb-1.5">Opening Hours</h2>
              <p className="text-sm text-[#5C7068] leading-relaxed">{pharmacy.opening_hours || '—'}</p>
            </div>
          </div>

          <div className="bg-white border border-[#E7EEE9] rounded-2xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-semibold text-[#173B30] mb-1">
                In-Store Prescription Notice
              </h3>
              <p className="text-sm text-[#5C7068] max-w-2xl leading-relaxed">
                This portal is strictly for medicine availability lookup and store information. Please bring a valid physical prescription when purchasing Schedule H, H1, or X medicines at our counter.
              </p>
            </div>
            <Link
              href="/medicines"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border border-[#E7EEE9] bg-[#F8FAF8] rounded-xl text-[#173B30] hover:bg-[#E8F3EC] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              Search Inventory
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
