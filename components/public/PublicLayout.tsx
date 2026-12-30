'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Home, Phone, Pill, ShieldCheck, UserCheck } from 'lucide-react';
import {
  sanitizeHexColor,
  sanitizeHttpUrl,
  type PublicPharmacyPayload,
} from '@/lib/types';

interface PublicLayoutProps {
  data: PublicPharmacyPayload;
  children: React.ReactNode;
}

const NAV_LINKS = [
  { href: '/', label: 'Home', mobileLabel: 'Home', icon: Home },
  { href: '/medicines', label: 'Medicines', mobileLabel: 'Medicines', icon: Pill },
  { href: '/licence', label: 'Licence Info', mobileLabel: 'Licence', icon: ShieldCheck },
  { href: '/pharmacist', label: 'Pharmacist', mobileLabel: 'Pharmacist', icon: UserCheck },
];

export default function PublicLayout({ data, children }: PublicLayoutProps) {
  const { pharmacy, settings } = data;
  const pathname = usePathname();
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const primaryColor = sanitizeHexColor(settings.primary_color, '#176B50');
  const secondaryColor = sanitizeHexColor(settings.secondary_color, '#E8F3EC');
  const logoUrl = sanitizeHttpUrl(pharmacy.logo_url);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <div
      style={
        {
          '--brand-primary': primaryColor,
          '--brand-secondary': secondaryColor,
        } as React.CSSProperties
      }
      className="min-h-screen bg-[#F8FAF8] text-[#173B30] flex flex-col"
    >
      {/* Top Navigation Bar (Always-visible polished top nav on mobile & desktop) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E7EEE9] shadow-[0_1px_12px_rgba(23,59,48,0.04)] shrink-0">
        {/* Desktop single-row 3-zone header & Mobile top brand/CTA row */}
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-[56px] md:h-[68px] flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Single-line brand mark */}
          <Link
            href="/"
            className="flex items-center gap-2 text-[15.5px] sm:text-[17px] font-semibold tracking-tight text-[#173B30] whitespace-nowrap shrink-0 min-w-0"
          >
            {logoUrl && !logoImgFailed ? (
              <img
                src={logoUrl}
                alt={pharmacy.name}
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover shrink-0 shadow-sm"
              />
            ) : (
              <span
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm"
                style={{ backgroundColor: primaryColor }}
                aria-hidden="true"
              >
                +
              </span>
            )}
            <span className="truncate max-w-[185px] sm:max-w-[260px]">{pharmacy.name}</span>
          </Link>

          {/* Zone 2: Desktop single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C7068]">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[#173B30] font-semibold'
                      : 'text-[#5C7068] hover:text-[#173B30]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Primary customer action (always visible on mobile & desktop) */}
          <div className="flex items-center shrink-0">
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-[11.5px] sm:text-xs font-semibold text-white rounded-lg shadow-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Contact</span>
              <span className="hidden sm:inline">Contact Store</span>
            </Link>
          </div>
        </div>

        {/* Mobile Polished 4-Column Segmented Top Navigation */}
        <nav aria-label="Primary navigation" className="md:hidden px-3 pb-2.5">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F2F6F3] border border-[#E7EEE9]">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg transition-all duration-150 ${
                    active
                      ? 'bg-white text-[#173B30] shadow-[0_1px_4px_rgba(23,59,48,0.08)] border border-[#E7EEE9]/80'
                      : 'text-[#5C7068] border border-transparent hover:text-[#173B30]'
                  }`}
                >
                  <Icon
                    className="w-3.5 h-3.5 shrink-0"
                    style={active ? { color: primaryColor } : undefined}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-[10.5px] leading-tight tracking-tight truncate max-w-full ${
                      active ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {link.mobileLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Production Footer */}
      <footer className="bg-white border-t border-[#E7EEE9] px-4 sm:px-6 py-10 sm:py-12 shrink-0">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-8 pb-8 border-b border-[#E7EEE9]">
            <div className="col-span-2 md:col-span-6">
              <p className="text-base font-semibold text-[#173B30] mb-2">{pharmacy.name}</p>
              <p className="text-sm text-[#5C7068] leading-relaxed max-w-md mb-3">
                {settings.footer_text ||
                  'Informational medicine inventory portal. No online medicine sales or delivery.'}
              </p>
              {pharmacy.drug_licence_number && (
                <p className="text-xs font-mono tabular-nums text-[#5C7068]">
                  Drug Licence: {pharmacy.drug_licence_number}
                </p>
              )}
            </div>
            <div className="col-span-1 md:col-span-3 space-y-2 text-sm">
              <p className="font-semibold text-[#173B30] mb-2">Pages</p>
              <Link href="/" className="block text-[#5C7068] hover:text-[#173B30]">
                Home
              </Link>
              <Link href="/medicines" className="block text-[#5C7068] hover:text-[#173B30]">
                Search Medicines
              </Link>
              <Link href="/licence" className="block text-[#5C7068] hover:text-[#173B30]">
                Licence Details
              </Link>
              <Link href="/pharmacist" className="block text-[#5C7068] hover:text-[#173B30]">
                Pharmacist
              </Link>
            </div>
            <div className="col-span-1 md:col-span-3 space-y-2 text-sm">
              <p className="font-semibold text-[#173B30] mb-2">Store & Policies</p>
              <Link href="/contact" className="block text-[#5C7068] hover:text-[#173B30]">
                Contact & Hours
              </Link>
              <Link href="/privacy" className="block text-[#5C7068] hover:text-[#173B30]">
                Privacy Policy
              </Link>
              <Link href="/terms" className="block text-[#5C7068] hover:text-[#173B30]">
                Terms & Conditions
              </Link>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#71847C]">
            <p>© {new Date().getFullYear()} {pharmacy.name}. All rights reserved.</p>
            <p>
              {[pharmacy.city, pharmacy.state].filter(Boolean).join(', ')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
