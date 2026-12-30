'use client';

import { useCallback, useEffect, useState } from 'react';
import { Save, Trash2, Upload, UserCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { sanitizeHttpUrl, type Pharmacist, type Pharmacy } from '@/lib/types';

async function uploadAsset(file: File, folder: 'logo' | 'pharmacist' | 'hero' | 'medicine'): Promise<string> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const res = await apiFetch('/api/admin/upload', { method: 'POST', body: fd });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error || 'Upload failed.');
  return json.url;
}

export function PharmacyProfileView({ onToast }: { onToast: (msg: string) => void }) {
  const [form, setForm] = useState<Partial<Pharmacy>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLicencePhoto, setUploadingLicencePhoto] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      const res = await apiFetch('/api/admin/pharmacy');
      if (res.ok) {
        const json = (await res.json()) as { pharmacy: Pharmacy };
        setForm(json.pharmacy || {});
      }
      setLoading(false);
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch('/api/admin/pharmacy', {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.name,
          tagline: form.tagline,
          description: form.description,
          logo_url: form.logo_url,
          pharmacy_type: form.pharmacy_type,
          drug_licence_number: form.drug_licence_number,
          licence_type: form.licence_type,
          licence_holder_name: form.licence_holder_name,
          licence_holder_photo_url: form.licence_holder_photo_url,
          gst_number: form.gst_number,
          address_line1: form.address_line1,
          address_line2: form.address_line2,
          city: form.city,
          district: form.district,
          state: form.state,
          pincode: form.pincode,
          phone: form.phone,
          email: form.email,
          opening_hours: form.opening_hours,
          google_maps_url: form.google_maps_url,
          public_url: form.public_url,
          is_demo: form.is_demo === 1,
        }),
      });
      const json = (await res.json()) as { error?: string; pharmacy?: Pharmacy };
      if (!res.ok) throw new Error(json.error || 'Could not save profile.');
      if (json.pharmacy) setForm(json.pharmacy);
      onToast('Pharmacy profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-64 bg-white border border-[#E7EEE9] rounded-xl animate-pulse" />;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Pharmacy Profile</h1>
          <p className="text-sm text-[#5C7068] mt-1">
            All details update automatically across the public storefront and QR poster.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg hover:bg-[#135942] disabled:opacity-60 self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

      <div className="bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-5 text-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 border-b border-[#E7EEE9]">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-xl border border-[#E7EEE9] bg-[#F8FAF8] flex items-center justify-center overflow-hidden shrink-0">
              {form.logo_url && sanitizeHttpUrl(form.logo_url) ? (
                <img src={sanitizeHttpUrl(form.logo_url)} alt="Pharmacy logo" className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg font-bold text-[#176B50]">+</span>
              )}
            </div>
            <div>
              <p className="font-medium text-[#173B30]">Pharmacy Logo</p>
              <p className="text-xs text-[#5C7068] mb-2">JPEG, PNG, or WebP up to 5 MB (stored in Cloudflare R2 in production).</p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E7EEE9] rounded-lg text-xs font-medium text-[#173B30] hover:bg-[#F8FAF8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploadingLogo(true);
                    try {
                      const url = await uploadAsset(f, 'logo');
                      setForm((prev) => ({ ...prev, logo_url: url }));
                      onToast('Logo uploaded — click Save Profile to apply.');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Upload failed.');
                    } finally {
                      setUploadingLogo(false);
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-xl border border-[#E7EEE9] bg-[#F8FAF8] flex items-center justify-center overflow-hidden shrink-0">
              {form.licence_holder_photo_url && sanitizeHttpUrl(form.licence_holder_photo_url) ? (
                <img
                  src={sanitizeHttpUrl(form.licence_holder_photo_url)}
                  alt="Licence holder portrait"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <UserCheck className="w-6 h-6 text-[#71847C]" />
              )}
            </div>
            <div>
              <p className="font-medium text-[#173B30]">Licence Holder Photograph</p>
              <p className="text-xs text-[#5C7068] mb-2">Shown on the Licence Information page (JPEG, PNG, or WebP, max 5 MB).</p>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E7EEE9] rounded-lg text-xs font-medium text-[#173B30] hover:bg-[#F8FAF8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingLicencePhoto ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingLicencePhoto(true);
                      try {
                        const url = await uploadAsset(f, 'pharmacist');
                        setForm((prev) => ({ ...prev, licence_holder_photo_url: url }));
                        onToast('Licence holder photo uploaded — click Save Profile to apply.');
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setUploadingLicencePhoto(false);
                      }
                    }}
                  />
                </label>
                {form.licence_holder_photo_url && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, licence_holder_photo_url: '' }))}
                    className="text-xs text-[#5C7068] hover:text-red-700"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Pharmacy Name *</label>
            <input
              type="text"
              required
              value={form.name || ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Pharmacy Category</label>
            <select
              value={form.pharmacy_type || 'retail'}
              onChange={(e) => setForm({ ...form, pharmacy_type: e.target.value as Pharmacy['pharmacy_type'] })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg bg-white"
            >
              <option value="retail">Retail Medical Store</option>
              <option value="hospital">Hospital Medical Store</option>
              <option value="clinic">Institutional Medical Store</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Store Description</label>
            <textarea
              rows={3}
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Drug Licence Number</label>
            <input
              type="text"
              value={form.drug_licence_number || ''}
              onChange={(e) => setForm({ ...form, drug_licence_number: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Licence Type</label>
            <input
              type="text"
              value={form.licence_type || ''}
              onChange={(e) => setForm({ ...form, licence_type: e.target.value })}
              placeholder="Form 20 & 21 (Retail)"
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Licence Holder Name</label>
            <input
              type="text"
              value={form.licence_holder_name || ''}
              onChange={(e) => setForm({ ...form, licence_holder_name: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">GSTIN (Optional)</label>
            <input
              type="text"
              value={form.gst_number || ''}
              onChange={(e) => setForm({ ...form, gst_number: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Complete Licensed Premises Address Line 1</label>
            <input
              type="text"
              value={form.address_line1 || ''}
              onChange={(e) => setForm({ ...form, address_line1: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Address Line 2 / Landmark</label>
            <input
              type="text"
              value={form.address_line2 || ''}
              onChange={(e) => setForm({ ...form, address_line2: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">City</label>
            <input
              type="text"
              value={form.city || ''}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">District</label>
            <input
              type="text"
              value={form.district || ''}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">State</label>
            <input
              type="text"
              value={form.state || ''}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Pincode</label>
            <input
              type="text"
              value={form.pincode || ''}
              onChange={(e) => setForm({ ...form, pincode: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Phone Number</label>
            <input
              type="text"
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Email Address</label>
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#173B30] mb-1">Opening Hours</label>
            <input
              type="text"
              value={form.opening_hours || ''}
              onChange={(e) => setForm({ ...form, opening_hours: e.target.value })}
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Google Maps URL</label>
            <input
              type="url"
              value={form.google_maps_url || ''}
              onChange={(e) => setForm({ ...form, google_maps_url: e.target.value })}
              placeholder="https://maps.google.com/..."
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-[#173B30] mb-1">Public Website URL (used for QR Code)</label>
            <input
              type="url"
              value={form.public_url || ''}
              onChange={(e) => setForm({ ...form, public_url: e.target.value })}
              placeholder="https://yourstore.in"
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 pt-4 border-t border-[#E7EEE9] text-xs text-[#5C7068]">
          <input
            type="checkbox"
            checked={form.is_demo === 1}
            onChange={(e) => setForm({ ...form, is_demo: e.target.checked ? 1 : 0 })}
            className="mt-0.5 accent-[#176B50]"
          />
          <span>
            Mark this storefront as <strong>Sample / Demo Data</strong>. Uncheck only after replacing every sample field with verified pharmacy details.
          </span>
        </label>
      </div>
    </form>
  );
}

export function PharmacistView({ onToast }: { onToast: (msg: string) => void }) {
  const [list, setList] = useState<Pharmacist[]>([]);
  const [form, setForm] = useState({
    id: '',
    full_name: '',
    photo_url: '',
    registration_number: '',
    registration_authority: 'Uttar Pradesh Pharmacy Council',
    qualification: 'B.Pharm',
    contact_phone: '',
    contact_email: '',
    is_primary: true,
    is_active: true,
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/pharmacists');
    if (res.ok) {
      const json = (await res.json()) as { items?: Pharmacist[] };
      const items = json.items ?? [];
      setList(items);
      if (items[0] && !form.id) {
        const p = items[0];
        setForm({
          id: p.id,
          full_name: p.full_name,
          photo_url: p.photo_url,
          registration_number: p.registration_number,
          registration_authority: p.registration_authority,
          qualification: p.qualification,
          contact_phone: p.contact_phone,
          contact_email: p.contact_email,
          is_primary: p.is_primary === 1,
          is_active: p.is_active === 1,
        });
      }
    }
  }, [form.id]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await apiFetch('/api/admin/pharmacists');
      if (res.ok && active) {
        const json = (await res.json()) as { items?: Pharmacist[] };
        const items = json.items ?? [];
        setList(items);
        if (items[0]) {
          const p = items[0];
          setForm({
            id: p.id,
            full_name: p.full_name,
            photo_url: p.photo_url,
            registration_number: p.registration_number,
            registration_authority: p.registration_authority,
            qualification: p.qualification,
            contact_phone: p.contact_phone,
            contact_email: p.contact_email,
            is_primary: p.is_primary === 1,
            is_active: p.is_active === 1,
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await apiFetch('/api/admin/pharmacists', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        id: form.id || undefined,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || 'Could not save pharmacist.');
      return;
    }
    onToast('Pharmacist details saved.');
    void load();
  };

  const handleDelete = async (id: string) => {
    const res = await apiFetch(`/api/admin/pharmacists?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      onToast('Pharmacist removed.');
      setForm({
        id: '',
        full_name: '',
        photo_url: '',
        registration_number: '',
        registration_authority: 'Uttar Pradesh Pharmacy Council',
        qualification: '',
        contact_phone: '',
        contact_email: '',
        is_primary: true,
        is_active: true,
      });
      void load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Pharmacist Details</h1>
          <p className="text-sm text-[#5C7068] mt-1">
            Publish qualified pharmacist registration number, authority, and portrait photo.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setForm({
              id: '',
              full_name: '',
              photo_url: '',
              registration_number: '',
              registration_authority: 'Uttar Pradesh Pharmacy Council',
              qualification: '',
              contact_phone: '',
              contact_email: '',
              is_primary: list.length === 0,
              is_active: true,
            })
          }
          className="px-4 py-2 text-sm font-medium bg-white border border-[#E7EEE9] rounded-lg text-[#173B30] hover:bg-[#E8F3EC] self-start sm:self-auto"
        >
          + Add Another Pharmacist
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() =>
                setForm({
                  id: p.id,
                  full_name: p.full_name,
                  photo_url: p.photo_url,
                  registration_number: p.registration_number,
                  registration_authority: p.registration_authority,
                  qualification: p.qualification,
                  contact_phone: p.contact_phone,
                  contact_email: p.contact_email,
                  is_primary: p.is_primary === 1,
                  is_active: p.is_active === 1,
                })
              }
              className={`w-full text-left p-4 rounded-xl border transition-colors flex items-center gap-3 ${
                form.id === p.id ? 'bg-[#E8F3EC]/50 border-[#176B50]' : 'bg-white border-[#E7EEE9] hover:border-[#C5D5CA]'
              }`}
            >
              <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F8FAF8] border border-[#E7EEE9] shrink-0 flex items-center justify-center">
                {p.photo_url && sanitizeHttpUrl(p.photo_url) ? (
                  <img src={sanitizeHttpUrl(p.photo_url)} alt={p.full_name} className="w-full h-full object-cover object-top" />
                ) : (
                  <UserCheck className="w-5 h-5 text-[#71847C]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#173B30] truncate">{p.full_name}</p>
                <p className="text-xs font-mono text-[#5C7068] truncate">{p.registration_number || 'Pending'}</p>
              </div>
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-8 bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-5 text-sm">
          {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

          <div className="flex items-center gap-4 pb-4 border-b border-[#E7EEE9]">
            <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#E7EEE9] bg-[#F8FAF8] shrink-0 flex items-center justify-center">
              {form.photo_url && sanitizeHttpUrl(form.photo_url) ? (
                <img src={sanitizeHttpUrl(form.photo_url)} alt="Pharmacist portrait" className="w-full h-full object-cover object-top" />
              ) : (
                <UserCheck className="w-7 h-7 text-[#71847C]" />
              )}
            </div>
            <div>
              <p className="font-medium text-[#173B30]">Pharmacist Photograph</p>
              <p className="text-xs text-[#5C7068] mb-2">Clear headshot recommended (JPEG, PNG, or WebP, max 5 MB).</p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E7EEE9] rounded-lg text-xs font-medium text-[#173B30] hover:bg-[#F8FAF8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      const url = await uploadAsset(f, 'pharmacist');
                      setForm((prev) => ({ ...prev, photo_url: url }));
                      onToast('Photo uploaded — click Save Pharmacist.');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Upload failed.');
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block font-medium text-[#173B30] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-[#173B30] mb-1">Registration Number</label>
              <input
                type="text"
                value={form.registration_number}
                onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#173B30] mb-1">Registration Authority</label>
              <input
                type="text"
                value={form.registration_authority}
                onChange={(e) => setForm({ ...form, registration_authority: e.target.value })}
                className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium text-[#173B30] mb-1">Qualification</label>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                placeholder="e.g., B.Pharm / D.Pharm, Registered Pharmacist"
                className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-[#173B30] mb-1">Phone (Optional)</label>
              <input
                type="text"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-[#173B30] mb-1">Email (Optional)</label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E7EEE9]">
            {form.id ? (
              <button
                type="button"
                onClick={() => void handleDelete(form.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Record
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg hover:bg-[#135942]"
            >
              <Save className="w-4 h-4" />
              Save Pharmacist
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
