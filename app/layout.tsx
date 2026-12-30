import type { Metadata } from 'next';
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AarogyaCare Pharmacy — Medicine Availability & Store Info',
  description:
    'Search medicines, check current availability, view pharmacist registration, and access verified pharmacy information.',
  openGraph: {
    title: 'AarogyaCare Pharmacy — Medicine Availability & Store Info',
    description:
      'Search medicines, check current availability, view pharmacist registration, and access verified pharmacy information.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AarogyaCare Pharmacy — Medicine Availability & Store Info',
    description:
      'Search medicines, check current availability, view pharmacist registration, and access verified pharmacy information.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${ibmPlexMono.variable}`}>
      <body className="font-sans antialiased bg-[#F8FAF8] text-[#173B30] min-h-screen" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
