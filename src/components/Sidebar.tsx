import {
  BarChart3,
  Droplets,
  ListChecks,
  ScanLine,
  Settings,
  Users,
} from 'lucide-react';
import type { AppPage } from '../types/washplate';

interface NavigationShellProps {
  activePage: AppPage;
  onSelectPage: (page: AppPage) => void;
  activeQueueCount: number;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  mobileLabel: string;
  icon: typeof ScanLine;
}> = [
  { id: 'kasir', label: 'Kasir', mobileLabel: 'Kasir', icon: ScanLine },
  { id: 'antrean', label: 'Antrean Cuci', mobileLabel: 'Antrean', icon: ListChecks },
  { id: 'pelanggan', label: 'Pelanggan', mobileLabel: 'Pelanggan', icon: Users },
  { id: 'laporan', label: 'Laporan', mobileLabel: 'Laporan', icon: BarChart3 },
  { id: 'pengaturan', label: 'Pengaturan', mobileLabel: 'Atur', icon: Settings },
];

export function DesktopSidebar({
  activePage,
  onSelectPage,
  activeQueueCount,
}: NavigationShellProps) {
  return (
    <aside className="hidden md:block w-60 lg:w-64 shrink-0 border-r border-slate-200 bg-white">
      <div className="sticky top-0 h-screen flex flex-col">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0">
            <Droplets className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            WashPlate
          </span>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'antrean' && activeQueueCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded-md ${
                      active
                        ? 'bg-cyan-700 text-white'
                        : 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                    }`}
                  >
                    {activeQueueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

export function MobileBottomNav({
  activePage,
  onSelectPage,
  activeQueueCount,
}: NavigationShellProps) {
  return (
    <nav
      aria-label="Navigasi Bawah"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
    >
      <div className="grid grid-cols-5 h-16 items-center">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPage(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative min-h-[48px] h-full flex flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
                active ? 'text-cyan-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" aria-hidden="true" />
                {item.id === 'antrean' && activeQueueCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-cyan-600 text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {activeQueueCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold leading-tight tracking-tight whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
