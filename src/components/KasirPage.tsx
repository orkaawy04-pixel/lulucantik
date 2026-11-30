import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Loader2,
  Receipt,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import type {
  GeminiPlateScanResult,
  JenisKendaraan,
  Layanan,
  MetodeBayar,
  Pelanggan,
  Transaksi,
} from '../types/washplate';
import { scanPlateWithGemini } from '../config/api';
import { resizeImageToJpegBase64 } from '../utils/imageResize';
import {
  calculateLoyaltyPricing,
  findExactCustomer,
  findFuzzyCustomer,
  formatPlat,
  formatRupiah,
  getActiveServicesForVehicle,
  getAutocompleteCustomers,
  getLastOrderForCustomer,
  getServicePriceForVehicle,
  isValidIndonesianPlate,
  normalizePlat,
} from '../utils/washplateLogic';
import { LiveCameraModal } from './LiveCameraModal';

interface KasirPageProps {
  loyaltiTarget: number;
  layananList: Layanan[];
  pelangganList: Pelanggan[];
  transaksiList: Transaksi[];
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onSubmitOrder: (payload: {
    plat_nomor: string;
    nama_pelanggan: string;
    no_wa: string;
    jenis_kendaraan: JenisKendaraan;
    merek_model: string;
    id_layanan: string;
    langsung_bayar: boolean;
    metode_bayar: MetodeBayar;
    status_cuci: 'Antre';
    petugas: string;
  }) => Promise<boolean>;
}

const VEHICLE_TYPES: JenisKendaraan[] = ['Motor', 'Mobil', 'SUV'];
const PAYMENT_METHODS: MetodeBayar[] = ['Tunai', 'QRIS', 'Transfer'];

