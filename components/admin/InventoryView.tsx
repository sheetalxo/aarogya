'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import {
  formatINRFromPaise,
  type AdminMedicine,
  type MedicineCategory,
  type PrescriptionType,
} from '@/lib/types';

interface MedicineFormState {
  id?: string;
  name: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  manufacturer: string;
  strength: string;
  pack_size: string;
  category_id: string;
  mrp_rupees: string;
  selling_price_rupees: string;
  ptr_rupees: string;
  ptc_rupees: string;
  stock_quantity: string;
  prescription_type: PrescriptionType;
  sku_code: string;
  batch_number: string;
  expiry_date: string;
  is_active: boolean;
}

const EMPTY_FORM: MedicineFormState = {
  name: '',
  brand_name: '',
  generic_name: '',
  composition: '',
  manufacturer: '',
  strength: '',
  pack_size: '',
  category_id: '',
  mrp_rupees: '',
  selling_price_rupees: '',
  ptr_rupees: '',
  ptc_rupees: '',
  stock_quantity: '0',
  prescription_type: 'OTC',
  sku_code: '',
  batch_number: '',
  expiry_date: '',
  is_active: true,
};

function rupeesToPaise(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export default function InventoryView({ onToast }: { onToast: (msg: string) => void }) {
  const [items, setItems] = useState<AdminMedicine[]>([]);
  const [categories, setCategories] = useState<MedicineCategory[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<MedicineFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        status: statusFilter,
        category_id: categoryFilter,
        page: String(page),
        limit: '15',
      });
      const res = await apiFetch(`/api/admin/medicines?${params.toString()}`);
      const json = (await res.json()) as {
        items?: AdminMedicine[];
        pagination?: { total: number; totalPages: number };
      };
      setItems(json.items ?? []);
      setTotal(json.pagination?.total ?? 0);
      setTotalPages(json.pagination?.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, categoryFilter, page]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await apiFetch('/api/admin/categories');
      if (res.ok && active) {
        const json = (await res.json()) as { items?: MedicineCategory[] };
        setCategories(json.items ?? []);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadItems(), 200);
    return () => window.clearTimeout(t);
  }, [loadItems]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = async (med: AdminMedicine) => {
    setFormError('');
    let batchNumber = '';
    let expiryDate = med.nearest_expiry || '';
    const detailRes = await apiFetch(`/api/admin/medicines/${med.id}`);
    if (detailRes.ok) {
      const detail = (await detailRes.json()) as {
        batches?: Array<{ batch_number: string; expiry_date: string }>;
      };
      if (detail.batches?.[0]) {
        batchNumber = detail.batches[0].batch_number || '';
        expiryDate = detail.batches[0].expiry_date || '';
      }
    }
    setForm({
      id: med.id,
      name: med.name,
      brand_name: med.brand_name || '',
      generic_name: med.generic_name || '',
      composition: med.composition || '',
      manufacturer: med.manufacturer || '',
      strength: med.strength || '',
      pack_size: med.pack_size || '',
      category_id: med.category_id || '',
      mrp_rupees: (med.mrp_paise / 100).toFixed(2),
      selling_price_rupees: med.selling_price_paise != null ? (med.selling_price_paise / 100).toFixed(2) : '',
      ptr_rupees: med.ptr_paise != null ? (med.ptr_paise / 100).toFixed(2) : '',
      ptc_rupees: med.ptc_paise != null ? (med.ptc_paise / 100).toFixed(2) : '',
      stock_quantity: String(med.stock_quantity),
      prescription_type: med.prescription_type,
      sku_code: med.sku_code || '',
      batch_number: batchNumber,
      expiry_date: expiryDate,
      is_active: med.is_active === 1,
    });
    setModalOpen(true);
  };

  const saveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Medicine name is required.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      brand_name: form.brand_name.trim(),
      generic_name: form.generic_name.trim(),
      composition: form.composition.trim(),
      manufacturer: form.manufacturer.trim(),
      strength: form.strength.trim(),
      pack_size: form.pack_size.trim(),
      category_id: form.category_id || null,
      mrp_paise: rupeesToPaise(form.mrp_rupees) ?? 0,
      selling_price_paise: rupeesToPaise(form.selling_price_rupees),
      ptr_paise: rupeesToPaise(form.ptr_rupees),
      ptc_paise: rupeesToPaise(form.ptc_rupees),
      stock_quantity: Math.max(0, Number.parseInt(form.stock_quantity || '0', 10) || 0),
      prescription_type: form.prescription_type,
      sku_code: form.sku_code.trim(),
      batch_number: form.batch_number.trim(),
      expiry_date: form.expiry_date.trim(),
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const url = form.id ? `/api/admin/medicines/${form.id}` : '/api/admin/medicines';
      const method = form.id ? 'PATCH' : 'POST';
      const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not save medicine.');
      setModalOpen(false);
      onToast(form.id ? 'Medicine updated.' : 'Medicine added to inventory.');
      void loadItems();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const deactivateItem = async (id: string, name: string) => {
    const res = await apiFetch(`/api/admin/medicines/${id}`, { method: 'DELETE' });
    if (res.ok) {
      onToast(`${name} marked inactive.`);
      void loadItems();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Medicine Inventory</h1>
          <p className="text-sm text-[#5C7068] mt-1 tabular-nums">
            {total} total records · Batch numbers & expiry dates stay private to admin
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#176B50] text-white text-sm font-medium rounded-lg hover:bg-[#135942] self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Medicine
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#71847C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, generic salt, manufacturer, or SKU..."
            className="w-full h-10 pl-10 pr-4 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30] focus:outline-none focus:ring-2 focus:ring-[#176B50]/20"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30]"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30]"
        >
          <option value="all">All Status</option>
          <option value="available">Available</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E7EEE9] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAF8] border-b border-[#E7EEE9] text-xs font-medium text-[#5C7068]">
              <tr>
                <th className="px-5 py-3">Medicine</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">MRP</th>
                <th className="px-4 py-3 text-right">Sell Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3">Nearest Exp.</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EEE9]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={8} className="px-5 py-4">
                      <div className="h-4 bg-[#F2F6F3] rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[#5C7068]">
                    No medicines match your filters.
                  </td>
                </tr>
              ) : (
                items.map((med) => (
                  <tr key={med.id} className="hover:bg-[#F8FAF8]/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#173B30]">{med.name}</p>
                      <p className="text-xs text-[#71847C]">
                        {[med.generic_name, med.manufacturer].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#5C7068] whitespace-nowrap">
                      {med.category_name || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#5C7068]">
                      {formatINRFromPaise(med.mrp_paise)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#173B30]">
                      {formatINRFromPaise(med.selling_price_paise)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-[#173B30]">
                      {med.stock_quantity}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#5C7068] whitespace-nowrap">
                      {med.nearest_expiry || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs font-medium">
                      {med.is_active === 0 ? (
                        <span className="text-[#71847C]">Inactive</span>
                      ) : med.stock_quantity > 0 && med.is_available === 1 ? (
                        <span className="text-[#176B50]">Available</span>
                      ) : (
                        <span className="text-red-700">Out of stock</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void openEdit(med)}
                        aria-label={`Edit ${med.name}`}
                        className="p-1.5 text-[#5C7068] hover:text-[#176B50]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {med.is_active === 1 && (
                        <button
                          type="button"
                          onClick={() => void deactivateItem(med.id, med.name)}
                          aria-label={`Deactivate ${med.name}`}
                          className="p-1.5 text-[#5C7068] hover:text-red-700 ml-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-[#E7EEE9] flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="inline-flex items-center gap-1 text-[#173B30] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>
            <span className="text-xs text-[#5C7068] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 text-[#173B30] disabled:opacity-40"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#173B30]/40 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white border border-[#E7EEE9] rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold text-[#173B30]">
                {form.id ? 'Edit Medicine' : 'Add Medicine'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#5C7068] hover:text-[#173B30]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={saveForm} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#173B30] mb-1">Medicine Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Brand Name</label>
                  <input
                    type="text"
                    value={form.brand_name}
                    onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Generic Name</label>
                  <input
                    type="text"
                    value={form.generic_name}
                    onChange={(e) => setForm({ ...form, generic_name: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#173B30] mb-1">Salt / Composition</label>
                  <input
                    type="text"
                    value={form.composition}
                    onChange={(e) => setForm({ ...form, composition: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Manufacturer</label>
                  <input
                    type="text"
                    value={form.manufacturer}
                    onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Category</label>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg bg-white"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Strength</label>
                  <input
                    type="text"
                    value={form.strength}
                    onChange={(e) => setForm({ ...form, strength: e.target.value })}
                    placeholder="e.g., 650 mg"
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Pack Size</label>
                  <input
                    type="text"
                    value={form.pack_size}
                    onChange={(e) => setForm({ ...form, pack_size: e.target.value })}
                    placeholder="e.g., Strip of 15 tablets"
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.mrp_rupees}
                    onChange={(e) => setForm({ ...form, mrp_rupees: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Selling Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.selling_price_rupees}
                    onChange={(e) => setForm({ ...form, selling_price_rupees: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">PTR (₹, optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.ptr_rupees}
                    onChange={(e) => setForm({ ...form, ptr_rupees: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">PTC (₹, optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.ptc_rupees}
                    onChange={(e) => setForm({ ...form, ptc_rupees: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock_quantity}
                    onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Prescription Type</label>
                  <select
                    value={form.prescription_type}
                    onChange={(e) => setForm({ ...form, prescription_type: e.target.value as PrescriptionType })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg bg-white"
                  >
                    <option value="OTC">OTC</option>
                    <option value="General">General</option>
                    <option value="Schedule H">Schedule H</option>
                    <option value="Schedule H1">Schedule H1</option>
                    <option value="Schedule X">Schedule X</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Batch Number (Admin only)</label>
                  <input
                    type="text"
                    value={form.batch_number}
                    onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">Expiry Date (Admin only)</label>
                  <input
                    type="text"
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    placeholder="YYYY-MM"
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#173B30] mb-1">SKU / Billing Code</label>
                  <input
                    type="text"
                    value={form.sku_code}
                    onChange={(e) => setForm({ ...form, sku_code: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    id="med-active"
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="w-4 h-4 accent-[#176B50]"
                  />
                  <label htmlFor="med-active" className="text-[#173B30]">
                    Active on public catalog
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E7EEE9]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E7EEE9] rounded-lg text-[#5C7068]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold bg-[#176B50] text-white rounded-lg hover:bg-[#135942] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
