'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  ExternalLink,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Pill,
  QrCode,
  Settings,
  Tags,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AdminUserSafe } from '@/lib/types';
import AdminAuthGate from './AdminAuthGate';
import CategoriesView from './CategoriesView';
import { CustomizationView, SettingsView } from './CustomizationAndSettingsViews';
import DashboardView from './DashboardView';
import ExcelImportView from './ExcelImportView';
import InventoryView from './InventoryView';
import { PharmacistView, PharmacyProfileView } from './ProfileAndPharmacistViews';
import { ImportHistoryView, QrCodeView } from './QrAndHistoryViews';

type TabId =
  | 'dashboard'
  | 'inventory'
  | 'import'
  | 'categories'
  | 'profile'
  | 'pharmacist'
  | 'customization'
  | 'qr'
  | 'history'
  | 'settings';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Medicine Inventory', icon: Pill },
  { id: 'import', label: 'Bulk Excel Import', icon: FileSpreadsheet },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'profile', label: 'Pharmacy Profile', icon: Building2 },
  { id: 'pharmacist', label: 'Pharmacist Details', icon: UserCheck },
  { id: 'customization', label: 'Website Customization', icon: Palette },
  { id: 'qr', label: 'QR Code', icon: QrCode },
  { id: 'history', label: 'Import History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function AdminWorkspace() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AdminUserSafe | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [pharmacyName, setPharmacyName] = useState('Pharmacy Store');
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/auth/status', { cache: 'no-store' });
        const json = (await res.json()) as {
          authenticated: boolean;
          user: AdminUserSafe | null;
          needsSetup: boolean;
          pharmacyName: string;
        };
        setUser(json.user ?? null);
        setNeedsSetup(Boolean(json.needsSetup));
        setPharmacyName(json.pharmacyName || 'Pharmacy Store');
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setActiveTab('dashboard');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center text-sm text-[#5C7068]">
        Loading admin workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <AdminAuthGate
        needsSetup={needsSetup}
        pharmacyName={pharmacyName}
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          setNeedsSetup(false);
        }}
      />
    );
  }

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-[#E7EEE9]">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#176B50] text-white text-sm font-bold flex items-center justify-center shrink-0">
            +
          </span>
          <span className="text-sm font-semibold text-[#173B30] truncate">{pharmacyName}</span>
        </div>
        <p className="text-xs text-[#71847C] mt-1.5 truncate">{user.email}</p>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#E8F3EC] text-[#173B30]'
                  : 'text-[#5C7068] hover:bg-[#F8FAF8] hover:text-[#173B30]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E7EEE9] space-y-1">
        <Link
          href="/"
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C7068] hover:bg-[#F8FAF8] hover:text-[#173B30]"
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          View Storefront
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C7068] hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );

  const currentLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F8FAF8] text-[#173B30] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-[#E7EEE9] shrink-0 sticky top-0 h-screen no-print">
        {navContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-[#173B30]/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-[#E7EEE9] z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="absolute right-3 top-3 p-1.5 text-[#5C7068]"
            >
              <X className="w-5 h-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-[#E7EEE9] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-[#173B30] hover:bg-[#E8F3EC]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#5C7068] truncate">
              Admin <span className="mx-1.5">/</span>{' '}
              <span className="font-medium text-[#173B30]">{currentLabel}</span>
            </p>
          </div>
          <span className="text-xs text-[#71847C] capitalize whitespace-nowrap shrink-0">
            {user.full_name} · {user.role}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {activeTab === 'dashboard' && <DashboardView onNavigate={(t) => setActiveTab(t as TabId)} />}
          {activeTab === 'inventory' && <InventoryView onToast={showToast} />}
          {activeTab === 'import' && <ExcelImportView onToast={showToast} />}
          {activeTab === 'categories' && <CategoriesView onToast={showToast} />}
          {activeTab === 'profile' && <PharmacyProfileView onToast={showToast} />}
          {activeTab === 'pharmacist' && <PharmacistView onToast={showToast} />}
          {activeTab === 'customization' && <CustomizationView onToast={showToast} />}
          {activeTab === 'qr' && <QrCodeView onToast={showToast} />}
          {activeTab === 'history' && <ImportHistoryView onToast={showToast} />}
          {activeTab === 'settings' && <SettingsView onToast={showToast} />}
        </main>
      </div>

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#173B30] text-white text-sm px-4 py-3 rounded-xl shadow-lg no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
