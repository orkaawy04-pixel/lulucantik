import { Droplets, RefreshCw, Settings } from 'lucide-react';
import type { AppPage } from '../types/washplate';

interface HeaderBarProps {
  activePage: AppPage;
  isConnectedApi: boolean;
  isSyncing: boolean;
  onRefresh: () => void;
  onOpenApiSettings: () => void;
}

const PAGE_LABELS: Record<AppPage, string> = {
  kasir: 'Kasir',
  antrean: 'Antrean Cuci',
  pelanggan: 'Pelanggan',
  laporan: 'Laporan',
  pengaturan: 'Pengaturan',
};

export function HeaderBar({
  activePage,
  isConnectedApi,
  isSyncing,
  onRefresh,
  onOpenApiSettings,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2">
      {/* Left: Brand & real sync status */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="md:hidden w-8 h-8 rounded-lg bg-cyan-600 text-white flex items-center justify-center shrink-0">
          <Droplets className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="md:hidden font-extrabold text-base text-slate-900 tracking-tight whitespace-nowrap">
              WashPlate
            </span>
            <h1 className="hidden md:block text-lg font-bold text-slate-900 truncate">
              {PAGE_LABELS[activePage]}
            </h1>
            <span
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap"
              title={
                isConnectedApi
                  ? 'Tersinkron Google Sheets'
                  : 'Mode simulasi lokal'
              }
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isConnectedApi ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {isConnectedApi ? 'Google Sheets' : 'Simulasi'}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Right: Refresh & Pengaturan API */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isSyncing}
          aria-label="Refresh data"
          className="min-h-[44px] sm:min-h-[48px] inline-flex items-center gap-2 px-3 sm:px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 transition-all whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 ${isSyncing ? 'animate-spin text-cyan-600' : 'text-slate-500'}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">
            {isSyncing ? 'Sinkron...' : 'Refresh'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenApiSettings}
          aria-label="Pengaturan API"
          className="min-h-[44px] sm:min-h-[48px] inline-flex items-center gap-2 px-3 sm:px-4 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Pengaturan API</span>
          <span className="sm:hidden">API</span>
        </button>
      </div>
    </header>
  );
}
