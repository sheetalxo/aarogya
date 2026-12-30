'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  formatShortDate,
  sanitizeHexColor,
  sanitizeHttpUrl,
  type PublicPharmacyPayload,
} from '@/lib/types';
import { getCategoryImage } from '@/lib/category-images';

interface PublicStorefrontProps {
  data: PublicPharmacyPayload;
}

export default function PublicStorefront({ data }: PublicStorefrontProps) {
  const router = useRouter();
  const { pharmacy, settings, trustItems, pharmacists, categories, stats } = data;
  const [heroSearch, setHeroSearch] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const primaryColor = sanitizeHexColor(settings.primary_color, '#176B50');
  const heroImageUrl = sanitizeHttpUrl(settings.hero_image_url) || '/images/hero-pharmacy.jpg';
  const primaryPharmacist = pharmacists[0];

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    if (q) {
      router.push(`/medicines?q=${encodeURIComponent(q)}`);
    } else {
      router.push('/medicines');
    }
  };

  const fullAddress = [
    pharmacy.address_line1,
    pharmacy.address_line2,
    pharmacy.city,
    pharmacy.state,
    pharmacy.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  const trustStatusText = (req: string): string => {
    switch (req) {
      case 'licence':
        return pharmacy.drug_licence_number || 'Verified licence on file';
      case 'address':
        return [pharmacy.city, pharmacy.state].filter(Boolean).join(', ') || 'Published premises';
      case 'pharmacist':
        return primaryPharmacist?.registration_number
          ? `Reg. ${primaryPharmacist.registration_number}`
          : 'Qualified supervision';
      case 'inventory':
        return `Updated ${formatShortDate(stats.lastUpdated)}`;
      default:
        return 'Available at counter';
    }
  };

  return (
    <>
      {/* Full-Width Background Image Hero Banner */}
      <section className="relative w-full overflow-hidden min-h-[430px] sm:min-h-[490px] lg:min-h-[540px] flex items-center bg-[#123027]">
        {/* Full-bleed background image */}
        {!heroImgFailed ? (
          <img
            src={heroImageUrl}
            alt={`${pharmacy.name} interior`}
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, #102B23 0%, ${primaryColor} 100%)`,
            }}
            aria-hidden="true"
          />
        )}

        {/* Readable gradient overlays keeping pharmacy photo visible */}
        <div
          className="absolute inset-0 bg-[#0D241D]/60 md:bg-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0D241D]/92 via-[#0D241D]/78 to-[#0D241D]/30"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0D241D]/45 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 md:py-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            <p className="text-xs sm:text-[13px] font-medium text-white/80 mb-3 sm:mb-4 tracking-wide">
              {[pharmacy.city, pharmacy.state].filter(Boolean).join(', ')} · Licensed Medical Store
            </p>

            <h1 className="text-[clamp(2rem,5vw,3.9rem)] font-semibold tracking-tight leading-[1.08] text-white text-balance mb-3 sm:mb-5 drop-shadow-sm">
              {settings.hero_heading || 'Your Health. Our Priority.'}
            </h1>

            <p className="text-[14.5px] sm:text-[17px] md:text-[18px] leading-relaxed text-white/85 max-w-xl mb-6 sm:mb-8">
              {settings.hero_subheading ||
                'Find your medicines, check availability and access trusted pharmacy information — all in one place.'}
            </p>

            {/* Prominent Hero Medicine Search routing to /medicines */}
            <form onSubmit={handleHeroSearch} className="max-w-xl mb-5 sm:mb-6">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#5C7068] absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search Dolo 650, Paracetamol, Cipla..."
                    aria-label="Search medicine inventory"
                    className="w-full h-11 sm:h-12 pl-10 sm:pl-11 pr-4 bg-white border border-white/80 rounded-xl text-[14px] sm:text-[15px] text-[#173B30] placeholder:text-[#71847C] shadow-lg focus:outline-none focus:ring-2 focus:ring-white/60 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 sm:h-12 px-5 sm:px-6 text-sm font-semibold text-white rounded-xl inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 shadow-lg border border-white/20"
                  style={{ backgroundColor: primaryColor }}
                >
                  {settings.hero_cta_label || 'Explore Medicines'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-[13px] text-white/80 tabular-nums">
              <span>{stats.totalActive} listed medicines</span>
              <span aria-hidden="true" className="opacity-60">·</span>
              <span>{stats.availableCount} in stock</span>
              <span aria-hidden="true" className="opacity-60">·</span>
              <span>In-store dispensing only</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Trust Information Strip (2x2 compact grid on mobile) */}
      <section className="bg-white border-y border-[#E7EEE9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-5 sm:gap-6 lg:gap-8 lg:divide-x lg:divide-[#E7EEE9]">
            {trustItems.slice(0, 4).map((item, idx) => (
              <div key={item.id} className={idx > 0 ? 'lg:pl-8' : ''}>
                <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 mb-1 sm:mb-1.5">
                  <CheckCircle2
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 mt-0.5 sm:mt-0"
                    style={{ color: primaryColor }}
                    aria-hidden="true"
                  />
                  <h3 className="text-[12.5px] sm:text-sm font-semibold text-[#173B30] leading-snug">
                    {item.label}
                  </h3>
                </div>
                <p className="text-[11px] sm:text-xs text-[#5C7068] leading-relaxed mb-1 line-clamp-2 sm:line-clamp-none">
                  {item.description}
                </p>
                <p
                  className="text-[11px] sm:text-xs font-medium font-mono tabular-nums truncate"
                  style={{ color: primaryColor }}
                >
                  {trustStatusText(item.requirement)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Browse by Category (2 boxes per row on mobile) */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 border-b border-[#E7EEE9]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-10">
            <div>
              <p className="text-xs sm:text-[13px] font-medium text-[#5C7068] mb-1.5 sm:mb-2">
                Organized Inventory · Direct availability check
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#173B30]">
                Browse by Category
              </h2>
            </div>
            <Link
              href="/medicines"
              className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto"
              style={{ color: primaryColor }}
            >
              View All Medicines
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/medicines?category=${encodeURIComponent(cat.slug)}`}
                className="group bg-white border border-[#E7EEE9] rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#176B50]/40 hover:shadow-[0_8px_24px_-12px_rgba(23,59,48,0.12)] transition-all duration-200"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#E8F3EC]">
                    <img
                      src={getCategoryImage(cat.slug, cat.name)}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3 sm:p-5 pb-0 sm:pb-0">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3 mb-1 sm:mb-1.5">
                      <h3 className="text-[14px] sm:text-lg font-semibold text-[#173B30] leading-snug truncate">
                        {cat.name}
                      </h3>
                      {typeof cat.medicine_count === 'number' && (
                        <span className="text-[11px] sm:text-xs font-mono tabular-nums text-[#5C7068] shrink-0">
                          {cat.medicine_count} items
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-sm text-[#5C7068] leading-relaxed line-clamp-2 mb-2.5 sm:mb-4">
                      {cat.description || 'Browse available formulations in this category.'}
                    </p>
                  </div>
                </div>
                <div className="px-3 pb-3 sm:px-5 sm:pb-5">
                  <span
                    className="inline-flex items-center gap-1 text-[11.5px] sm:text-xs font-semibold group-hover:translate-x-0.5 transition-transform"
                    style={{ color: primaryColor }}
                  >
                    Check Stock
                    <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Visual Storytelling Section: Care Behind Every Counter */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-[#F8FAF8] border-b border-[#E7EEE9]">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-7 sm:mb-10">
            <p className="text-xs sm:text-[13px] font-medium text-[#5C7068] mb-1.5 sm:mb-2">
              Inside {pharmacy.name} · How We Serve You
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#173B30] mb-2">
              Care Behind Every Counter
            </h2>
            <p className="text-sm sm:text-[15px] text-[#5C7068] leading-relaxed">
              From genuine distributor sourcing and shelf checks to personal guidance at the dispensing counter — built for neighborhood trust.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {[
              {
                img: '/images/story-quality.jpg',
                alt: 'Pharmacist inspecting medicine stock on organized shelves',
                step: '01 · Authentic Stock',
                title: 'Batch & Expiry Checked',
                desc: 'Every batch is sourced from authorized distributors and checked on clean, organized shelves before dispensing.',
              },
              {
                img: '/images/story-counter.jpg',
                alt: 'Pharmacist handing medicines personally to a customer at the counter',
                step: '02 · Personal Guidance',
                title: 'In-Person Counter Care',
                desc: 'Registered pharmacist supervision ensures clear dosage guidance and prescription checks before handover.',
              },
              {
                img: '/images/dispensing-care.jpg',
                alt: 'Prepared pharmacy essentials on stone dispensing counter',
                step: '03 · Zero Guesswork',
                title: 'Check Online, Collect In Store',
                desc: 'Look up availability, salt composition, and MRP online before visiting our store counter.',
              },
            ].map((story) => (
              <div
                key={story.step}
                className="bg-white border border-[#E7EEE9] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#E8F3EC]">
                  <img
                    src={story.img}
                    alt={story.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="p-4 sm:p-6">
                  <p
                    className="text-[11px] font-mono font-medium mb-1.5"
                    style={{ color: primaryColor }}
                  >
                    {story.step}
                  </p>
                  <h3 className="text-base sm:text-lg font-semibold text-[#173B30] mb-1.5">
                    {story.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5C7068] leading-relaxed">
                    {story.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Credentials & Store Highlights Split */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8">
          {/* Pharmacy Licence Summary */}
          <Link
            href="/licence"
            className="lg:col-span-6 group bg-[#F8FAF8] border border-[#E7EEE9] rounded-2xl p-5 sm:p-8 flex flex-col justify-between hover:border-[#176B50]/40 transition-colors"
          >
            <div>
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 mb-3 sm:mb-4" style={{ color: primaryColor }} />
              <h2 className="text-xl sm:text-2xl font-semibold text-[#173B30] mb-2">
                Licensed Premises & Disclosures
              </h2>
              <p className="text-sm text-[#5C7068] leading-relaxed mb-5 sm:mb-6">
                View our drug licence details, licence holder information, and registered dispensing address.
              </p>
              <dl className="divide-y divide-[#E7EEE9] border-t border-[#E7EEE9] text-sm mb-5 sm:mb-6">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#5C7068] shrink-0">Drug Licence</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#173B30] text-right truncate">
                    {pharmacy.drug_licence_number}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#5C7068] shrink-0">Licence Type</dt>
                  <dd className="text-[#173B30] text-right">{pharmacy.licence_type}</dd>
                </div>
              </dl>
            </div>
            <span
              className="inline-flex items-center gap-1.5 text-sm font-semibold group-hover:translate-x-0.5 transition-transform"
              style={{ color: primaryColor }}
            >
              View Full Licence Details
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          {/* Pharmacist Summary */}
          <Link
            href="/pharmacist"
            className="lg:col-span-6 group bg-[#F8FAF8] border border-[#E7EEE9] rounded-2xl p-5 sm:p-8 flex flex-col justify-between hover:border-[#176B50]/40 transition-colors"
          >
            <div>
              {primaryPharmacist ? (
                <div className="flex items-start gap-4 sm:gap-5 mb-5 sm:mb-6">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#E7EEE9] bg-white shrink-0">
                    {sanitizeHttpUrl(primaryPharmacist.photo_url) ? (
                      <img
                        src={sanitizeHttpUrl(primaryPharmacist.photo_url)}
                        alt={primaryPharmacist.full_name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#71847C]">
                        <UserCheck className="w-6 h-6 sm:w-7 sm:h-7" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#5C7068] mb-1">Registered Pharmacist</p>
                    <h2 className="text-xl sm:text-2xl font-semibold text-[#173B30] leading-snug">
                      {primaryPharmacist.full_name}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5C7068] mt-1">{primaryPharmacist.qualification}</p>
                  </div>
                </div>
              ) : (
                <div className="mb-5 sm:mb-6">
                  <UserCheck className="w-5 h-5 sm:w-6 sm:h-6 mb-3 sm:mb-4" style={{ color: primaryColor }} />
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#173B30] mb-2">
                    Qualified Pharmacist Supervision
                  </h2>
                </div>
              )}

              {primaryPharmacist && (
                <dl className="divide-y divide-[#E7EEE9] border-t border-[#E7EEE9] text-sm mb-5 sm:mb-6">
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#5C7068] shrink-0">Registration No.</dt>
                    <dd className="font-mono tabular-nums font-medium text-[#173B30] text-right">
                      {primaryPharmacist.registration_number}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#5C7068] shrink-0">Council</dt>
                    <dd className="text-[#173B30] text-right">
                      {primaryPharmacist.registration_authority}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
            <span
              className="inline-flex items-center gap-1.5 text-sm font-semibold group-hover:translate-x-0.5 transition-transform"
              style={{ color: primaryColor }}
            >
              Meet Our Pharmacist
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </div>

        {/* Visit Counter Exterior Visual Banner */}
        <div className="max-w-7xl mx-auto mt-8 sm:mt-12 rounded-2xl overflow-hidden border border-[#E7EEE9] bg-[#F8FAF8] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:min-h-[260px] overflow-hidden bg-[#E8F3EC]">
            <img
              src="/images/store-exterior.jpg"
              alt={`${pharmacy.name} storefront exterior`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="lg:col-span-6 p-5 sm:p-8 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#5C7068] mb-1.5">Visit Our Store</p>
            <h3 className="text-xl sm:text-2xl font-semibold text-[#173B30] mb-3">
              {pharmacy.name}
            </h3>
            <div className="space-y-2.5 text-sm text-[#5C7068] mb-5">
              <p className="inline-flex items-start gap-2">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: primaryColor }} />
                <span>{fullAddress}</span>
              </p>
              {pharmacy.phone && (
                <p className="flex items-center gap-2 tabular-nums">
                  <Phone className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
                  <span>{pharmacy.phone}</span>
                </p>
              )}
              {pharmacy.opening_hours && (
                <p className="text-xs text-[#5C7068]">{pharmacy.opening_hours}</p>
              )}
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 self-start"
              style={{ backgroundColor: primaryColor }}
            >
              Hours & Directions
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
