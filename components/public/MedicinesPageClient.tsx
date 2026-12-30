'use client';

import { useState } from 'react';
import MedicineCatalog from './MedicineCatalog';
import { sanitizeHexColor, type PublicPharmacyPayload } from '@/lib/types';

interface MedicinesPageClientProps {
  data: PublicPharmacyPayload;
  initialQuery: string;
  initialCategory: string;
}

export default function MedicinesPageClient({
  data,
  initialQuery,
  initialCategory,
}: MedicinesPageClientProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const primaryColor = sanitizeHexColor(data.settings.primary_color, '#176B50');

  return (
    <MedicineCatalog
      categories={data.categories}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      initialCategory={initialCategory}
      showSellingPrice={data.pharmacy.show_selling_price === 1}
      showStockCount={data.pharmacy.show_stock_count === 1}
      showPtrPtc={data.pharmacy.show_ptr_ptc === 1}
      primaryColor={primaryColor}
      pharmacyName={data.pharmacy.name}
      pharmacyPhone={data.pharmacy.phone}
    />
  );
}