export function KasirPage({
  loyaltiTarget,
  layananList,
  pelangganList,
  transaksiList,
  onToast,
  onSubmitOrder,
}: KasirPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const plateInputRef = useRef<HTMLInputElement | null>(null);

  // Plate & OCR state
  const [plateInput, setPlateInput] = useState('');
  const [confirmedPlat, setConfirmedPlat] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanMeta, setScanMeta] = useState<GeminiPlateScanResult | null>(null);
  const [dismissedFuzzyPlat, setDismissedFuzzyPlat] = useState('');

  // Customer & Vehicle form state
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [noWa, setNoWa] = useState('');
  const [jenisKendaraan, setJenisKendaraan] = useState<JenisKendaraan>('Mobil');
  const [merekModel, setMerekModel] = useState('');

  // Order selection state
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [petugas, setPetugas] = useState('Andi');
  const [langsungBayar, setLangsungBayar] = useState(true);
  const [metodeBayar, setMetodeBayar] = useState<MetodeBayar>('QRIS');
  const [submitting, setSubmitting] = useState(false);

  // Autocomplete list while typing
  const autocompleteItems = useMemo(() => {
    if (!inputFocused || !plateInput.trim()) return [];
    const matches = getAutocompleteCustomers(pelangganList, plateInput, 5);
    if (
      matches.length === 1 &&
      normalizePlat(matches[0].plat_nomor) === normalizePlat(plateInput)
    ) {
      return [];
    }
    return matches;
  }, [inputFocused, plateInput, pelangganList]);

  // Customer matching ONLY after "Konfirmasi Plat"
  const exactCustomer = useMemo(
    () => (confirmedPlat ? findExactCustomer(pelangganList, confirmedPlat) : null),
    [confirmedPlat, pelangganList]
  );

  const fuzzyCustomer = useMemo(() => {
    if (!confirmedPlat || exactCustomer) return null;
    if (dismissedFuzzyPlat === confirmedPlat) return null;
    return findFuzzyCustomer(pelangganList, confirmedPlat, 1);
  }, [confirmedPlat, exactCustomer, dismissedFuzzyPlat, pelangganList]);

  const lastOrderForMatched = useMemo(
    () =>
      exactCustomer
        ? getLastOrderForCustomer(transaksiList, exactCustomer.plat_nomor)
        : null,
    [exactCustomer, transaksiList]
  );

  const availableServices = useMemo(
    () => getActiveServicesForVehicle(layananList, jenisKendaraan),
    [layananList, jenisKendaraan]
  );

  useEffect(() => {
    const valid = availableServices.some((s) => s.id_layanan === selectedServiceId);
    if (!valid && availableServices.length > 0) {
      setSelectedServiceId(availableServices[0].id_layanan);
    } else if (availableServices.length === 0) {
      setSelectedServiceId('');
    }
  }, [availableServices, selectedServiceId]);

  const selectedService = useMemo(
    () => availableServices.find((s) => s.id_layanan === selectedServiceId) ?? null,
    [availableServices, selectedServiceId]
  );

  const pricing = useMemo(
    () =>
      calculateLoyaltyPricing({
        selectedService,
        layananList,
        jenisKendaraan,
        customerStempel: exactCustomer ? exactCustomer.stempel : 0,
        loyaltiTarget,
      }),
    [selectedService, layananList, jenisKendaraan, exactCustomer, loyaltiTarget]
  );

  const applyConfirmedPlate = (rawPlate: string) => {
    const norm = normalizePlat(rawPlate);
    if (!norm) {
      onToast('error', 'Masukkan plat nomor kendaraan terlebih dahulu.');
      plateInputRef.current?.focus();
      return;
    }
    setPlateInput(formatPlat(norm));
    setConfirmedPlat(norm);
    setDismissedFuzzyPlat('');

    const matched = findExactCustomer(pelangganList, norm);
    if (matched) {
      setNamaPelanggan(matched.nama_pelanggan);
      setNoWa(matched.no_wa);
      setJenisKendaraan(matched.jenis_kendaraan);
      setMerekModel(matched.merek_model);
    } else {
      setNamaPelanggan('');
      setNoWa('');
      if (
        scanMeta &&
        (scanMeta.jenis_kendaraan === 'Motor' ||
          scanMeta.jenis_kendaraan === 'Mobil' ||
          scanMeta.jenis_kendaraan === 'SUV')
      ) {
        setJenisKendaraan(scanMeta.jenis_kendaraan);
      }
      if (scanMeta?.merek_model) {
        setMerekModel(scanMeta.merek_model);
      } else {
        setMerekModel('');
      }
    }
  };

  const runGeminiScan = async (
    base64: string,
    mimeType: string,
    previewUrl: string
  ) => {
    setIsScanning(true);
    setScanPreviewUrl(previewUrl);
    setScanMeta(null);

    try {
      const result = await scanPlateWithGemini(base64, mimeType);
      const norm = normalizePlat(result.plat_nomor);
      const validPlat = isValidIndonesianPlate(norm);

      if (!norm || !validPlat) {
        onToast(
          'info',
          'Plat nomor belum terbaca jelas dari foto. Silakan ketik manual lalu tekan Konfirmasi Plat.'
        );
        setScanMeta(result);
        plateInputRef.current?.focus();
        return;
      }

      setScanMeta(result);
      setPlateInput(formatPlat(norm));
      setConfirmedPlat(''); // Kasir MUST review & press Konfirmasi Plat!
      if (
        result.jenis_kendaraan === 'Motor' ||
        result.jenis_kendaraan === 'Mobil' ||
        result.jenis_kendaraan === 'SUV'
      ) {
        setJenisKendaraan(result.jenis_kendaraan);
      }
      if (result.merek_model) {
        setMerekModel(result.merek_model);
      }
      onToast(
        'success',
        `Plat ${formatPlat(norm)} terbaca (${Math.round(
          result.keyakinan * 100
        )}%). Periksa lalu tekan Konfirmasi Plat.`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memindai plat nomor dengan Gemini Vision.';
      onToast('info', `${msg} Silakan ketik plat secara manual.`);
      plateInputRef.current?.focus();
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const resized = await resizeImageToJpegBase64(file, 1024, 0.8);
      await runGeminiScan(resized.base64, resized.mimeType, resized.dataUrl);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Gagal memproses file foto.'
      );
      plateInputRef.current?.focus();
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPlat = confirmedPlat || normalizePlat(plateInput);
    if (!targetPlat) {
      onToast('error', 'Masukkan dan konfirmasi plat nomor terlebih dahulu.');
      plateInputRef.current?.focus();
      return;
    }
    if (!selectedService) {
      onToast('error', 'Pilih layanan cuci yang tersedia.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onSubmitOrder({
        plat_nomor: targetPlat,
        nama_pelanggan: namaPelanggan.trim(),
        no_wa: noWa.trim(),
        jenis_kendaraan: jenisKendaraan,
        merek_model: merekModel.trim(),
        id_layanan: selectedService.id_layanan,
        langsung_bayar: langsungBayar,
        metode_bayar: metodeBayar,
        status_cuci: 'Antre',
        petugas: petugas.trim() || 'Kasir',
      });

      if (ok) {
        // Reset Kasir form cleanly after order saved
        setPlateInput('');
        setConfirmedPlat('');
        setScanPreviewUrl(null);
        setScanMeta(null);
        setDismissedFuzzyPlat('');
        setNamaPelanggan('');
        setNoWa('');
        setMerekModel('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isPlateFormatWarning =
    plateInput.trim().length > 0 && !isValidIndonesianPlate(plateInput);

  return (
    <form
      onSubmit={handleOrderSubmit}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Left/Main Flow: Scan -> Match -> Vehicle -> Services */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-5">
        {/* 1. Scan & Manual Plate Box */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. Scan atau Ketik Plat Nomor
              </h2>
              <p className="text-xs text-slate-500">
                Ketik angka atau nama pelanggan untuk autocomplete cepat.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['L1234AB', 'L5678XY'].map((demoPlat) => (
                <button
                  key={demoPlat}
                  type="button"
                  onClick={() => applyConfirmedPlate(demoPlat)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-cyan-50 hover:border-cyan-300 font-mono text-xs font-bold text-slate-700"
                >
                  {formatPlat(demoPlat)}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Scan Triggers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelected}
              className="hidden"
              aria-label="Unggah foto plat nomor"
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-4 rounded-xl bg-cyan-600 text-white text-sm font-bold hover:bg-cyan-700 active:scale-[0.99] disabled:opacity-60 transition-all"
            >
              {isScanning ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Memindai Plat...</span>
                </>
              ) : (
                <span>📷 Scan Plat</span>
              )}
            </button>

            <button
              type="button"
              disabled={isScanning}
              onClick={() => setLiveCameraOpen(true)}
              className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 transition-all"
            >
              <Video className="w-5 h-5 text-cyan-600" aria-hidden="true" />
              <span>Kamera Langsung</span>
            </button>
          </div>

          {/* Scan Thumbnail & Confidence Preview */}
          {(scanPreviewUrl || scanMeta) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-3">
              {scanPreviewUrl && (
                <img
                  src={scanPreviewUrl}
                  alt="Preview foto plat nomor"
                  className="w-20 h-14 object-cover rounded-lg border border-slate-300 shrink-0"
                />
              )}
              <div className="flex-1 min-w-0 text-xs">
                {scanMeta ? (
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900">
                      Hasil OCR Gemini · Keyakinan{' '}
                      <span className="font-mono text-cyan-700 tabular-nums">
                        {Math.round(scanMeta.keyakinan * 100)}%
                      </span>
                    </p>
                    <p className="text-slate-600 truncate">
                      Terdeteksi: {scanMeta.jenis_kendaraan}
                      {scanMeta.merek_model ? ` · ${scanMeta.merek_model}` : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-600">Memproses gambar plat nomor...</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setScanPreviewUrl(null);
                  setScanMeta(null);
                }}
                aria-label="Hapus preview foto"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Editable Indonesian License Plate Input + Autocomplete + Konfirmasi Plat */}
          <div className="space-y-2">
            <label
              htmlFor="washplate-manual-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Plat Nomor (Periksa hasil atau ketik manual)
            </label>
            <div className="relative flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  ref={plateInputRef}
                  id="washplate-manual-input"
                  type="text"
                  value={plateInput}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setTimeout(() => setInputFocused(false), 160)}
                  onChange={(e) => {
                    const upper = e.target.value.toUpperCase();
                    setPlateInput(upper);
                    if (
                      confirmedPlat &&
                      normalizePlat(upper) !== confirmedPlat
                    ) {
                      setConfirmedPlat('');
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyConfirmedPlate(plateInput);
                    }
                  }}
                  placeholder="L 1234 AB"
                  autoComplete="off"
                  className="w-full min-h-[56px] rounded-xl bg-white border-[3px] border-slate-900 px-4 py-2 text-center sm:text-left font-mono text-2xl font-extrabold tracking-[0.14em] text-slate-950 uppercase placeholder:text-slate-300 placeholder:font-semibold placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />

                {autocompleteItems.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Autocomplete pelanggan"
                    className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
                  >
                    {autocompleteItems.map((cust) => (
                      <button
                        key={cust.plat_nomor}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applyConfirmedPlate(cust.plat_nomor);
                          setInputFocused(false);
                        }}
                        className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-cyan-50 border-b last:border-b-0 border-slate-100"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono font-bold text-sm px-2 py-0.5 rounded border-2 border-slate-900 bg-white text-slate-900 shrink-0">
                            {formatPlat(cust.plat_nomor)}
                          </span>
                          <span className="text-sm font-semibold text-slate-800 truncate">
                            {cust.nama_pelanggan}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">
                          {cust.jenis_kendaraan}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => applyConfirmedPlate(plateInput)}
                className="min-h-[56px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Konfirmasi Plat</span>
              </button>
            </div>
            {isPlateFormatWarning && (
              <p className="text-xs text-amber-700">
                Format umum plat Indonesia: 1–2 huruf, 1–4 angka, 0–3 huruf (contoh: L 1234 AB).
              </p>
            )}
          </div>

          {/* Post-Confirmation States */}
          {/* Case 1: Exact Match -> Kartu Pelanggan Dikenal (Green) */}
          {confirmedPlat && exactCustomer && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  <span className="text-sm font-bold text-emerald-950">
                    Pelanggan Dikenal · {formatPlat(exactCustomer.plat_nomor)}
                  </span>
                </div>
                {exactCustomer.stempel >= loyaltiTarget - 1 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm">
                    <Gift className="w-4 h-4" aria-hidden="true" />
                    <span>🎁 CUCI INI GRATIS</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-emerald-950">
                <div>
                  <span className="text-emerald-700 block">Nama & No. WA</span>
                  <span className="font-bold text-sm">
                    {exactCustomer.nama_pelanggan}
                  </span>{' '}
                  · <span className="font-mono">{exactCustomer.no_wa || '-'}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block">Kendaraan</span>
                  <span className="font-bold text-sm">
                    {exactCustomer.jenis_kendaraan} · {exactCustomer.merek_model}
                  </span>
                </div>
                <div>
                  <span className="text-emerald-700 block">Kunjungan & Terakhir Datang</span>
                  <span className="font-semibold tabular-nums">
                    {exactCustomer.total_kunjungan}x · {exactCustomer.terakhir_kunjung}
                  </span>
                </div>
                <div>
                  <span className="text-emerald-700 block">Layanan Terakhir</span>
                  <span className="font-semibold">
                    {lastOrderForMatched ? lastOrderForMatched.nama_layanan : '-'}
                  </span>
                </div>
              </div>

              {exactCustomer.catatan && (
                <p className="text-xs text-emerald-900 bg-white/70 border border-emerald-200 rounded-lg px-3 py-2">
                  <strong>Catatan:</strong> {exactCustomer.catatan}
                </p>
              )}

              {/* Visual Loyalty Stamp Progress */}
              <div className="pt-2 border-t border-emerald-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>
                      Stempel Loyalti: {exactCustomer.stempel} / {loyaltiTarget}
                    </span>
                  </span>
                  <span>
                    {exactCustomer.stempel >= loyaltiTarget - 1
                      ? 'Gratis aktif pada cuci ini!'
                      : `${Math.max(0, loyaltiTarget - 1 - exactCustomer.stempel)}x lagi gratis`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5" aria-label="Stempel loyalti pelanggan">
                  {Array.from({ length: loyaltiTarget }).map((_, idx) => {
                    const filled = idx < exactCustomer.stempel;
                    return (
                      <span
                        key={idx}
                        className={`w-7 h-7 rounded-lg text-xs font-mono font-bold flex items-center justify-center border ${
                          filled
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-emerald-300 text-emerald-600'
                        }`}
                      >
                        {filled ? '✓' : idx + 1}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Case 2: Levenshtein <= 1 Prompt (Yellow) */}
          {confirmedPlat && fuzzyCustomer && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-amber-950">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold">
                    Maksud Anda{' '}
                    <span className="font-mono">
                      {formatPlat(fuzzyCustomer.plat_nomor)}
                    </span>{' '}
                    ({fuzzyCustomer.nama_pelanggan})?
                  </p>
                  <p className="text-xs text-amber-800">
                    Plat mirip terdeteksi di database ({fuzzyCustomer.jenis_kendaraan} ·{' '}
                    {fuzzyCustomer.merek_model}).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => applyConfirmedPlate(fuzzyCustomer.plat_nomor)}
                  className="min-h-[48px] px-4 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 whitespace-nowrap"
                >
                  Ya, Gunakan
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedFuzzyPlat(confirmedPlat)}
                  className="min-h-[48px] px-4 rounded-xl border border-amber-300 bg-white text-amber-900 text-xs font-bold hover:bg-amber-100 whitespace-nowrap"
                >
                  Bukan
                </button>
              </div>
            </div>
          )}

          {/* Case 3: New Customer Form */}
          {confirmedPlat && !exactCustomer && !fuzzyCustomer && (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-cyan-950">
                <UserPlus className="w-4 h-4 text-cyan-700" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Pelanggan Baru · {formatPlat(confirmedPlat)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="new-cust-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Nama (Opsional)
                  </label>
                  <input
                    id="new-cust-name"
                    type="text"
                    value={namaPelanggan}
                    onChange={(e) => setNamaPelanggan(e.target.value)}
                    placeholder="Nama pelanggan"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-cust-wa"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    No. WA (Opsional)
                  </label>
                  <input
                    id="new-cust-wa"
                    type="tel"
                    value={noWa}
                    onChange={(e) => setNoWa(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono text-slate-900 focus:border-cyan-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-cust-model"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Merek / Model
                  </label>
                  <input
                    id="new-cust-model"
                    type="text"
                    value={merekModel}
                    onChange={(e) => setMerekModel(e.target.value)}
                    placeholder="Misal: Toyota Avanza"
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. Jenis Kendaraan Segmented Control */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            2. Pilih Jenis Kendaraan
          </h2>
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
            {VEHICLE_TYPES.map((vType) => {
              const active = jenisKendaraan === vType;
              return (
                <button
                  key={vType}
                  type="button"
                  onClick={() => setJenisKendaraan(vType)}
                  aria-pressed={active}
                  className={`min-h-[48px] rounded-xl text-sm font-bold transition-all ${
                    active
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  {vType}
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Large Touch-Friendly Service Cards */}
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              3. Pilih Layanan ({jenisKendaraan})
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {availableServices.length} layanan
            </span>
          </div>

          {availableServices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Tidak ada layanan aktif untuk {jenisKendaraan}.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableServices.map((svc) => {
                const selected = svc.id_layanan === selectedServiceId;
                const price = getServicePriceForVehicle(svc, jenisKendaraan);
                return (
                  <button
                    key={svc.id_layanan}
                    type="button"
                    onClick={() => setSelectedServiceId(svc.id_layanan)}
                    aria-pressed={selected}
                    className={`min-h-[84px] text-left rounded-2xl border p-4 flex flex-col justify-between gap-2 transition-all ${
                      selected
                        ? 'border-cyan-600 bg-cyan-50/70 ring-2 ring-cyan-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 leading-snug">
                        {svc.nama_layanan}
                      </span>
                      {selected && (
                        <CheckCircle2
                          className="w-5 h-5 text-cyan-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{svc.estimasi_menit} menit</span>
                      </span>
                      <span className="font-mono text-base font-extrabold text-cyan-700 tabular-nums">
                        {formatRupiah(price)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Billing Summary & Payment */}
      <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-cyan-600" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">Ringkasan Tagihan</h2>
            </div>
            <span className="font-mono text-xs font-bold text-slate-600">
              {confirmedPlat
                ? formatPlat(confirmedPlat)
                : plateInput
                ? formatPlat(plateInput)
                : '-'}
            </span>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 truncate">
                {selectedService ? selectedService.nama_layanan : 'Belum dipilih'}
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                {formatRupiah(pricing.harga_dasar)}
              </span>
            </div>

            {pricing.diskon_loyalti > 0 && (
              <div className="flex items-center justify-between gap-2 text-emerald-700 font-semibold">
                <span>Diskon Loyalti (Gratis)</span>
                <span className="font-mono tabular-nums">
                  -{formatRupiah(pricing.diskon_loyalti)}
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-dashed border-slate-200 flex items-baseline justify-between">
              <span className="text-sm font-bold text-slate-900">Total Harga</span>
              <span className="text-2xl font-mono font-extrabold text-cyan-700 tabular-nums">
                {formatRupiah(pricing.total_harga)}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="kasir-petugas"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Nama Petugas Cuci (Opsional)
            </label>
            <input
              id="kasir-petugas"
              type="text"
              value={petugas}
              onChange={(e) => setPetugas(e.target.value)}
              placeholder="Nama petugas"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">
              Waktu Pembayaran
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLangsungBayar(true)}
                className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                  langsungBayar
                    ? 'border-cyan-600 bg-cyan-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Bayar sekarang
              </button>
              <button
                type="button"
                onClick={() => setLangsungBayar(false)}
                className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                  !langsungBayar
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Bayar nanti saat selesai
              </button>
            </div>

            {langsungBayar && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMetodeBayar(m)}
                    className={`min-h-[48px] rounded-xl border text-xs font-bold transition-colors ${
                      metodeBayar === m
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedService}
            className="w-full min-h-[54px] px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-extrabold shadow-sm active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                <span>Menyimpan Order...</span>
              </>
            ) : (
              <span>Simpan & Masukkan Antrean</span>
            )}
          </button>
        </section>
      </div>

      <LiveCameraModal
        isOpen={liveCameraOpen}
        onClose={() => setLiveCameraOpen(false)}
        onCapture={(captured) => {
          runGeminiScan(captured.base64, captured.mimeType, captured.dataUrl);
        }}
      />
    </form>
  );
}
