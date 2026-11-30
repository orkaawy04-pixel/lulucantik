import { MessageCircle, Printer, X } from 'lucide-react';
import type { Transaksi } from '../types/washplate';
import {
  buildWhatsAppReadyUrl,
  formatPlat,
  formatRupiah,
} from '../utils/washplateLogic';

interface ThermalReceiptModalProps {
  transaction: Transaksi | null;
  onClose: () => void;
}

export function ThermalReceiptModal({
  transaction,
  onClose,
}: ThermalReceiptModalProps) {
  if (!transaction) return null;

  const waUrl = buildWhatsAppReadyUrl(transaction);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="thermal-receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h2 id="thermal-receipt-title" className="text-base font-bold text-slate-900">
            Struk Thermal 58mm
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 overflow-y-auto flex justify-center">
          <div
            id="thermal-receipt-58mm"
            className="w-[240px] bg-white border border-slate-200 p-4 font-mono text-[11px] text-slate-900 shadow-sm space-y-2.5"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
              <p className="text-sm font-extrabold tracking-wide">WASHPLATE</p>
              <p className="text-[10px] text-slate-600">
                Kasir Cuci Kendaraan
              </p>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2.5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Order</span>
                <span className="font-bold">{transaction.kode_order}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Waktu</span>
                <span className="tabular-nums">
                  {transaction.tanggal} {transaction.jam}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Plat</span>
                <span className="font-bold">{formatPlat(transaction.plat_nomor)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nama</span>
                <span className="text-right truncate">{transaction.nama_pelanggan}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Jenis</span>
                <span>{transaction.jenis_kendaraan}</span>
              </div>
              {transaction.petugas && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Petugas</span>
                  <span>{transaction.petugas}</span>
                </div>
              )}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2.5">
              <div className="flex justify-between gap-2">
                <span className="font-semibold">{transaction.nama_layanan}</span>
                <span className="tabular-nums shrink-0">
                  {formatRupiah(transaction.harga_dasar)}
                </span>
              </div>
              {transaction.diskon_loyalti > 0 && (
                <div className="flex justify-between gap-2 text-emerald-700">
                  <span>Diskon Loyalti</span>
                  <span className="tabular-nums">
                    -{formatRupiah(transaction.diskon_loyalti)}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-extrabold">
                <span>TOTAL</span>
                <span className="tabular-nums">
                  {formatRupiah(transaction.total_harga)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-600">
                <span>Status Bayar</span>
                <span className="font-semibold">
                  {transaction.status_bayar}
                  {transaction.metode_bayar ? ` (${transaction.metode_bayar})` : ''}
                </span>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2.5 text-center text-[10px] text-slate-500">
              <p>Terima kasih telah mencuci</p>
              <p>di WashPlate!</p>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row gap-2.5">
          {transaction.no_wa && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-emerald-600 text-emerald-700 text-sm font-semibold hover:bg-emerald-50"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>🖨️ Cetak Struk</span>
          </button>
        </div>
      </div>
    </div>
  );
}
