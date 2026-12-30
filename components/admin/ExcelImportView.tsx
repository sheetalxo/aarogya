'use client';

import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import {
  autoDetectColumnMapping,
  buildErrorReportCsv,
  buildNormalizedRows,
  MAPPABLE_FIELDS,
  type MappedField,
} from '@/lib/excel';
import { formatINRFromPaise, type ImportMode } from '@/lib/types';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXT = /\.(xlsx|xls|csv)$/i;

interface ImportResult {
  importId: string;
  summary: {
    totalRows: number;
    insertedCount: number;
    updatedCount: number;
    skippedCount: number;
    invalidCount: number;
    deactivatedCount: number;
  };
  errorRows: Array<{ row_number: number; raw_name: string; action: string; error_message: string }>;
}

export default function ExcelImportView({ onToast }: { onToast: (msg: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'upload' | 'map' | 'preview' | 'done'>('upload');
  const [dragActive, setDragActive] = useState(false);
  const [filename, setFilename] = useState('');
  const [fileSizeBytes, setFileSizeBytes] = useState(0);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<Record<string, MappedField>>({});
  const [importMode, setImportMode] = useState<ImportMode>('update');
  const [confirmFullSync, setConfirmFullSync] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const parseFile = async (file: File) => {
    setError('');
    if (!ALLOWED_EXT.test(file.name)) {
      setError('Unsupported file format. Upload .xlsx, .xls, or .csv files.');
      return;
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setError('File must be smaller than 10 MB.');
      return;
    }

    try {
      const data = await file.arrayBuffer();
      // Read raw cell values only (no formula evaluation)
      const wb = XLSX.read(data, { type: 'array', cellFormula: false, raw: false });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) {
        setError('Spreadsheet contains no sheets.');
        return;
      }
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
        raw: false,
      });

      if (rows.length === 0) {
        setError('No data rows found in the uploaded sheet.');
        return;
      }

      if (rows.length > 5000) {
        setError('File has more than 5,000 rows. Split into smaller batches for safe import.');
        return;
      }

      const detectedHeaders = Object.keys(rows[0] || {}).filter(Boolean);
      setFilename(file.name);
      setFileSizeBytes(file.size);
      setHeaders(detectedHeaders);
      setRawRows(rows);
      setMapping(autoDetectColumnMapping(detectedHeaders));
      setResult(null);
      setConfirmFullSync(false);
      setStep('map');
    } catch {
      setError('Could not read the spreadsheet. Ensure the file is a valid Excel or CSV export.');
    }
  };

  const previewRows = useMemo(() => {
    if (rawRows.length === 0) return [];
    return buildNormalizedRows(rawRows, mapping);
  }, [rawRows, mapping]);

  const previewStats = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let duplicates = 0;
    let missingNames = 0;
    let invalidPrices = 0;
    let invalidExpiries = 0;
    for (const r of previewRows) {
      if (r.isValid && !r.isDuplicate) valid += 1;
      if (!r.isValid) invalid += 1;
      if (r.isDuplicate) duplicates += 1;
      if (r.errors.some((e) => e.includes('Missing medicine name'))) missingNames += 1;
      if (r.errors.some((e) => e.includes('MRP') || e.includes('selling price'))) invalidPrices += 1;
      if (r.errors.some((e) => e.includes('expiry'))) invalidExpiries += 1;
    }
    return { total: previewRows.length, valid, invalid, duplicates, missingNames, invalidPrices, invalidExpiries };
  }, [previewRows]);

  const hasNameMapping = Object.values(mapping).includes('name');

  const executeImport = async () => {
    setError('');
    if (importMode === 'full_sync' && !confirmFullSync) {
      setError('Please confirm Full Stock Synchronization before applying.');
      return;
    }

    setExecuting(true);
    try {
      const res = await apiFetch('/api/admin/imports/execute', {
        method: 'POST',
        body: JSON.stringify({
          filename,
          fileSizeBytes,
          importMode,
          confirmFullSync,
          columnMapping: mapping,
          rows: rawRows,
        }),
      });
      const json = (await res.json()) as ImportResult & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Import failed.');
      setResult(json);
      setStep('done');
      onToast(`Import completed: ${json.summary.insertedCount} added, ${json.summary.updatedCount} updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setExecuting(false);
    }
  };

  const downloadErrorReport = () => {
    if (!result || result.errorRows.length === 0) return;
    const csv = buildErrorReportCsv(result.errorRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-errors-${result.importId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setStep('upload');
    setFilename('');
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setError('');
    setResult(null);
    setConfirmFullSync(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Bulk Excel Import</h1>
          <p className="text-sm text-[#5C7068] mt-1">
            Upload billing software exports (.xlsx, .xls, .csv) to update hundreds of medicines safely.
          </p>
        </div>
        <a
          href="/api/admin/imports/template"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E7EEE9] rounded-lg text-sm font-medium text-[#173B30] hover:bg-[#E8F3EC] self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Sample Template (.xlsx)
        </a>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-4 text-xs font-medium border-b border-[#E7EEE9] pb-4 overflow-x-auto">
        {(
          [
            { id: 'upload', label: '1. Upload File' },
            { id: 'map', label: '2. Map Columns' },
            { id: 'preview', label: '3. Preview & Confirm' },
            { id: 'done', label: '4. Results' },
          ] as const
        ).map((s) => (
          <span
            key={s.id}
            className={`whitespace-nowrap ${step === s.id ? 'text-[#176B50] font-semibold' : 'text-[#71847C]'}`}
          >
            {s.label}
          </span>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Upload */}
      {step === 'upload' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void parseFile(file);
          }}
          onClick={() => inputRef.current?.click()}
          className={`bg-white border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${
            dragActive ? 'border-[#176B50] bg-[#E8F3EC]/50' : 'border-[#D5E1D9] hover:border-[#176B50]/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void parseFile(file);
            }}
          />
          <div className="w-12 h-12 rounded-xl bg-[#E8F3EC] text-[#176B50] flex items-center justify-center mx-auto mb-4">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-[#173B30] mb-1">
            Drop your Excel or CSV export here
          </p>
          <p className="text-sm text-[#5C7068] mb-5">
            Supports .xlsx, .xls, and .csv up to 10 MB (maximum 5,000 rows per batch). Formulas are never executed.
          </p>
          <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#176B50] text-white text-sm font-medium rounded-lg">
            <FileSpreadsheet className="w-4 h-4" />
            Choose File
          </span>
        </div>
      )}

      {/* STEP 2: Column Mapping */}
      {step === 'map' && (
        <div className="bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E7EEE9]">
            <div>
              <h2 className="text-base font-semibold text-[#173B30]">Map Spreadsheet Columns</h2>
              <p className="text-xs text-[#5C7068] mt-0.5 tabular-nums">
                {filename} · {rawRows.length} detected rows · {headers.length} columns
              </p>
            </div>
            <button type="button" onClick={reset} className="text-xs font-medium text-[#5C7068] hover:text-[#173B30]">
              Upload different file
            </button>
          </div>

          <div className="divide-y divide-[#E7EEE9]">
            {headers.map((col) => (
              <div key={col} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-sm">
                <div className="sm:col-span-4">
                  <p className="font-mono text-xs font-medium text-[#173B30]">{col}</p>
                  <p className="text-xs text-[#71847C] truncate mt-0.5">
                    Sample: {String(rawRows[0]?.[col] ?? '—')}
                  </p>
                </div>
                <div className="sm:col-span-1 text-center text-[#71847C] hidden sm:block">→</div>
                <div className="sm:col-span-7">
                  <select
                    value={mapping[col] || 'ignore'}
                    onChange={(e) =>
                      setMapping((prev) => ({
                        ...prev,
                        [col]: e.target.value as MappedField,
                      }))
                    }
                    className="w-full sm:w-72 h-10 px-3 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30]"
                  >
                    {MAPPABLE_FIELDS.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                        {f.required ? ' *' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-[#E7EEE9]">
            <p className="text-xs text-[#5C7068]">
              {hasNameMapping ? 'Required Medicine Name column mapped.' : 'Map one column to Medicine Name to continue.'}
            </p>
            <button
              type="button"
              disabled={!hasNameMapping}
              onClick={() => setStep('preview')}
              className="px-5 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg disabled:opacity-40 hover:bg-[#135942]"
            >
              Continue to Preview
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Preview & Import Mode */}
      {step === 'preview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Total Rows', value: previewStats.total, tone: 'text-[#173B30]' },
              { label: 'Valid', value: previewStats.valid, tone: 'text-[#176B50]' },
              { label: 'Invalid', value: previewStats.invalid, tone: previewStats.invalid > 0 ? 'text-red-700' : 'text-[#5C7068]' },
              { label: 'Duplicates', value: previewStats.duplicates, tone: previewStats.duplicates > 0 ? 'text-amber-700' : 'text-[#5C7068]' },
              { label: 'No Name', value: previewStats.missingNames, tone: 'text-[#5C7068]' },
              { label: 'Bad Price', value: previewStats.invalidPrices, tone: 'text-[#5C7068]' },
              { label: 'Bad Expiry', value: previewStats.invalidExpiries, tone: 'text-[#5C7068]' },
            ].map((s) => (
              <div key={s.label} className="bg-white border border-[#E7EEE9] rounded-xl p-4">
                <p className="text-xs text-[#5C7068]">{s.label}</p>
                <p className={`text-xl font-mono tabular-nums font-semibold mt-1 ${s.tone}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Import Mode Selector */}
          <div className="bg-white border border-[#E7EEE9] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#173B30]">Select Import Mode</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  importMode === 'update'
                    ? 'border-[#176B50] bg-[#E8F3EC]/40'
                    : 'border-[#E7EEE9] hover:border-[#C5D5CA]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'update'}
                    onChange={() => {
                      setImportMode('update');
                      setConfirmFullSync(false);
                    }}
                    className="mt-1 accent-[#176B50]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#173B30]">Update Existing Inventory</p>
                    <p className="text-xs text-[#5C7068] mt-1 leading-relaxed">
                      Inserts new medicines and updates matching items. Existing medicines absent from this file remain untouched.
                    </p>
                  </div>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  importMode === 'full_sync'
                    ? 'border-[#176B50] bg-[#E8F3EC]/40'
                    : 'border-[#E7EEE9] hover:border-[#C5D5CA]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'full_sync'}
                    onChange={() => setImportMode('full_sync')}
                    className="mt-1 accent-[#176B50]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#173B30]">Full Stock Synchronization</p>
                    <p className="text-xs text-[#5C7068] mt-1 leading-relaxed">
                      Updates all items in this file and marks missing existing items as inactive / out of stock (never permanently deleted).
                    </p>
                  </div>
                </div>
              </label>
            </div>

            {importMode === 'full_sync' && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <input
                  type="checkbox"
                  checked={confirmFullSync}
                  onChange={(e) => setConfirmFullSync(e.target.checked)}
                  className="mt-0.5 accent-amber-700"
                />
                <span>
                  I understand medicines missing from <strong>{filename}</strong> will be marked inactive and out of stock. A snapshot is saved so this import can be rolled back later.
                </span>
              </label>
            )}
          </div>

          {/* Preview Table */}
          <div className="bg-white border border-[#E7EEE9] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7EEE9] flex items-center justify-between">
              <p className="text-sm font-semibold text-[#173B30]">Preview (first 25 rows)</p>
              <span className="text-xs text-[#71847C]">Verify mapped prices & stock before importing</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAF8] border-b border-[#E7EEE9] text-[#5C7068]">
                  <tr>
                    <th className="px-4 py-2.5">Row</th>
                    <th className="px-4 py-2.5">Medicine</th>
                    <th className="px-4 py-2.5">Manufacturer</th>
                    <th className="px-4 py-2.5 text-right">MRP</th>
                    <th className="px-4 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5">Batch / Exp</th>
                    <th className="px-4 py-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EEE9]">
                  {previewRows.slice(0, 25).map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-[#71847C]">{r.rowNumber}</td>
                      <td className="px-4 py-2.5 font-medium text-[#173B30]">{r.name || '—'}</td>
                      <td className="px-4 py-2.5 text-[#5C7068]">{r.manufacturer || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {formatINRFromPaise(r.mrp_paise)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.stock_quantity}</td>
                      <td className="px-4 py-2.5 font-mono text-[#5C7068]">
                        {[r.batch_number, r.expiry_date].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        {!r.isValid ? (
                          <span className="text-red-700 font-medium">{r.errors.join('; ')}</span>
                        ) : r.isDuplicate ? (
                          <span className="text-amber-700 font-medium">Duplicate (will skip)</span>
                        ) : (
                          <span className="text-[#176B50] font-medium">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('map')}
              className="px-4 py-2 text-sm font-medium border border-[#E7EEE9] bg-white rounded-lg text-[#5C7068]"
            >
              Back to Mapping
            </button>
            <button
              type="button"
              disabled={executing || (importMode === 'full_sync' && !confirmFullSync)}
              onClick={() => void executeImport()}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg disabled:opacity-40 hover:bg-[#135942]"
            >
              {executing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {executing ? 'Importing Inventory...' : 'Run Bulk Import'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Results */}
      {step === 'done' && result && (
        <div className="bg-white border border-[#E7EEE9] rounded-2xl p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#176B50] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[#173B30]">Inventory Import Complete</h2>
              <p className="text-sm text-[#5C7068] mt-0.5">
                Processed {result.summary.totalRows} rows from {filename}.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'New Added', value: result.summary.insertedCount },
              { label: 'Updated', value: result.summary.updatedCount },
              { label: 'Skipped (Dup.)', value: result.summary.skippedCount },
              { label: 'Invalid', value: result.summary.invalidCount },
              { label: 'Deactivated', value: result.summary.deactivatedCount },
            ].map((stat) => (
              <div key={stat.label} className="bg-[#F8FAF8] border border-[#E7EEE9] rounded-xl p-4">
                <p className="text-xs text-[#5C7068]">{stat.label}</p>
                <p className="text-2xl font-mono tabular-nums font-semibold text-[#173B30] mt-1">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {result.errorRows.length > 0 && (
              <button
                type="button"
                onClick={downloadErrorReport}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E7EEE9] rounded-lg text-sm font-medium text-[#173B30] hover:bg-[#F8FAF8]"
              >
                <Download className="w-4 h-4" />
                Download Error Report (CSV)
              </button>
            )}
            <button
              type="button"
              onClick={reset}
              className="px-5 py-2.5 bg-[#176B50] text-white text-sm font-semibold rounded-lg hover:bg-[#135942]"
            >
              Upload Another File
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
