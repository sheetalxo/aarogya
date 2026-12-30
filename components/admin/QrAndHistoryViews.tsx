'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Printer,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import {
  formatDateTime,
  type InventoryImport,
  type InventoryImportRow,
  type Pharmacy,
} from '@/lib/types';

export function QrCodeView({ onToast }: { onToast: (msg: string) => void }) {
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
  const [targetUrl, setTargetUrl] = useState('');
  const [pngDataUrl, setPngDataUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateQr = useCallback(async (urlToEncode: string) => {
    if (!urlToEncode.startsWith('http')) {
      setError('Enter a valid http:// or https:// website URL.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/qr?url=${encodeURIComponent(urlToEncode)}&format=both`);
      const json = (await res.json()) as { pngDataUrl?: string; error?: string };
      if (!res.ok || !json.pngDataUrl) throw new Error(json.error || 'QR generation failed.');
      setPngDataUrl(json.pngDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate QR.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch('/api/admin/pharmacy');
      if (res.ok) {
        const json = (await res.json()) as { pharmacy: Pharmacy };
        setPharmacy(json.pharmacy);
        const initialUrl = json.pharmacy?.public_url || (typeof window !== 'undefined' ? window.location.origin : '');
        setTargetUrl(initialUrl);
        if (initialUrl) void generateQr(initialUrl);
      }
    })();
  }, [generateQr]);

  const savePublicUrl = async () => {
    const res = await apiFetch('/api/admin/pharmacy', {
      method: 'PATCH',
      body: JSON.stringify({ public_url: targetUrl }),
    });
    if (res.ok) {
      onToast('Public URL saved and QR regenerated.');
      void generateQr(targetUrl);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">QR Code Generator</h1>
        <p className="text-sm text-[#5C7068] mt-1">
          Display this printable poster at your pharmacy counter so customers can check medicine availability directly.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-4 no-print">
          <div>
            <label className="block text-sm font-medium text-[#173B30] mb-1.5">Public Pharmacy URL</label>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://your-pharmacy.in"
              className="w-full h-10 px-3 border border-[#E7EEE9] rounded-lg text-sm font-mono"
            />
          </div>

          {error && <p className="text-xs text-red-700">{error}</p>}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void savePublicUrl()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B50] text-white text-sm font-medium rounded-lg hover:bg-[#135942]"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Save & Regenerate
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E7EEE9] text-sm font-medium text-[#173B30] rounded-lg hover:bg-[#F8FAF8]"
            >
              <Printer className="w-4 h-4" />
              Print Poster
            </button>
          </div>

          <div className="pt-4 border-t border-[#E7EEE9] flex flex-wrap gap-2.5">
            <a
              href={`/api/admin/qr?url=${encodeURIComponent(targetUrl)}&format=png`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E7EEE9] rounded-lg text-xs font-medium text-[#173B30] hover:bg-[#F8FAF8]"
            >
              <Download className="w-3.5 h-3.5" />
              Download PNG
            </a>
            <a
              href={`/api/admin/qr?url=${encodeURIComponent(targetUrl)}&format=svg`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E7EEE9] rounded-lg text-xs font-medium text-[#173B30] hover:bg-[#F8FAF8]"
            >
              <Download className="w-3.5 h-3.5" />
              Download SVG
            </a>
          </div>
        </div>

        {/* Printable Counter Poster */}
        <div className="lg:col-span-7 bg-white border border-[#E7EEE9] rounded-2xl p-10 text-center print:border-0 print:shadow-none">
          <div className="max-w-sm mx-auto">
            <div className="w-10 h-10 rounded-xl bg-[#176B50] text-white font-bold text-xl flex items-center justify-center mx-auto mb-4">
              +
            </div>
            <h2 className="text-2xl font-semibold text-[#173B30] mb-1">
              {pharmacy?.name || 'Pharmacy Store'}
            </h2>
            <p className="text-sm text-[#5C7068] mb-6">
              Scan to search medicines, check availability & view store details
            </p>
            <div className="bg-[#F8FAF8] border border-[#E7EEE9] rounded-2xl p-6 inline-block mb-6">
              {pngDataUrl ? (
                <img src={pngDataUrl} alt="Pharmacy Counter QR Code" className="w-60 h-60 mx-auto" />
              ) : (
                <div className="w-60 h-60 flex items-center justify-center text-sm text-[#71847C]">
                  Generating QR...
                </div>
              )}
            </div>
            <p className="text-xs font-mono text-[#5C7068] break-all mb-3">{targetUrl}</p>
            {pharmacy?.drug_licence_number && (
              <p className="text-xs text-[#71847C] font-mono tabular-nums">
                Drug Licence: {pharmacy.drug_licence_number}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ImportHistoryView({ onToast }: { onToast: (msg: string) => void }) {
  const [items, setItems] = useState<InventoryImport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailRows, setDetailRows] = useState<InventoryImportRow[]>([]);
  const [rollingBack, setRollingBack] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/imports');
    if (res.ok) {
      const json = (await res.json()) as { items?: InventoryImport[] };
      setItems(json.items ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await apiFetch('/api/admin/imports');
      if (res.ok && active) {
        const json = (await res.json()) as { items?: InventoryImport[] };
        setItems(json.items ?? []);
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const inspectImport = async (id: string) => {
    setSelectedId(id);
    const res = await apiFetch(`/api/admin/imports?id=${encodeURIComponent(id)}`);
    if (res.ok) {
      const json = (await res.json()) as { rows?: InventoryImportRow[] };
      setDetailRows(json.rows ?? []);
    }
  };

  const handleRollback = async (id: string, filename: string) => {
    setRollingBack(id);
    const res = await apiFetch(`/api/admin/imports/${encodeURIComponent(id)}/rollback`, {
      method: 'POST',
    });
    const json = (await res.json()) as { restored?: number; error?: string };
    setRollingBack(null);
    if (!res.ok) {
      onToast(json.error || 'Rollback failed.');
      return;
    }
    onToast(`Rolled back ${filename} (${json.restored ?? 0} records restored).`);
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Import History</h1>
        <p className="text-sm text-[#5C7068] mt-1">
          Audit every spreadsheet upload, download CSV error reports, or roll back an import snapshot.
        </p>
      </div>

      <div className="bg-white border border-[#E7EEE9] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAF8] border-b border-[#E7EEE9] text-xs font-medium text-[#5C7068]">
              <tr>
                <th className="px-5 py-3">File & Date</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Added</th>
                <th className="px-4 py-3 text-right">Updated</th>
                <th className="px-4 py-3 text-right">Invalid</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EEE9]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-[#5C7068]">
                    Loading import history...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[#5C7068]">
                    No Excel imports recorded yet.
                  </td>
                </tr>
              ) : (
                items.map((imp) => (
                  <tr key={imp.id} className="hover:bg-[#F8FAF8]/60">
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#173B30]">{imp.filename}</p>
                      <p className="text-xs text-[#71847C] tabular-nums">
                        {formatDateTime(imp.created_at)} · {imp.admin_name || 'Admin'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5C7068] whitespace-nowrap">
                      {imp.import_mode === 'full_sync' ? 'Full sync' : 'Update'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{imp.total_rows}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#176B50]">
                      {imp.inserted_count}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{imp.updated_count}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-red-700">
                      {imp.invalid_count}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium capitalize text-[#5C7068]">
                      {imp.status.replace('_', ' ')}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => void inspectImport(imp.id)}
                        className="text-xs font-medium text-[#176B50] hover:underline"
                      >
                        Details
                      </button>
                      <a
                        href={`/api/admin/imports?id=${encodeURIComponent(imp.id)}&format=csv`}
                        className="text-xs font-medium text-[#5C7068] hover:text-[#173B30]"
                      >
                        CSV
                      </a>
                      {imp.status === 'completed' && (
                        <button
                          type="button"
                          disabled={rollingBack === imp.id}
                          onClick={() => void handleRollback(imp.id, imp.filename)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Rollback
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedId && (
        <div className="bg-white border border-[#E7EEE9] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E7EEE9] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#173B30]">Row Log ({detailRows.length} entries)</h2>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs text-[#5C7068] hover:text-[#173B30]"
            >
              Close
            </button>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAF8] border-b border-[#E7EEE9] text-[#5C7068]">
                <tr>
                  <th className="px-4 py-2">Row</th>
                  <th className="px-4 py-2">Medicine</th>
                  <th className="px-4 py-2">Action</th>
                  <th className="px-4 py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EEE9]">
                {detailRows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2 font-mono tabular-nums text-[#71847C]">{r.row_number || '—'}</td>
                    <td className="px-4 py-2 text-[#173B30]">{r.raw_name || '—'}</td>
                    <td className="px-4 py-2 capitalize text-[#5C7068]">{r.action}</td>
                    <td className="px-4 py-2 text-[#71847C]">{r.error_message || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
