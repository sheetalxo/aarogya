'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  formatINRFromPaise,
  formatShortDate,
  sanitizeHttpUrl,
  type MedicineCategory,
  type PublicMedicine,
} from '@/lib/types';
import { getCategoryImage } from '@/lib/category-images';

interface MedicineCatalogProps {
  categories: MedicineCategory[];
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  initialCategory?: string;
  showSellingPrice: boolean;
  showStockCount: boolean;
  showPtrPtc: boolean;
  primaryColor: string;
  pharmacyName: string;
  pharmacyPhone: string;
}

export default function MedicineCatalog({
  categories,
  searchQuery,
  onSearchQueryChange,
  initialCategory = 'all',
  showSellingPrice,
  showStockCount,
  showPtrPtc,
  primaryColor,
  pharmacyName,
  pharmacyPhone,
}: MedicineCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'all');
  const [availability, setAvailability] = useState<'all' | 'available' | 'out_of_stock'>('all');
  const [page, setPage] = useState<number>(1);
  const [items, setItems] = useState<PublicMedicine[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [selectedMedicine, setSelectedMedicine] = useState<PublicMedicine | null>(null);
  const [debouncedQ, setDebouncedQ] = useState<string>(searchQuery);

  // Debounce search query changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchQuery);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        q: debouncedQ,
        category: selectedCategory,
        availability,
        page: String(page),
        limit: '12',
      });
      const res = await fetch(`/api/public/medicines?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        items?: PublicMedicine[];
        pagination?: { total: number; totalPages: number };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not load medicines.');
      setItems(data.items ?? []);
      setTotal(data.pagination?.total ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch inventory.');
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, selectedCategory, availability, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMedicines();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadMedicines]);

  const resetFilters = () => {
    onSearchQueryChange('');
    setDebouncedQ('');
    setSelectedCategory('all');
    setAvailability('all');
    setPage(1);
  };

  return (
    <section id="medicines" className="py-10 sm:py-16 px-3.5 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-6 mb-6 sm:mb-10">
          <div>
            <p className="text-xs sm:text-[13px] font-medium text-[#5C7068] mb-1.5 sm:mb-2">
              Medicine Inventory · Live availability check
            </p>
            <h1 className="text-2xl sm:text-3xl md:text-[40px] font-semibold tracking-tight text-[#173B30] text-balance">
              Search Medicines
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#5C7068] tabular-nums">
            Showing {items.length} of {total} listed formulations
          </p>
        </div>

        {/* Search & Availability Controls */}
        <div className="flex flex-col lg:flex-row gap-2.5 sm:gap-3 mb-4 sm:mb-6">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#5C7068] absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search medicine, brand, salt, manufacturer..."
              aria-label="Search medicines"
              className="w-full h-11 sm:h-12 pl-10 sm:pl-11 pr-9 bg-white border border-[#E7EEE9] rounded-xl text-[14px] sm:text-[15px] text-[#173B30] placeholder:text-[#71847C] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/25 focus:border-[var(--brand-primary)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#5C7068] hover:text-[#173B30]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter by availability"
            className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center p-1 bg-white border border-[#E7EEE9] rounded-xl shrink-0 self-start lg:self-auto"
          >
            {(
              [
                { id: 'all', label: 'All Status' },
                { id: 'available', label: 'In Stock' },
                { id: 'out_of_stock', label: 'Out of Stock' },
              ] as const
            ).map((opt) => {
              const active = availability === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAvailability(opt.id);
                    setPage(1);
                  }}
                  style={active ? { backgroundColor: primaryColor } : undefined}
                  className={`px-2 sm:px-3.5 py-2 text-[11.5px] sm:text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors text-center ${
                    active ? 'text-white' : 'text-[#5C7068] hover:text-[#173B30]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Medicine categories"
          className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 mb-5 sm:mb-8 -mx-3.5 px-3.5 sm:mx-0 sm:px-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => {
              setSelectedCategory('all');
              setPage(1);
            }}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#E8F3EC] text-[#173B30] border-[#176B50]/25'
                : 'bg-white text-[#5C7068] border-[#E7EEE9] hover:text-[#173B30] hover:border-[#C9D8CE]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  setPage(1);
                }}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#E8F3EC] text-[#173B30] border-[#176B50]/25'
                    : 'bg-white text-[#5C7068] border-[#E7EEE9] hover:text-[#173B30] hover:border-[#C9D8CE]'
                }`}
              >
                {cat.name}
                {typeof cat.medicine_count === 'number' && (
                  <span className="ml-1.5 sm:ml-2 text-[11px] sm:text-xs text-[#5C7068] tabular-nums">{cat.medicine_count}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* States: Error / Loading / Empty / Grid */}
        {error ? (
          <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
            <AlertCircle className="w-6 h-6 text-red-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-[#173B30] mb-1">Could not load medicine list</p>
            <p className="text-sm text-[#5C7068] mb-5">{error}</p>
            <button
              type="button"
              onClick={() => void loadMedicines()}
              className="px-4 py-2 text-sm font-medium text-white rounded-lg"
              style={{ backgroundColor: primaryColor }}
            >
              Try Again
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="bg-white border border-[#E7EEE9] rounded-xl overflow-hidden animate-pulse flex flex-col justify-between"
              >
                <div className="aspect-[16/10] w-full bg-[#E8F3EC]" />
                <div className="p-3 sm:p-5 space-y-2.5">
                  <div className="h-2.5 w-16 sm:w-28 bg-[#E8F3EC] rounded" />
                  <div className="h-4 w-4/5 bg-[#E7EEE9] rounded" />
                  <div className="h-3 w-full bg-[#F2F6F3] rounded" />
                  <div className="pt-3 border-t border-[#E7EEE9] flex flex-col sm:flex-row sm:justify-between gap-1.5">
                    <div className="h-4 w-16 sm:w-20 bg-[#E7EEE9] rounded" />
                    <div className="h-3 w-14 sm:w-16 bg-[#E8F3EC] rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-[#E7EEE9] rounded-xl p-8 sm:p-12 text-center">
            <Search className="w-7 h-7 text-[#71847C] mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-[#173B30] mb-2">No matching medicines found</h3>
            <p className="text-sm text-[#5C7068] max-w-md mx-auto mb-6">
              Try searching with a generic salt name (for example, Paracetamol or Pantoprazole), or clear active category filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E7EEE9] text-[#173B30] hover:bg-[#E8F3EC] transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
            {items.map((med) => {
              const inStock = med.is_available === 1;
              const cardImage = sanitizeHttpUrl(med.image_url) || getCategoryImage(null, med.category_name);
              const isCustomImage = Boolean(sanitizeHttpUrl(med.image_url));
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => setSelectedMedicine(med)}
                  className="group text-left bg-white border border-[#E7EEE9] rounded-xl overflow-hidden flex flex-col justify-between h-full hover:border-[#176B50]/40 hover:shadow-[0_8px_24px_-12px_rgba(23,59,48,0.12)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] min-w-0"
                >
                  <div className="w-full min-w-0">
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#F3F7F4] border-b border-[#E7EEE9]">
                      <img
                        src={cardImage}
                        alt={med.name}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full group-hover:scale-[1.03] transition-transform duration-300 ${
                          isCustomImage ? 'object-contain p-2 bg-white' : 'object-cover'
                        }`}
                      />
                    </div>
                    <div className="p-3 sm:p-5 pb-0 sm:pb-0">
                      {/* Zero-pill quiet metadata line */}
                      <p className="text-[10.5px] sm:text-xs text-[#5C7068] mb-1 sm:mb-2 flex items-center gap-1 sm:gap-1.5 truncate">
                        <span className="truncate">{med.category_name || 'General'}</span>
                        <span aria-hidden="true" className="hidden sm:inline">·</span>
                        <span className="hidden sm:inline shrink-0">{med.prescription_type}</span>
                      </p>

                      <h3 className="text-[13.5px] sm:text-[17px] font-semibold text-[#173B30] leading-snug line-clamp-2 mb-1">
                        {med.name}
                      </h3>
                      <p className="text-[11px] sm:text-sm text-[#5C7068] line-clamp-1 mb-2 sm:mb-3">
                        {med.generic_name || med.composition || med.brand_name || 'Standard formulation'}
                      </p>

                      {/* Compact pack info on mobile, full 2-col metadata on sm+ */}
                      <p className="sm:hidden text-[10.5px] text-[#71847C] truncate mb-2.5">
                        {med.pack_size || med.strength || med.manufacturer || '—'}
                      </p>
                      <dl className="hidden sm:grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs mb-4">
                        <div>
                          <dt className="text-[#71847C]">Manufacturer</dt>
                          <dd className="text-[#173B30] font-medium truncate">{med.manufacturer || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-[#71847C]">Pack Size</dt>
                          <dd className="text-[#173B30] font-medium truncate">{med.pack_size || med.strength || '—'}</dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  <div className="mx-3 mb-3 sm:mx-5 sm:mb-5 pt-2.5 sm:pt-4 border-t border-[#E7EEE9] flex flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-3">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
                        <span className="text-[15px] sm:text-lg font-semibold font-mono tabular-nums text-[#173B30]">
                          {formatINRFromPaise(
                            showSellingPrice && med.selling_price_paise !== null
                              ? med.selling_price_paise
                              : med.mrp_paise
                          )}
                        </span>
                        {showSellingPrice &&
                          med.selling_price_paise !== null &&
                          med.selling_price_paise < med.mrp_paise && (
                            <span className="text-[10.5px] sm:text-xs font-mono tabular-nums text-[#71847C] line-through">
                              {formatINRFromPaise(med.mrp_paise)}
                            </span>
                          )}
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-[#71847C] tabular-nums truncate">
                        <span className="sm:hidden">
                          {showSellingPrice && med.selling_price_paise !== null ? 'Store price' : 'MRP incl. tax'}
                        </span>
                        <span className="hidden sm:inline">
                          {showSellingPrice && med.selling_price_paise !== null
                            ? 'Store price · MRP incl. taxes'
                            : 'MRP incl. of all taxes'}
                        </span>
                      </p>
                      {showPtrPtc && (med.ptr_paise != null || med.ptc_paise != null) && (
                        <p className="hidden sm:block text-[11px] font-mono tabular-nums text-[#5C7068] mt-1">
                          PTR {formatINRFromPaise(med.ptr_paise)} · PTC {formatINRFromPaise(med.ptc_paise)}
                        </p>
                      )}
                    </div>

                    <div className="sm:text-right shrink-0">
                      {inStock ? (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium whitespace-nowrap"
                          style={{ color: primaryColor }}
                        >
                          <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                          Available
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium text-[#71847C] whitespace-nowrap">
                          <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                          Out of stock
                        </span>
                      )}
                      {showStockCount && typeof med.stock_quantity === 'number' && (
                        <p className="text-[10px] sm:text-[11px] text-[#71847C] tabular-nums mt-0.5">
                          {med.stock_quantity} units
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="mt-10 flex items-center justify-between gap-4 border-t border-[#E7EEE9] pt-6">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-[#E7EEE9] rounded-lg text-[#173B30] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#E8F3EC] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <span className="text-sm text-[#5C7068] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-[#E7EEE9] rounded-lg text-[#173B30] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#E8F3EC] transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Medicine Detail Modal */}
      <AnimatePresence>
        {selectedMedicine && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSelectedMedicine(null)}
            className="fixed inset-0 z-50 bg-[#173B30]/40 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="med-detail-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E7EEE9] rounded-2xl max-w-xl w-full p-5 sm:p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs text-[#5C7068] mb-1.5">
                    {selectedMedicine.category_name || 'General'} · {selectedMedicine.prescription_type}
                  </p>
                  <h3 id="med-detail-title" className="text-xl sm:text-2xl font-semibold text-[#173B30]">
                    {selectedMedicine.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMedicine(null)}
                  aria-label="Close medicine details"
                  className="p-2 rounded-lg text-[#5C7068] hover:text-[#173B30] hover:bg-[#F8FAF8]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-5 rounded-xl overflow-hidden border border-[#E7EEE9] aspect-[16/9] bg-[#F3F7F4]">
                <img
                  src={sanitizeHttpUrl(selectedMedicine.image_url) || getCategoryImage(null, selectedMedicine.category_name)}
                  alt={selectedMedicine.name}
                  referrerPolicy="no-referrer"
                  className={
                    sanitizeHttpUrl(selectedMedicine.image_url)
                      ? 'w-full h-full object-contain p-4 bg-white'
                      : 'w-full h-full object-cover'
                  }
                />
              </div>

              <dl className="divide-y divide-[#E7EEE9] border-y border-[#E7EEE9] text-sm mb-6">
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                  <dt className="text-xs sm:text-sm text-[#5C7068]">Brand Name</dt>
                  <dd className="sm:col-span-2 font-medium text-[#173B30]">{selectedMedicine.brand_name || '—'}</dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                  <dt className="text-xs sm:text-sm text-[#5C7068]">Generic Name</dt>
                  <dd className="sm:col-span-2 font-medium text-[#173B30]">{selectedMedicine.generic_name || '—'}</dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                  <dt className="text-xs sm:text-sm text-[#5C7068]">Salt / Composition</dt>
                  <dd className="sm:col-span-2 text-[#173B30]">{selectedMedicine.composition || '—'}</dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                  <dt className="text-xs sm:text-sm text-[#5C7068]">Manufacturer</dt>
                  <dd className="sm:col-span-2 text-[#173B30]">{selectedMedicine.manufacturer || '—'}</dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                  <dt className="text-xs sm:text-sm text-[#5C7068]">Strength & Pack</dt>
                  <dd className="sm:col-span-2 text-[#173B30]">
                    {[selectedMedicine.strength, selectedMedicine.pack_size].filter(Boolean).join(' · ') || '—'}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-3 gap-4">
                  <dt className="text-[#5C7068]">MRP</dt>
                  <dd className="col-span-2 font-mono tabular-nums font-medium text-[#173B30]">
                    {formatINRFromPaise(selectedMedicine.mrp_paise)}
                  </dd>
                </div>
                {showSellingPrice && selectedMedicine.selling_price_paise !== null && (
                  <div className="py-3 grid grid-cols-3 gap-4">
                    <dt className="text-[#5C7068]">Selling Price</dt>
                    <dd className="col-span-2 font-mono tabular-nums font-semibold text-[#173B30]">
                      {formatINRFromPaise(selectedMedicine.selling_price_paise)}
                    </dd>
                  </div>
                )}
                {showPtrPtc && (
                  <div className="py-3 grid grid-cols-3 gap-4">
                    <dt className="text-[#5C7068]">PTR / PTC</dt>
                    <dd className="col-span-2 font-mono tabular-nums text-[#173B30]">
                      {formatINRFromPaise(selectedMedicine.ptr_paise)} / {formatINRFromPaise(selectedMedicine.ptc_paise)}
                    </dd>
                  </div>
                )}
                <div className="py-3 grid grid-cols-3 gap-4">
                  <dt className="text-[#5C7068]">Availability</dt>
                  <dd className="col-span-2 flex items-center gap-2 font-medium">
                    {selectedMedicine.is_available === 1 ? (
                      <span className="inline-flex items-center gap-1.5" style={{ color: primaryColor }}>
                        <CheckCircle2 className="w-4 h-4" />
                        Available at counter
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[#71847C]">
                        <AlertCircle className="w-4 h-4" />
                        Currently out of stock
                      </span>
                    )}
                    {showStockCount && typeof selectedMedicine.stock_quantity === 'number' && (
                      <span className="text-xs text-[#5C7068] tabular-nums">
                        ({selectedMedicine.stock_quantity} units)
                      </span>
                    )}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-3 gap-4">
                  <dt className="text-[#5C7068]">Last Synced</dt>
                  <dd className="col-span-2 text-[#5C7068] tabular-nums">
                    {formatShortDate(selectedMedicine.updated_at)}
                  </dd>
                </div>
              </dl>

              <p className="text-xs leading-relaxed text-[#5C7068] bg-[#F8FAF8] border border-[#E7EEE9] rounded-xl p-4 mb-5">
                <strong>In-store dispensing only:</strong> {pharmacyName} does not sell or deliver medicines online.
                {selectedMedicine.prescription_type.startsWith('Schedule')
                  ? ` ${selectedMedicine.prescription_type} medicines require a valid physical prescription from a registered medical practitioner.`
                  : ' Please confirm batch, expiry, and suitability with the registered pharmacist at the counter.'}
                {pharmacyPhone ? ` Call ${pharmacyPhone} to confirm before visiting.` : ''}
              </p>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedMedicine(null)}
                  className="px-5 py-2.5 text-sm font-medium text-white rounded-lg"
                  style={{ backgroundColor: primaryColor }}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
