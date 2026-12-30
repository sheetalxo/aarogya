'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  FileSpreadsheet,
  Package,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { formatDateTime, formatINRFromPaise, formatShortDate } from '@/lib/types';

interface DashboardData {
  metrics: {
    totalMedicines: number;
    availableMedicines: number;
    outOfStockMedicines: number;
    lowStockMedicines: number;
    inactiveMedicines: number;
    lowStockThreshold: number;
    lastInventoryUpdate: string | null;
  };
  lastImport: {
    id: string;
    filename: string;
    import_mode: string;
    status: string;
    total_rows: number;
    inserted_count: number;
    updated_count: number;
    invalid_count: number;
    created_at: string;
  } | null;
  lowStockItems: Array<{
    id: string;
    name: string;
    strength: string;
    manufacturer: string;
    stock_quantity: number;
    mrp_paise: number;
  }>;
  recentAudit: Array<{
    id: string;
    action: string;
    entity_type: string;
    created_at: string;
    actor_name: string | null;
  }>;
  profileCompletion: {
    completed: number;
    total: number;
    percent: number;
    checks: Array<{ label: string; done: boolean }>;
  };
  isDemo: boolean;
}

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

export default function DashboardView({ onNavigate }: DashboardViewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/admin/dashboard');
        const json = (await res.json()) as DashboardData & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Could not load dashboard.');
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Load failed');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-[#E7EEE9] rounded-xl" />
          ))}
        </div>
        <div className="h-64 bg-white border border-[#E7EEE9] rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-8 text-sm text-red-700">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const { metrics, lastImport, lowStockItems, profileCompletion, recentAudit, isDemo } = data;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30]">Dashboard Overview</h1>
          <p className="text-sm text-[#5C7068] mt-1 tabular-nums">
            Last inventory sync: {formatDateTime(metrics.lastInventoryUpdate)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('import')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#176B50] text-white text-sm font-medium rounded-lg hover:bg-[#135942] transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Import Excel Inventory
        </button>
      </div>

      {isDemo && (
        <div className="bg-[#E8F3EC] border border-[#176B50]/20 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#173B30]">Sample Store Profile Active</p>
            <p className="text-xs text-[#5C7068] mt-0.5">
              Replace sample pharmacy name, drug licence, address, and pharmacist details before sharing your QR code publicly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E7EEE9] rounded-lg text-xs font-semibold text-[#173B30] hover:bg-[#F8FAF8] whitespace-nowrap shrink-0"
          >
            Update Profile
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7EEE9] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5C7068] mb-2">Total Medicines</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#173B30]">
            {metrics.totalMedicines}
          </p>
          <p className="text-xs text-[#71847C] mt-1 tabular-nums">
            {metrics.inactiveMedicines} inactive
          </p>
        </div>
        <div className="bg-white border border-[#E7EEE9] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5C7068] mb-2">Available in Stock</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#176B50]">
            {metrics.availableMedicines}
          </p>
          <p className="text-xs text-[#71847C] mt-1">Visible as available</p>
        </div>
        <div className="bg-white border border-[#E7EEE9] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5C7068] mb-2">Low Stock Alerts</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-amber-700">
            {metrics.lowStockMedicines}
          </p>
          <p className="text-xs text-[#71847C] mt-1 tabular-nums">
            At or below {metrics.lowStockThreshold} units
          </p>
        </div>
        <div className="bg-white border border-[#E7EEE9] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5C7068] mb-2">Out of Stock</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#173B30]">
            {metrics.outOfStockMedicines}
          </p>
          <p className="text-xs text-[#71847C] mt-1">Needs restock or import</p>
        </div>
      </div>

      {/* Main Split: Low Stock + Profile Completion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E7EEE9] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7EEE9] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              <h2 className="text-sm font-semibold text-[#173B30]">Low & Out of Stock Items</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-[#176B50] hover:underline"
            >
              Manage Inventory
            </button>
          </div>
          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5C7068]">
              <Package className="w-6 h-6 mx-auto mb-2 text-[#71847C]" />
              All active medicines are above the low-stock threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAF8] text-xs font-medium text-[#5C7068] border-b border-[#E7EEE9]">
                  <tr>
                    <th className="px-6 py-3">Medicine</th>
                    <th className="px-4 py-3 text-right">MRP</th>
                    <th className="px-6 py-3 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EEE9]">
                  {lowStockItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FAF8]/60">
                      <td className="px-6 py-3">
                        <p className="font-medium text-[#173B30]">{item.name}</p>
                        <p className="text-xs text-[#71847C]">
                          {[item.strength, item.manufacturer].filter(Boolean).join(' · ')}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#5C7068]">
                        {formatINRFromPaise(item.mrp_paise)}
                      </td>
                      <td
                        className={`px-6 py-3 text-right font-mono tabular-nums font-medium ${
                          item.stock_quantity === 0 ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {item.stock_quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Profile Completion */}
          <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#173B30]">Profile Completion</h2>
              <span className="text-sm font-mono tabular-nums font-semibold text-[#176B50]">
                {profileCompletion.percent}%
              </span>
            </div>
            <div className="h-2 bg-[#E8F3EC] rounded-full overflow-hidden mb-5">
              <div
                className="h-full bg-[#176B50] transition-all duration-300"
                style={{ width: `${profileCompletion.percent}%` }}
              />
            </div>
            <ul className="space-y-2.5 text-sm">
              {profileCompletion.checks.map((c) => (
                <li key={c.label} className="flex items-center gap-2.5">
                  {c.done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#176B50] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#B5C4BC] shrink-0" />
                  )}
                  <span className={c.done ? 'text-[#5C7068]' : 'text-[#173B30] font-medium'}>
                    {c.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Last Excel Import */}
          <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#173B30]">Last Excel Import</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-[#176B50] hover:underline"
              >
                View History
              </button>
            </div>
            {!lastImport ? (
              <p className="text-sm text-[#5C7068]">
                No spreadsheets uploaded yet. Export your stock list from billing software and upload it in Bulk Excel Import.
              </p>
            ) : (
              <div className="text-sm space-y-1.5">
                <p className="font-medium text-[#173B30] truncate">{lastImport.filename}</p>
                <p className="text-xs text-[#5C7068] tabular-nums">
                  {formatShortDate(lastImport.created_at)} · {lastImport.import_mode === 'full_sync' ? 'Full sync' : 'Update mode'} · {lastImport.status}
                </p>
                <p className="text-xs text-[#5C7068] font-mono tabular-nums pt-1">
                  +{lastImport.inserted_count} added · {lastImport.updated_count} updated · {lastImport.invalid_count} invalid
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Audit Activity */}
      {recentAudit.length > 0 && (
        <div className="bg-white border border-[#E7EEE9] rounded-xl p-6">
          <h2 className="text-sm font-semibold text-[#173B30] mb-4">Recent Activity</h2>
          <div className="divide-y divide-[#E7EEE9] text-sm">
            {recentAudit.map((entry) => (
              <div key={entry.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-[#173B30]">
                  <span className="font-medium">{entry.actor_name || 'Admin'}</span>{' '}
                  <span className="text-[#5C7068]">{entry.action.replace(/_/g, ' ')}</span>
                </span>
                <span className="text-xs text-[#71847C] tabular-nums">{formatDateTime(entry.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
