'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { MedicineCategory } from '@/lib/types';

export default function CategoriesView({ onToast }: { onToast: (msg: string) => void }) {
  const [items, setItems] = useState<MedicineCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/categories');
    if (res.ok) {
      const json = (await res.json()) as { items?: MedicineCategory[] };
      setItems(json.items ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await apiFetch('/api/admin/categories');
      if (res.ok && active) {
        const json = (await res.json()) as { items?: MedicineCategory[] };
        setItems(json.items ?? []);
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        name,
        description,
        sort_order: Number.parseInt(sortOrder, 10) || 10,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || 'Could not add category.');
      return;
    }
    setName('');
    setDescription('');
    setSortOrder('10');
    onToast('Category added.');
    void load();
  };

  const toggleActive = async (cat: MedicineCategory) => {
    const res = await apiFetch('/api/admin/categories', {
      method: 'PATCH',
      body: JSON.stringify({ id: cat.id, is_active: cat.is_active !== 1 }),
    });
    if (res.ok) {
      onToast(`${cat.name} updated.`);
      void load();
    }
  };

  const removeCategory = async (cat: MedicineCategory) => {
    const res = await apiFetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      onToast(`${cat.name} removed.`);
      void load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Categories</h1>
        <p className="text-sm text-[#5C7068] mt-1">
          Organize your medicine catalog into clear customer-friendly sections.
        </p>
      </div>

      <form
        onSubmit={addCategory}
        className="bg-white border border-[#E7EEE9] rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-[#5C7068] mb-1">Category Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Chronic Care"
            className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-5">
          <label className="block text-xs font-medium text-[#5C7068] mb-1">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description for staff & organization"
            className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-1">
          <label className="block text-xs font-medium text-[#5C7068] mb-1">Order</label>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg text-sm font-mono tabular-nums"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full h-10 inline-flex items-center justify-center gap-1.5 bg-[#176B50] text-white text-sm font-medium rounded-lg hover:bg-[#135942]"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
        {error && <p className="md:col-span-12 text-xs text-red-700">{error}</p>}
      </form>

      <div className="bg-white border border-[#E7EEE9] rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F8FAF8] border-b border-[#E7EEE9] text-xs font-medium text-[#5C7068]">
            <tr>
              <th className="px-5 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3 text-right">Medicines</th>
              <th className="px-4 py-3 text-right">Sort</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7EEE9]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-[#5C7068]">
                  Loading categories...
                </td>
              </tr>
            ) : (
              items.map((c) => (
                <tr key={c.id} className="hover:bg-[#F8FAF8]/60">
                  <td className="px-5 py-3 font-medium text-[#173B30]">{c.name}</td>
                  <td className="px-4 py-3 text-[#5C7068]">{c.description || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{c.medicine_count ?? 0}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#5C7068]">{c.sort_order}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleActive(c)}
                      className={`text-xs font-medium underline-offset-2 hover:underline ${
                        c.is_active === 1 ? 'text-[#176B50]' : 'text-[#71847C]'
                      }`}
                    >
                      {c.is_active === 1 ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void removeCategory(c)}
                      aria-label={`Delete ${c.name}`}
                      className="p-1.5 text-[#5C7068] hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
