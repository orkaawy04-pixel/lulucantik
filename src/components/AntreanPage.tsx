import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  CreditCard,
  MessageCircle,
  Printer,
  XCircle,
} from 'lucide-react';
import type { MetodeBayar, StatusCuci, Transaksi } from '../types/washplate';
import {
  buildWhatsAppReadyUrl,
  formatPlat,
  formatRupiah,
  getNextQueueStatus,
  getTodayDateString,
} from '../utils/washplateLogic';

interface AntreanPageProps {
  transaksiList: Transaksi[];
  onAdvanceStatus: (kodeOrder: string, nextStatus: StatusCuci) => Promise<void>;
  onMarkPaid: (kodeOrder: string, metode: MetodeBayar) => Promise<void>;
  onViewReceipt: (trx: Transaksi) => void;
}

type FilterStatus = 'Semua' | StatusCuci;

const FILTER_TABS: FilterStatus[] = ['Semua', 'Antre', 'Dicuci', 'Selesai', 'Batal'];
const PAYMENT_METHODS: MetodeBayar[] = ['Tunai', 'QRIS', 'Transfer'];

function washBadgeClasses(status: StatusCuci): string {
  switch (status) {
    case 'Antre':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'Dicuci':
      return 'bg-cyan-50 text-cyan-800 border-cyan-200';
    case 'Selesai':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Batal':
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export function AntreanPage({
  transaksiList,
  onAdvanceStatus,
  onMarkPaid,
  onViewReceipt,
}: AntreanPageProps) {
  const [filter, setFilter] = useState<FilterStatus>('Semua');
  const [busyOrder, setBusyOrder] = useState<string | null>(null);
  const [payingOrder, setPayingOrder] = useState<Transaksi | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<MetodeBayar>('QRIS');
  const [cancelTarget, setCancelTarget] = useState<Transaksi | null>(null);

  const todayStr = getTodayDateString();

  const todayOrders = useMemo(
    () =>
      transaksiList
        .filter((t) => t.tanggal === todayStr)
        .sort((a, b) => b.jam.localeCompare(a.jam)),
    [transaksiList, todayStr]
  );

  const counts = useMemo(() => {
    const map: Record<FilterStatus, number> = {
      Semua: todayOrders.length,
      Antre: 0,
      Dicuci: 0,
      Selesai: 0,
      Batal: 0,
    };
    for (const o of todayOrders) {
      map[o.status_cuci] = (map[o.status_cuci] || 0) + 1;
    }
    return map;
  }, [todayOrders]);

  const filteredOrders = useMemo(
    () =>
      filter === 'Semua'
        ? todayOrders
        : todayOrders.filter((o) => o.status_cuci === filter),
    [todayOrders, filter]
  );

  const handleAdvance = async (trx: Transaksi) => {
    const next = getNextQueueStatus(trx.status_cuci);
    if (!next) return;
    setBusyOrder(trx.kode_order);
    try {
      await onAdvanceStatus(trx.kode_order, next);
    } finally {
      setBusyOrder(null);
    }
  };

  const handleConfirmPay = async () => {
    if (!payingOrder) return;
    setBusyOrder(payingOrder.kode_order);
    try {
      await onMarkPaid(payingOrder.kode_order, selectedPayMethod);
      setPayingOrder(null);
    } finally {
      setBusyOrder(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyOrder(cancelTarget.kode_order);
    try {
      await onAdvanceStatus(cancelTarget.kode_order, 'Batal');
      setCancelTarget(null);
    } finally {
      setBusyOrder(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3 sm:p-4">
        <div
          role="tablist"
          aria-label="Filter status antrean hari ini"
          className="flex flex-wrap gap-1.5"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab)}
                className={`min-h-[48px] px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Order Cards */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-1.5">
          <p className="text-sm font-bold text-slate-800">
            Belum ada pesanan hari ini pada status ini
          </p>
          <p className="text-xs text-slate-500">
            Pesanan baru dari halaman Kasir akan langsung muncul di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredOrders.map((trx) => {
            const nextStatus = getNextQueueStatus(trx.status_cuci);
            const isBusy = busyOrder === trx.kode_order;

            return (
              <article
                key={trx.kode_order}
                className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-extrabold text-base px-3 py-1 rounded-lg bg-white border-2 border-slate-900 text-slate-950 tracking-wider">
                      {formatPlat(trx.plat_nomor)}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${washBadgeClasses(
                        trx.status_cuci
                      )}`}
                    >
                      {trx.status_cuci}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
                        trx.status_bayar === 'Lunas'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : trx.status_bayar === 'Belum Bayar'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {trx.status_bayar}
                      {trx.metode_bayar ? ` · ${trx.metode_bayar}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {trx.jam} · {trx.kode_order}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">
                      {trx.nama_pelanggan}{' '}
                      <span className="font-normal text-slate-500">
                        · {trx.jenis_kendaraan}
                      </span>
                    </p>
                    <p className="text-xs font-semibold text-cyan-700 mt-0.5">
                      {trx.nama_layanan}
                    </p>
                  </div>
                  <p className="font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatRupiah(trx.total_harga)}
                  </p>
                </div>

                {/* Touch-Friendly 48px+ Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  {nextStatus && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdvance(trx)}
                      className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl bg-cyan-600 text-white text-xs sm:text-sm font-bold hover:bg-cyan-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      <span>
                        {nextStatus === 'Dicuci' ? 'Mulai Cuci' : 'Tandai Selesai'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  {trx.status_bayar === 'Belum Bayar' &&
                    trx.status_cuci !== 'Batal' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setSelectedPayMethod('QRIS');
                          setPayingOrder(trx);
                        }}
                        className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                        <span>Terima Pembayaran</span>
                      </button>
                    )}

                  {trx.status_cuci === 'Selesai' && (
                    <a
                      href={buildWhatsAppReadyUrl(trx)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl border border-emerald-600 bg-emerald-50 text-emerald-800 text-xs sm:text-sm font-bold hover:bg-emerald-100 whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Kabari via WhatsApp</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => onViewReceipt(trx)}
                    className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Lihat Struk</span>
                  </button>

                  {trx.status_cuci !== 'Batal' && trx.status_cuci !== 'Selesai' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setCancelTarget(trx)}
                      className="min-h-[48px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold hover:bg-rose-50 whitespace-nowrap"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Batalkan</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Payment Settlement Modal */}
      {payingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-2xl">
            <h2 id="pay-modal-title" className="text-base font-bold text-slate-900">
              Terima Pembayaran · {formatPlat(payingOrder.plat_nomor)}
            </h2>
            <p className="text-sm text-slate-600">
              Total tagihan:{' '}
              <strong className="font-mono text-slate-900">
                {formatRupiah(payingOrder.total_harga)}
              </strong>
            </p>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedPayMethod(m)}
                  className={`min-h-[48px] rounded-xl border text-xs font-bold ${
                    selectedPayMethod === m
                      ? 'border-cyan-600 bg-cyan-600 text-white'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayingOrder(null)}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyOrder === payingOrder.kode_order}
                onClick={handleConfirmPay}
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
              >
                Lunaskan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-2xl">
            <h2 id="cancel-modal-title" className="text-base font-bold text-slate-900">
              Batalkan Pesanan {cancelTarget.kode_order}?
            </h2>
            <p className="text-sm text-slate-600">
              Kendaraan{' '}
              <strong className="font-mono">
                {formatPlat(cancelTarget.plat_nomor)}
              </strong>{' '}
              akan ditandai Batal dan tidak dihitung dalam omzet maupun kunjungan.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={busyOrder === cancelTarget.kode_order}
                onClick={handleConfirmCancel}
                className="flex-1 min-h-[48px] rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700"
              >
                Ya, Batalkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
