import { useEffect, useState } from 'react';
import { Cloud, Plus, Save, Wrench, X } from 'lucide-react';
import type { Layanan } from '../types/washplate';
import { isValidApiUrl } from '../config/api';

interface PengaturanPageProps {
  apiUrl: string;
  loyaltiTarget: number;
  layananList: Layanan[];
  onOpenApiModal: () => void;
  onAddLayanan: (payload: {
    nama_layanan: string;
    harga_motor: number;
    harga_mobil: number;
    harga_suv: number;
    estimasi_menit: number;
  }) => Promise<void>;
  onUpdateLayanan: (payload: {
    id_layanan: string;
    nama_layanan: string;
    harga_motor: number;
    harga_mobil: number;
    harga_suv: number;
    estimasi_menit: number;
    aktif: 'YA' | 'TIDAK';
  }) => Promise<void>;
}

export function PengaturanPage({
  apiUrl,
  loyaltiTarget,
  layananList,
  onOpenApiModal,
  onAddLayanan,
  onUpdateLayanan,
}: PengaturanPageProps) {
  const [drafts, setDrafts] = useState<Record<string, Layanan>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Add new service state
  const [newNama, setNewNama] = useState('');
  const [newMotor, setNewMotor] = useState('15000');
  const [newMobil, setNewMobil] = useState('35000');
  const [newSuv, setNewSuv] = useState('45000');
  const [newMenit, setNewMenit] = useState('30');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const next: Record<string, Layanan> = {};
    for (const l of layananList) next[l.id_layanan] = { ...l };
    setDrafts(next);
  }, [layananList]);

  const updateDraft = (id: string, patch: Partial<Layanan>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? layananList.find((x) => x.id_layanan === id)!), ...patch },
    }));
  };

  const handleSaveRow = async (id: string) => {
    const row = drafts[id];
    if (!row) return;
    setSavingId(id);
    try {
      await onUpdateLayanan({
        id_layanan: row.id_layanan,
        nama_layanan: row.nama_layanan,
        harga_motor: Number(row.harga_motor) || 0,
        harga_mobil: Number(row.harga_mobil) || 0,
        harga_suv: Number(row.harga_suv) || 0,
        estimasi_menit: Math.max(5, Number(row.estimasi_menit) || 20),
        aktif: row.aktif,
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama.trim()) return;
    setAdding(true);
    try {
      await onAddLayanan({
        nama_layanan: newNama.trim(),
        harga_motor: Math.max(0, Number(newMotor) || 0),
        harga_mobil: Math.max(0, Number(newMobil) || 0),
        harga_suv: Math.max(0, Number(newSuv) || 0),
        estimasi_menit: Math.max(5, Number(newMenit) || 25),
      });
      setAddOpen(false);
      setNewNama('');
    } finally {
      setAdding(false);
    }
  };

  const connected = isValidApiUrl(apiUrl);

  return (
    <div className="space-y-5">
      {/* API & Loyalti Config Summary Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Cloud className="w-5 h-5 text-cyan-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5 text-sm">
            <h2 className="font-bold text-slate-900">
              Koneksi Google Sheets & Target Loyalti
            </h2>
            <p className="text-xs text-slate-600">
              Status:{' '}
              <strong className={connected ? 'text-emerald-700' : 'text-slate-700'}>
                {connected ? 'Tersinkron Google Sheets' : 'Mode Simulasi Lokal'}
              </strong>{' '}
              · Target Loyalti: <strong>{loyaltiTarget}x cuci</strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenApiModal}
          className="min-h-[48px] px-4 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 whitespace-nowrap"
        >
          Ubah Pengaturan API
        </button>
      </section>

      {/* Layanan & Harga Management */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-cyan-600" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Layanan & Harga
              </h2>
              <p className="text-xs text-slate-500">
                Isi harga 0 jika paket tidak tersedia untuk jenis kendaraan tertentu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-cyan-600 text-white text-sm font-bold hover:bg-cyan-700 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>+ Tambah Layanan Baru</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200">
          {layananList.map((orig) => {
            const row = drafts[orig.id_layanan] ?? orig;
            const isSaving = savingId === row.id_layanan;
            return (
              <div key={row.id_layanan} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                    <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-slate-100 text-slate-700">
                      {row.id_layanan}
                    </span>
                    <input
                      type="text"
                      value={row.nama_layanan}
                      onChange={(e) =>
                        updateDraft(row.id_layanan, { nama_layanan: e.target.value })
                      }
                      aria-label={`Nama layanan ${row.id_layanan}`}
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-900"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
                      <input
                        type="checkbox"
                        checked={row.aktif === 'YA'}
                        onChange={(e) =>
                          updateDraft(row.id_layanan, {
                            aktif: e.target.checked ? 'YA' : 'TIDAK',
                          })
                        }
                        className="w-5 h-5 accent-cyan-600 rounded"
                      />
                      <span className="text-xs font-bold text-slate-700">
                        Aktif ({row.aktif})
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveRow(row.id_layanan)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label
                      htmlFor={`svc-${row.id_layanan}-motor`}
                      className="block text-[11px] font-semibold text-slate-500 mb-1"
                    >
                      Harga Motor (Rp)
                    </label>
                    <input
                      id={`svc-${row.id_layanan}-motor`}
                      type="number"
                      min={0}
                      step={1000}
                      value={row.harga_motor}
                      onChange={(e) =>
                        updateDraft(row.id_layanan, {
                          harga_motor: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`svc-${row.id_layanan}-mobil`}
                      className="block text-[11px] font-semibold text-slate-500 mb-1"
                    >
                      Harga Mobil (Rp)
                    </label>
                    <input
                      id={`svc-${row.id_layanan}-mobil`}
                      type="number"
                      min={0}
                      step={1000}
                      value={row.harga_mobil}
                      onChange={(e) =>
                        updateDraft(row.id_layanan, {
                          harga_mobil: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`svc-${row.id_layanan}-suv`}
                      className="block text-[11px] font-semibold text-slate-500 mb-1"
                    >
                      Harga SUV (Rp)
                    </label>
                    <input
                      id={`svc-${row.id_layanan}-suv`}
                      type="number"
                      min={0}
                      step={1000}
                      value={row.harga_suv}
                      onChange={(e) =>
                        updateDraft(row.id_layanan, {
                          harga_suv: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`svc-${row.id_layanan}-menit`}
                      className="block text-[11px] font-semibold text-slate-500 mb-1"
                    >
                      Estimasi (Menit)
                    </label>
                    <input
                      id={`svc-${row.id_layanan}-menit`}
                      type="number"
                      min={5}
                      step={5}
                      value={row.estimasi_menit}
                      onChange={(e) =>
                        updateDraft(row.id_layanan, {
                          estimasi_menit: Number(e.target.value) || 10,
                        })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Add Service Modal */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-service-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="add-service-title" className="text-base font-bold text-slate-900">
                Tambah Layanan Baru
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Tutup modal layanan"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateService} className="p-5 space-y-3.5">
              <div>
                <label
                  htmlFor="new-svc-nama"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Layanan *
                </label>
                <input
                  id="new-svc-nama"
                  type="text"
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  placeholder="Contoh: Coating Jamur Kaca"
                  required
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-svc-motor"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Harga Motor (Rp)
                  </label>
                  <input
                    id="new-svc-motor"
                    type="number"
                    min={0}
                    step={1000}
                    value={newMotor}
                    onChange={(e) => setNewMotor(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-svc-mobil"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Harga Mobil (Rp)
                  </label>
                  <input
                    id="new-svc-mobil"
                    type="number"
                    min={0}
                    step={1000}
                    value={newMobil}
                    onChange={(e) => setNewMobil(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-svc-suv"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Harga SUV (Rp)
                  </label>
                  <input
                    id="new-svc-suv"
                    type="number"
                    min={0}
                    step={1000}
                    value={newSuv}
                    onChange={(e) => setNewSuv(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-svc-menit"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Estimasi (Menit)
                  </label>
                  <input
                    id="new-svc-menit"
                    type="number"
                    min={5}
                    step={5}
                    value={newMenit}
                    onChange={(e) => setNewMenit(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="min-h-[48px] px-4 rounded-xl bg-cyan-600 text-white text-sm font-bold hover:bg-cyan-700 disabled:opacity-60"
                >
                  {adding ? 'Menyimpan...' : 'Tambah Layanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
