import { useMemo, useState } from 'react';
import { Award, Plus, Save, Search, X } from 'lucide-react';
import type { JenisKendaraan, Pelanggan, Transaksi } from '../types/washplate';
import {
  formatPlat,
  formatRupiah,
  normalizePlat,
} from '../utils/washplateLogic';

interface PelangganPageProps {
  loyaltiTarget: number;
  pelangganList: Pelanggan[];
  transaksiList: Transaksi[];
  onUpsertCustomer: (payload: {
    plat_nomor: string;
    nama_pelanggan: string;
    no_wa: string;
    jenis_kendaraan: JenisKendaraan;
    merek_model: string;
    catatan: string;
  }) => Promise<void>;
}

export function PelangganPage({
  loyaltiTarget,
  pelangganList,
  transaksiList,
  onUpsertCustomer,
}: PelangganPageProps) {
  const [search, setSearch] = useState('');
  const [modalCustomer, setModalCustomer] = useState<Pelanggan | null>(null);
  const [isNewMode, setIsNewMode] = useState(false);

  // Form state inside modal
  const [platNomor, setPlatNomor] = useState('');
  const [nama, setNama] = useState('');
  const [noWa, setNoWa] = useState('');
  const [jenis, setJenis] = useState<JenisKendaraan>('Mobil');
  const [merek, setMerek] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qNorm = normalizePlat(search);
    if (!q) return pelangganList;
    return pelangganList.filter(
      (p) =>
        (qNorm && normalizePlat(p.plat_nomor).includes(qNorm)) ||
        p.nama_pelanggan.toLowerCase().includes(q) ||
        p.no_wa.toLowerCase().includes(q)
    );
  }, [pelangganList, search]);

  const customerOrders = useMemo(() => {
    if (!modalCustomer) return [];
    const norm = normalizePlat(modalCustomer.plat_nomor);
    return transaksiList
      .filter((t) => normalizePlat(t.plat_nomor) === norm)
      .sort((a, b) => `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`));
  }, [modalCustomer, transaksiList]);

  const openEditModal = (cust: Pelanggan) => {
    setIsNewMode(false);
    setModalCustomer(cust);
    setPlatNomor(formatPlat(cust.plat_nomor));
    setNama(cust.nama_pelanggan);
    setNoWa(cust.no_wa);
    setJenis(cust.jenis_kendaraan);
    setMerek(cust.merek_model);
    setCatatan(cust.catatan || '');
  };

  const openNewModal = () => {
    setIsNewMode(true);
    setModalCustomer({
      plat_nomor: '',
      nama_pelanggan: '',
      no_wa: '',
      jenis_kendaraan: 'Mobil',
      merek_model: '',
      total_kunjungan: 0,
      stempel: 0,
      total_belanja: 0,
      terakhir_kunjung: '-',
      catatan: '',
    });
    setPlatNomor('');
    setNama('');
    setNoWa('');
    setJenis('Mobil');
    setMerek('');
    setCatatan('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizePlat(platNomor);
    if (!norm) return;
    setSaving(true);
    try {
      await onUpsertCustomer({
        plat_nomor: norm,
        nama_pelanggan: nama.trim(),
        no_wa: noWa.trim(),
        jenis_kendaraan: jenis,
        merek_model: merek.trim(),
        catatan: catatan.trim(),
      });
      setModalCustomer(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search + Add Customer */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari plat nomor, nama, atau no. WA..."
            aria-label="Cari pelanggan"
            className="w-full min-h-[48px] rounded-xl border border-slate-300 pl-10 pr-4 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-cyan-600 text-white text-sm font-bold hover:bg-cyan-700 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Pelanggan</span>
        </button>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            Pelanggan tidak ditemukan.
          </div>
        ) : (
          filtered.map((cust) => {
            const pct = Math.min(
              100,
              Math.round((cust.stempel / Math.max(1, loyaltiTarget)) * 100)
            );
            return (
              <button
                key={cust.plat_nomor}
                type="button"
                onClick={() => openEditModal(cust)}
                className="w-full text-left rounded-2xl bg-white border border-slate-200 p-4 space-y-3 hover:border-cyan-300 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-sm px-2.5 py-1 rounded-lg border-2 border-slate-900 bg-white text-slate-900">
                    {formatPlat(cust.plat_nomor)}
                  </span>
                  <span className="text-xs font-mono font-bold text-cyan-700 tabular-nums">
                    {cust.total_kunjungan}x · {formatRupiah(cust.total_belanja)}
                  </span>
                </div>
                <div>
                  <p className="font-bold text-slate-900">{cust.nama_pelanggan}</p>
                  <p className="text-xs text-slate-500">
                    {cust.jenis_kendaraan} · {cust.merek_model} · Terakhir:{' '}
                    {cust.terakhir_kunjung}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-600 tabular-nums">
                    <span>Stempel Loyalti</span>
                    <span>
                      {cust.stempel} / {loyaltiTarget}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-cyan-600 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                <th className="py-3.5 px-4">Plat Nomor</th>
                <th className="py-3.5 px-4">Nama & No. WA</th>
                <th className="py-3.5 px-4">Kendaraan</th>
                <th className="py-3.5 px-4 text-right">Kunjungan</th>
                <th className="py-3.5 px-4">Stempel Loyalti</th>
                <th className="py-3.5 px-4 text-right">Total Belanja</th>
                <th className="py-3.5 px-4 text-right">Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Pelanggan tidak ditemukan.
                  </td>
                </tr>
              ) : (
                filtered.map((cust) => {
                  const pct = Math.min(
                    100,
                    Math.round((cust.stempel / Math.max(1, loyaltiTarget)) * 100)
                  );
                  return (
                    <tr
                      key={cust.plat_nomor}
                      onClick={() => openEditModal(cust)}
                      className="cursor-pointer hover:bg-cyan-50/50 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-lg border-2 border-slate-900 bg-white text-slate-900">
                          {formatPlat(cust.plat_nomor)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">
                          {cust.nama_pelanggan}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {cust.no_wa || '-'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-800">
                          {cust.jenis_kendaraan}
                        </p>
                        <p className="text-xs text-slate-500">{cust.merek_model}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums">
                        {cust.total_kunjungan}x
                      </td>
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="space-y-1">
                          <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                            {cust.stempel} / {loyaltiTarget}
                          </span>
                          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-cyan-600 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatRupiah(cust.total_belanja)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-mono text-slate-500 tabular-nums">
                        {cust.terakhir_kunjung}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail + Edit + History Modal */}
      {modalCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cust-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="cust-detail-title" className="text-base font-bold text-slate-900">
                {isNewMode
                  ? 'Tambah Pelanggan Baru'
                  : `Detail & Profil · ${formatPlat(modalCustomer.plat_nomor)}`}
              </h2>
              <button
                type="button"
                onClick={() => setModalCustomer(null)}
                aria-label="Tutup modal pelanggan"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {!isNewMode && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 tabular-nums">
                    <Award className="w-4 h-4 text-cyan-600" aria-hidden="true" />
                    <span>
                      Stempel: {modalCustomer.stempel} / {loyaltiTarget} ·{' '}
                      {modalCustomer.total_kunjungan}x Kunjungan
                    </span>
                  </span>
                  <span className="font-mono font-bold text-cyan-700 tabular-nums">
                    Total Belanja: {formatRupiah(modalCustomer.total_belanja)}
                  </span>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="cust-modal-plat"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Plat Nomor *
                    </label>
                    <input
                      id="cust-modal-plat"
                      type="text"
                      value={platNomor}
                      onChange={(e) => setPlatNomor(e.target.value.toUpperCase())}
                      required
                      disabled={!isNewMode}
                      className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 font-mono font-bold uppercase text-slate-900 disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cust-modal-jenis"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Jenis Kendaraan
                    </label>
                    <select
                      id="cust-modal-jenis"
                      value={jenis}
                      onChange={(e) => setJenis(e.target.value as JenisKendaraan)}
                      className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm bg-white"
                    >
                      <option value="Motor">Motor</option>
                      <option value="Mobil">Mobil</option>
                      <option value="SUV">SUV</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="cust-modal-nama"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Pelanggan
                    </label>
                    <input
                      id="cust-modal-nama"
                      type="text"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cust-modal-wa"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      No. WhatsApp
                    </label>
                    <input
                      id="cust-modal-wa"
                      type="tel"
                      value={noWa}
                      onChange={(e) => setNoWa(e.target.value)}
                      className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cust-modal-merek"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Merek / Model Kendaraan
                  </label>
                  <input
                    id="cust-modal-merek"
                    type="text"
                    value={merek}
                    onChange={(e) => setMerek(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-modal-catatan"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Catatan Preferensi Pelanggan
                  </label>
                  <textarea
                    id="cust-modal-catatan"
                    rows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalCustomer(null)}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl bg-cyan-600 text-white text-sm font-bold hover:bg-cyan-700 disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
                  </button>
                </div>
              </form>

              {!isNewMode && (
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Riwayat Transaksi ({customerOrders.length})
                  </h3>
                  {customerOrders.length === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada riwayat transaksi.</p>
                  ) : (
                    <div className="space-y-2">
                      {customerOrders.map((o) => (
                        <div
                          key={o.kode_order}
                          className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {o.nama_layanan} ({o.status_cuci})
                            </p>
                            <p className="text-slate-500 font-mono tabular-nums">
                              {o.kode_order} · {o.tanggal} {o.jam}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-bold text-slate-900 tabular-nums">
                              {formatRupiah(o.total_harga)}
                            </p>
                            <p className="text-[11px] text-slate-500">{o.status_bayar}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
