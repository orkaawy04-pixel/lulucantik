import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, Settings } from 'lucide-react';
import {
  DEFAULT_API_URL,
  STORAGE_KEYS,
  fetchSheetData,
  getSavedApiUrl,
  getSavedLoyaltiTarget,
  isValidApiUrl,
  postSheetAction,
  saveApiUrl,
  saveLoyaltiTarget,
} from './config/api';
import { createDemoSeedData } from './data/seedData';
import type {
  AppPage,
  SheetActionPayload,
  Transaksi,
  WashPlateDataState,
} from './types/washplate';
import { applyDemoAction } from './utils/washplateLogic';
import { DesktopSidebar, MobileBottomNav } from './components/Sidebar';
import { HeaderBar } from './components/HeaderBar';
import { KasirPage } from './components/KasirPage';
import { AntreanPage } from './components/AntreanPage';
import { PelangganPage } from './components/PelangganPage';
import { LaporanPage } from './components/LaporanPage';
import { PengaturanPage } from './components/PengaturanPage';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { ThermalReceiptModal } from './components/ThermalReceiptModal';
import { ToastNotification, type ToastItem } from './components/ToastNotification';

function loadInitialDemoState(loyaltiTarget: number): WashPlateDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_STATE);
    if (raw) {
      const parsed = JSON.parse(raw) as WashPlateDataState;
      if (
        parsed &&
        Array.isArray(parsed.layanan) &&
        Array.isArray(parsed.pelanggan) &&
        Array.isArray(parsed.transaksi)
      ) {
        return {
          ...parsed,
          loyalti_target: loyaltiTarget,
        };
      }
    }
  } catch {
    // Ignore storage read failure
  }
  return createDemoSeedData(loyaltiTarget);
}

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => getSavedApiUrl());
  const [loyaltiTarget, setLoyaltiTarget] = useState<number>(() =>
    getSavedLoyaltiTarget()
  );
  const isConnectedApi = isValidApiUrl(apiUrl);

  const [dataState, setDataState] = useState<WashPlateDataState>(() =>
    isValidApiUrl(getSavedApiUrl())
      ? createDemoSeedData(getSavedLoyaltiTarget())
      : loadInitialDemoState(getSavedLoyaltiTarget())
  );
  const [activePage, setActivePage] = useState<AppPage>('kasir');
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [receiptTrx, setReceiptTrx] = useState<Transaksi | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist local demo state
  useEffect(() => {
    if (!isConnectedApi) {
      try {
        localStorage.setItem(STORAGE_KEYS.DEMO_STATE, JSON.stringify(dataState));
      } catch {
        // Ignore storage errors
      }
    }
  }, [dataState, isConnectedApi]);

  const syncFromSheets = useCallback(
    async (targetUrl: string, showSuccessToast = true) => {
      if (!isValidApiUrl(targetUrl)) return;
      setIsSyncing(true);
      try {
        const res = await fetchSheetData(targetUrl);
        setDataState({
          loyalti_target: res.loyalti_target || loyaltiTarget,
          layanan: res.layanan || [],
          pelanggan: res.pelanggan || [],
          transaksi: res.transaksi || [],
        });
        if (showSuccessToast) {
          pushToast('success', 'Data tersinkron dengan Google Sheets.');
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal memuat data Google Sheets.';
        pushToast('error', msg);
        throw err;
      } finally {
        setIsSyncing(false);
      }
    },
    [loyaltiTarget, pushToast]
  );

  // Sync on initial load if API URL is configured
  useEffect(() => {
    if (isValidApiUrl(apiUrl)) {
      syncFromSheets(apiUrl, false).catch(() => {});
    }
  }, [apiUrl, syncFromSheets]);

  // Auto-refresh every 30 seconds while cashier is on Antrean Cuci page
  useEffect(() => {
    if (activePage !== 'antrean' || !isValidApiUrl(apiUrl)) return;
    const interval = setInterval(() => {
      syncFromSheets(apiUrl, false).catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, [activePage, apiUrl, syncFromSheets]);

  const runAction = useCallback(
    async (
      payload: SheetActionPayload
    ): Promise<{ ok: boolean; createdOrder?: Transaksi }> => {
      if (isValidApiUrl(apiUrl)) {
        setIsSyncing(true);
        try {
          const res = await postSheetAction(apiUrl, payload);
          const nextTransaksi = res.transaksi ?? dataState.transaksi;
          setDataState({
            loyalti_target: res.loyalti_target || loyaltiTarget,
            layanan: res.layanan ?? dataState.layanan,
            pelanggan: res.pelanggan ?? dataState.pelanggan,
            transaksi: nextTransaksi,
          });
          const createdOrder = res.kode_order
            ? nextTransaksi.find((t) => t.kode_order === res.kode_order) ??
              nextTransaksi[0]
            : undefined;
          pushToast(
            'success',
            res.message ||
              (res.kode_order
                ? `Order ${res.kode_order} berhasil disimpan.`
                : 'Berhasil disimpan.')
          );
          return { ok: true, createdOrder };
        } catch (err) {
          pushToast(
            'error',
            err instanceof Error ? err.message : 'Gagal menyimpan ke Google Sheets.'
          );
          return { ok: false };
        } finally {
          setIsSyncing(false);
        }
      }

      // Demo simulation engine
      try {
        const result = applyDemoAction(
          { ...dataState, loyalti_target: loyaltiTarget },
          payload
        );
        setDataState(result.nextState);
        pushToast('success', result.message);
        const createdOrder = result.kode_order
          ? result.nextState.transaksi.find(
              (t) => t.kode_order === result.kode_order
            ) ?? result.nextState.transaksi[0]
          : undefined;
        return { ok: true, createdOrder };
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal memproses data.'
        );
        return { ok: false };
      }
    },
    [apiUrl, dataState, loyaltiTarget, pushToast]
  );

  const handleSaveSettings = async (nextUrl: string, nextTarget: number) => {
    const savedUrl = saveApiUrl(nextUrl);
    const savedTarget = saveLoyaltiTarget(nextTarget);
    setApiUrl(savedUrl);
    setLoyaltiTarget(savedTarget);

    if (isValidApiUrl(savedUrl)) {
      await syncFromSheets(savedUrl, true);
    } else {
      setDataState((prev) => ({
        ...prev,
        loyalti_target: savedTarget,
      }));
      pushToast('info', 'Mode simulasi lokal aktif dengan target loyalti diperbarui.');
    }
  };

  const handleResetDemo = () => {
    const fresh = createDemoSeedData(10);
    saveApiUrl(DEFAULT_API_URL);
    saveLoyaltiTarget(10);
    setApiUrl(DEFAULT_API_URL);
    setLoyaltiTarget(10);
    setDataState(fresh);
    try {
      localStorage.setItem(STORAGE_KEYS.DEMO_STATE, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    pushToast('info', 'Data simulasi demo berhasil direset.');
  };

  const activeQueueCount = useMemo(
    () =>
      dataState.transaksi.filter(
        (t) => t.status_cuci === 'Antre' || t.status_cuci === 'Dicuci'
      ).length,
    [dataState.transaksi]
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <DesktopSidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        activeQueueCount={activeQueueCount}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        <HeaderBar
          activePage={activePage}
          isConnectedApi={isConnectedApi}
          isSyncing={isSyncing}
          onRefresh={() => {
            if (isConnectedApi) {
              syncFromSheets(apiUrl, true).catch(() => {});
            } else {
              pushToast('info', 'Mode simulasi aktif. Data lokal sudah terbaru.');
            }
          }}
          onOpenApiSettings={() => setApiModalOpen(true)}
        />

        <main className="flex-1 p-3 sm:p-6 max-w-6xl w-full mx-auto space-y-4">
          {/* Demo Mode Guidance Banner */}
          {!isConnectedApi && (
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50/90 p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-cyan-950">
                <Info className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span>
                  <strong>Mode Simulasi Lokal:</strong> URL Google Apps Script belum
                  diisi. Coba plat{' '}
                  <span className="font-mono font-bold">L 1234 AB</span> (stempel 8) atau{' '}
                  <span className="font-mono font-bold">L 5678 XY</span> (stempel 3).
                </span>
              </div>
              <button
                type="button"
                onClick={() => setApiModalOpen(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-cyan-600 text-white text-xs font-bold hover:bg-cyan-700 whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Atur URL API</span>
              </button>
            </div>
          )}

          {activePage === 'kasir' && (
            <KasirPage
              loyaltiTarget={loyaltiTarget}
              layananList={dataState.layanan}
              pelangganList={dataState.pelanggan}
              transaksiList={dataState.transaksi}
              onToast={pushToast}
              onSubmitOrder={async (payload) => {
                const res = await runAction({
                  action: 'add_order',
                  ...payload,
                });
                if (res.ok && res.createdOrder) {
                  setReceiptTrx(res.createdOrder);
                }
                return res.ok;
              }}
            />
          )}

          {activePage === 'antrean' && (
            <AntreanPage
              transaksiList={dataState.transaksi}
              onAdvanceStatus={async (kode_order, status_cuci) => {
                await runAction({
                  action: 'update_order',
                  kode_order,
                  status_cuci,
                });
              }}
              onMarkPaid={async (kode_order, metode_bayar) => {
                await runAction({
                  action: 'update_order',
                  kode_order,
                  lunaskan: true,
                  metode_bayar,
                });
              }}
              onViewReceipt={(trx) => setReceiptTrx(trx)}
            />
          )}

          {activePage === 'pelanggan' && (
            <PelangganPage
              loyaltiTarget={loyaltiTarget}
              pelangganList={dataState.pelanggan}
              transaksiList={dataState.transaksi}
              onUpsertCustomer={async (payload) => {
                await runAction({
                  action: 'upsert_customer',
                  ...payload,
                });
              }}
            />
          )}

          {activePage === 'laporan' && (
            <LaporanPage
              pelangganList={dataState.pelanggan}
              transaksiList={dataState.transaksi}
            />
          )}

          {activePage === 'pengaturan' && (
            <PengaturanPage
              apiUrl={apiUrl}
              loyaltiTarget={loyaltiTarget}
              layananList={dataState.layanan}
              onOpenApiModal={() => setApiModalOpen(true)}
              onAddLayanan={async (payload) => {
                await runAction({
                  action: 'add_layanan',
                  ...payload,
                });
              }}
              onUpdateLayanan={async (payload) => {
                await runAction({
                  action: 'update_layanan',
                  ...payload,
                });
              }}
            />
          )}
        </main>
      </div>

      <MobileBottomNav
        activePage={activePage}
        onSelectPage={setActivePage}
        activeQueueCount={activeQueueCount}
      />

      <ApiSettingsModal
        isOpen={apiModalOpen}
        currentApiUrl={apiUrl}
        currentLoyaltiTarget={loyaltiTarget}
        onClose={() => setApiModalOpen(false)}
        onSaveSettings={handleSaveSettings}
        onResetDemoData={handleResetDemo}
      />

      <ThermalReceiptModal
        transaction={receiptTrx}
        onClose={() => setReceiptTrx(null)}
      />

      <ToastNotification toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
