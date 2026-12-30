'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Save, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { ComplianceItem, Pharmacy, WebsiteSettings } from '@/lib/types';

export function CustomizationView({ onToast }: { onToast: (msg: string) => void }) {
  const [settings, setSettings] = useState<Partial<WebsiteSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch('/api/admin/settings');
      if (res.ok) {
        const json = (await res.json()) as { settings: WebsiteSettings };
        setSettings(json.settings || {});
      }
      setLoading(false);
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        primary_color: settings.primary_color,
        secondary_color: settings.secondary_color,
        website_title: settings.website_title,
        meta_description: settings.meta_description,
        hero_heading: settings.hero_heading,
        hero_subheading: settings.hero_subheading,
        hero_image_url: settings.hero_image_url,
        hero_cta_label: settings.hero_cta_label,
        footer_text: settings.footer_text,
        privacy_policy: settings.privacy_policy,
        terms_conditions: settings.terms_conditions,
      }),
    });
    setSaving(false);
    if (res.ok) onToast('Website customization saved.');
  };

  if (loading) return <div className="h-64 bg-white border border-[#E7EEE9] rounded-xl animate-pulse" />;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Website Customization</h1>
          <p className="text-sm text-[#5C7068] mt-1">
            Edit brand colours, hero copy, SEO metadata, and legal notices with no code changes.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg hover:bg-[#135942] disabled:opacity-60 self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      <div className="bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-5 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#E7EEE9]">
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Primary Brand Colour</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.primary_color || '#176B50'}
                onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                className="w-10 h-10 rounded border border-[#E7EEE9] cursor-pointer"
              />
              <input
                type="text"
                value={settings.primary_color || '#176B50'}
                onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                className="flex-1 h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Secondary Tint Colour</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.secondary_color || '#E8F3EC'}
                onChange={(e) => setSettings({ ...settings, secondary_color: e.target.value })}
                className="w-10 h-10 rounded border border-[#E7EEE9] cursor-pointer"
              />
              <input
                type="text"
                value={settings.secondary_color || '#E8F3EC'}
                onChange={(e) => setSettings({ ...settings, secondary_color: e.target.value })}
                className="flex-1 h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Hero Headline</label>
            <input
              type="text"
              value={settings.hero_heading || ''}
              onChange={(e) => setSettings({ ...settings, hero_heading: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Hero Supporting Text</label>
            <textarea
              rows={2}
              value={settings.hero_subheading || ''}
              onChange={(e) => setSettings({ ...settings, hero_subheading: e.target.value })}
              className="w-full p-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Hero Button Label</label>
            <input
              type="text"
              value={settings.hero_cta_label || ''}
              onChange={(e) => setSettings({ ...settings, hero_cta_label: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Hero Image</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={settings.hero_image_url || ''}
                onChange={(e) => setSettings({ ...settings, hero_image_url: e.target.value })}
                className="flex-1 h-10 px-3 border border-[#E7EEE9] rounded-lg text-xs font-mono"
              />
              <label className="h-10 px-3 border border-[#E7EEE9] rounded-lg inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:bg-[#F8FAF8] whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                {uploadingHero ? '...' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploadingHero(true);
                    const fd = new FormData();
                    fd.append('file', f);
                    fd.append('folder', 'hero');
                    const res = await apiFetch('/api/admin/upload', { method: 'POST', body: fd });
                    const json = (await res.json()) as { url?: string };
                    if (res.ok && json.url) {
                      setSettings((prev) => ({ ...prev, hero_image_url: json.url }));
                      onToast('Hero image uploaded.');
                    }
                    setUploadingHero(false);
                  }}
                />
              </label>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">SEO Page Title</label>
            <input
              type="text"
              value={settings.website_title || ''}
              onChange={(e) => setSettings({ ...settings, website_title: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">SEO Meta Description</label>
            <textarea
              rows={2}
              value={settings.meta_description || ''}
              onChange={(e) => setSettings({ ...settings, meta_description: e.target.value })}
              className="w-full p-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Footer Disclaimer</label>
            <textarea
              rows={2}
              value={settings.footer_text || ''}
              onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
              className="w-full p-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Privacy Policy Text</label>
            <textarea
              rows={4}
              value={settings.privacy_policy || ''}
              onChange={(e) => setSettings({ ...settings, privacy_policy: e.target.value })}
              className="w-full p-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Terms & Conditions Text</label>
            <textarea
              rows={4}
              value={settings.terms_conditions || ''}
              onChange={(e) => setSettings({ ...settings, terms_conditions: e.target.value })}
              className="w-full p-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
        </div>
      </div>
    </form>
  );
}

export function SettingsView({ onToast }: { onToast: (msg: string) => void }) {
  const [pharmacy, setPharmacy] = useState<Partial<Pharmacy>>({});
  const [checklist, setChecklist] = useState<ComplianceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const [pRes, sRes] = await Promise.all([
        apiFetch('/api/admin/pharmacy'),
        apiFetch('/api/admin/settings'),
      ]);
      if (pRes.ok) {
        const pj = (await pRes.json()) as { pharmacy: Pharmacy };
        setPharmacy(pj.pharmacy || {});
      }
      if (sRes.ok) {
        const sj = (await sRes.json()) as { settings: WebsiteSettings };
        try {
          setChecklist(JSON.parse(sj.settings?.compliance_checklist_json || '[]') as ComplianceItem[]);
        } catch {
          setChecklist([]);
        }
      }
      setLoading(false);
    })();
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    await Promise.all([
      apiFetch('/api/admin/pharmacy', {
        method: 'PATCH',
        body: JSON.stringify({
          show_selling_price: pharmacy.show_selling_price === 1,
          show_stock_count: pharmacy.show_stock_count === 1,
          show_ptr_ptc: pharmacy.show_ptr_ptc === 1,
          low_stock_threshold: Number(pharmacy.low_stock_threshold || 10),
        }),
      }),
      apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          compliance_checklist_json: JSON.stringify(checklist),
        }),
      }),
    ]);
    setSaving(false);
    onToast('Store settings & compliance checklist saved.');
  };

  if (loading) return <div className="h-64 bg-white border border-[#E7EEE9] rounded-xl animate-pulse" />;

  const cycleStatus = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = item.status === 'pending' ? 'configured' : item.status === 'configured' ? 'verified' : 'pending';
        return { ...item, status: next };
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Settings & Compliance</h1>
          <p className="text-sm text-[#5C7068] mt-1">
            Control public display fields and track configurable UP FSDA readiness items.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void saveSettings()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg hover:bg-[#135942] disabled:opacity-60 self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Display Toggles */}
      <div className="bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-4 text-sm">
        <h2 className="text-base font-semibold text-[#173B30]">Public Inventory Display</h2>

        <label className="flex items-start justify-between gap-4 py-3 border-b border-[#E7EEE9] cursor-pointer">
          <div>
            <p className="font-medium text-[#173B30]">Show Store Selling Price</p>
            <p className="text-xs text-[#5C7068]">Display discounted selling rate alongside MRP when configured.</p>
          </div>
          <input
            type="checkbox"
            checked={pharmacy.show_selling_price === 1}
            onChange={(e) => setPharmacy({ ...pharmacy, show_selling_price: e.target.checked ? 1 : 0 })}
            className="w-4 h-4 mt-1 accent-[#176B50]"
          />
        </label>

        <label className="flex items-start justify-between gap-4 py-3 border-b border-[#E7EEE9] cursor-pointer">
          <div>
            <p className="font-medium text-[#173B30]">Show Exact Stock Quantity Publicly</p>
            <p className="text-xs text-[#5C7068]">Off by default — customers see only Available / Out of stock unless enabled.</p>
          </div>
          <input
            type="checkbox"
            checked={pharmacy.show_stock_count === 1}
            onChange={(e) => setPharmacy({ ...pharmacy, show_stock_count: e.target.checked ? 1 : 0 })}
            className="w-4 h-4 mt-1 accent-[#176B50]"
          />
        </label>

        <label className="flex items-start justify-between gap-4 py-3 border-b border-[#E7EEE9] cursor-pointer">
          <div>
            <p className="font-medium text-[#173B30]">Show PTR & PTC (Hospital-Based Pharmacies)</p>
            <p className="text-xs text-[#5C7068]">Enable where applicable for hospital pharmacy disclosure orders.</p>
          </div>
          <input
            type="checkbox"
            checked={pharmacy.show_ptr_ptc === 1}
            onChange={(e) => setPharmacy({ ...pharmacy, show_ptr_ptc: e.target.checked ? 1 : 0 })}
            className="w-4 h-4 mt-1 accent-[#176B50]"
          />
        </label>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-medium text-[#173B30]">Low-Stock Alert Threshold</p>
            <p className="text-xs text-[#5C7068]">Dashboard highlights items at or below this quantity.</p>
          </div>
          <input
            type="number"
            min="1"
            max="500"
            value={pharmacy.low_stock_threshold ?? 10}
            onChange={(e) => setPharmacy({ ...pharmacy, low_stock_threshold: Number(e.target.value) || 10 })}
            className="w-24 h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono tabular-nums text-right"
          />
        </div>
      </div>

      {/* Configurable UP FSDA Compliance Checklist */}
      <div className="bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#173B30]">Regulatory Checklist (Uttar Pradesh)</h2>
          <p className="text-xs text-[#5C7068] mt-1 leading-relaxed">
            Displaying fields online does not automatically establish regulatory compliance. Always verify current UP FSDA orders and category-specific rules prior to production launch. Click each status to update your review progress.
          </p>
        </div>
        <div className="divide-y divide-[#E7EEE9]">
          {checklist.map((item) => (
            <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {item.status === 'verified' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#176B50] mt-0.5 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-[#B5C4BC] mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-medium text-[#173B30]">{item.title}</p>
                  <p className="text-xs text-[#5C7068] mt-0.5">{item.description}</p>
                  <p className="text-[11px] text-[#71847C] mt-1">
                    {item.category} · {item.applies_to === 'hospital' ? 'Hospital pharmacies' : 'All stores'}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => cycleStatus(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 self-start ${
                  item.status === 'verified'
                    ? 'bg-[#E8F3EC] border-[#176B50]/25 text-[#176B50]'
                    : item.status === 'configured'
                      ? 'bg-[#F8FAF8] border-[#D5E1D9] text-[#173B30]'
                      : 'bg-white border-[#E7EEE9] text-[#71847C]'
                }`}
              >
                {item.status === 'verified' ? 'Owner Verified' : item.status === 'configured' ? 'Configured' : 'Pending Review'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
