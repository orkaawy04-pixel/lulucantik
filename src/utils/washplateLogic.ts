import type {
  JenisKendaraan,
  Layanan,
  Pelanggan,
  SheetActionPayload,
  StatusCuci,
  Transaksi,
  WashPlateDataState,
} from '../types/washplate';

export const INDONESIAN_PLATE_REGEX = /^[A-Z]{1,2}\d{1,4}[A-Z]{0,3}$/;

/**
 * Converts plate string to uppercase and strips everything except A-Z0-9.
 * Example: "L 1234 ab" -> "L1234AB"
 */
export function normalizePlat(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Formats normalized Indonesian plate with clean spaces:
 * ^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$ -> "L 1234 AB"
 */
export function formatPlat(s: string): string {
  const normalized = normalizePlat(s);
  if (!normalized) return '';
  const match = /^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/.exec(normalized);
  if (!match) return normalized;
  return [match[1], match[2], match[3]].filter(Boolean).join(' ');
}

export function isValidIndonesianPlate(s: string): boolean {
  const normalized = normalizePlat(s);
  return INDONESIAN_PLATE_REGEX.test(normalized);
}

/**
 * Computes Levenshtein edit distance between two normalized plate strings
 * to catch OCR lookalike confusion (e.g. 0/O, 8/B, 1/I, 5/S, 2/Z).
 */
export function levenshtein(a: string, b: string): number {
  const s = normalizePlat(a);
  const t = normalizePlat(b);
  const m = s.length;
  const n = t.length;

  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }

  return dp[n];
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatWhatsappNumber(noWa: string): string {
  const digits = noWa.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWhatsAppReadyUrl(trx: Transaksi): string {
  const phone = formatWhatsappNumber(trx.no_wa);
  const plat = formatPlat(trx.plat_nomor);
  const total = formatRupiah(trx.total_harga);
  const nama = trx.nama_pelanggan || 'Pelanggan';
  const msg = `Halo ${nama}, kendaraan ${plat} sudah selesai dicuci. Total ${total}. Terima kasih!`;
  const encoded = encodeURIComponent(msg);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function getTodayDateString(now = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getCurrentTimeString(now = new Date()): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

export function getServicePriceForVehicle(
  layanan: Layanan,
  jenis: JenisKendaraan
): number {
  if (jenis === 'Motor') return Number(layanan.harga_motor) || 0;
  if (jenis === 'Mobil') return Number(layanan.harga_mobil) || 0;
  return Number(layanan.harga_suv) || 0;
}

export function getActiveServicesForVehicle(
  layananList: Layanan[],
  jenis: JenisKendaraan
): Layanan[] {
  return layananList.filter(
    (l) => l.aktif === 'YA' && getServicePriceForVehicle(l, jenis) > 0
  );
}

export function findExactCustomer(
  pelangganList: Pelanggan[],
  rawPlat: string
): Pelanggan | null {
  const norm = normalizePlat(rawPlat);
  if (!norm) return null;
  return pelangganList.find((p) => normalizePlat(p.plat_nomor) === norm) ?? null;
}

export function findFuzzyCustomer(
  pelangganList: Pelanggan[],
  rawPlat: string,
  maxDistance = 1
): Pelanggan | null {
  const norm = normalizePlat(rawPlat);
  if (!norm) return null;

  let bestMatch: Pelanggan | null = null;
  let bestDist = Infinity;

  for (const p of pelangganList) {
    const pNorm = normalizePlat(p.plat_nomor);
    if (pNorm === norm) return null; // Exact match takes precedence
    const dist = levenshtein(norm, pNorm);
    if (dist <= maxDistance && dist < bestDist) {
      bestDist = dist;
      bestMatch = p;
    }
  }
  return bestMatch;
}

export function getAutocompleteCustomers(
  pelangganList: Pelanggan[],
  query: string,
  limit = 6
): Pelanggan[] {
  const rawTrimmed = query.trim().toLowerCase();
  const normQuery = normalizePlat(query);
  if (!rawTrimmed && !normQuery) return [];

  return pelangganList
    .filter((p) => {
      const pNorm = normalizePlat(p.plat_nomor);
      return (
        (normQuery.length > 0 && pNorm.includes(normQuery)) ||
        p.nama_pelanggan.toLowerCase().includes(rawTrimmed)
      );
    })
    .slice(0, limit);
}

export function getLastOrderForCustomer(
  transaksiList: Transaksi[],
  rawPlat: string
): Transaksi | null {
  const norm = normalizePlat(rawPlat);
  if (!norm) return null;
  const matches = transaksiList
    .filter(
      (t) => normalizePlat(t.plat_nomor) === norm && t.status_cuci !== 'Batal'
    )
    .sort((a, b) => `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`));
  return matches[0] ?? null;
}

/**
 * Loyalty rule:
 * If customer.stempel >= loyalti_target - 1, this wash gets free loyalty discount:
 * diskon_loyalti = Math.min(harga_layanan_terpilih, harga_LYN01_untuk_jenis_kendaraan_itu)
 */
export function calculateLoyaltyPricing(params: {
  selectedService: Layanan | null;
  layananList: Layanan[];
  jenisKendaraan: JenisKendaraan;
  customerStempel: number;
  loyaltiTarget: number;
}): {
  isFreeLoyalty: boolean;
  harga_dasar: number;
  diskon_loyalti: number;
  total_harga: number;
} {
  const harga_dasar = params.selectedService
    ? getServicePriceForVehicle(params.selectedService, params.jenisKendaraan)
    : 0;
  const safeTarget = Math.max(2, params.loyaltiTarget || 10);
  const isFreeLoyalty =
    params.customerStempel >= safeTarget - 1 && harga_dasar > 0;

  if (!isFreeLoyalty) {
    return {
      isFreeLoyalty: false,
      harga_dasar,
      diskon_loyalti: 0,
      total_harga: harga_dasar,
    };
  }

  const lyn01 =
    params.layananList.find((l) => l.id_layanan === 'LYN-01') ??
    params.layananList[0] ??
    null;
  const lyn01Price = lyn01
    ? getServicePriceForVehicle(lyn01, params.jenisKendaraan)
    : harga_dasar;
  const capDiscount = lyn01Price > 0 ? lyn01Price : harga_dasar;
  const diskon_loyalti = Math.min(harga_dasar, capDiscount);
  const total_harga = Math.max(0, harga_dasar - diskon_loyalti);

  return {
    isFreeLoyalty: true,
    harga_dasar,
    diskon_loyalti,
    total_harga,
  };
}

export function getNextQueueStatus(current: StatusCuci): StatusCuci | null {
  if (current === 'Antre') return 'Dicuci';
  if (current === 'Dicuci') return 'Selesai';
  return null;
}

export function applyDemoAction(
  state: WashPlateDataState,
  payload: SheetActionPayload,
  now = new Date()
): {
  nextState: WashPlateDataState;
  message: string;
  kode_order?: string;
  gratis_loyalti?: boolean;
} {
  const today = getTodayDateString(now);
  const jam = getCurrentTimeString(now);
  const target = Math.max(2, state.loyalti_target || 10);

  if (payload.action === 'add_order') {
    const cleanPlat = normalizePlat(payload.plat_nomor);
    if (!cleanPlat) {
      throw new Error('Plat nomor wajib diisi.');
    }
    const service = state.layanan.find((l) => l.id_layanan === payload.id_layanan);
    if (!service || service.aktif !== 'YA') {
      throw new Error('Layanan tidak ditemukan atau tidak aktif.');
    }

    const existing = findExactCustomer(state.pelanggan, cleanPlat);
    const stempelSebelum = existing ? existing.stempel : 0;
    const pricing = calculateLoyaltyPricing({
      selectedService: service,
      layananList: state.layanan,
      jenisKendaraan: payload.jenis_kendaraan,
      customerStempel: stempelSebelum,
      loyaltiTarget: target,
    });

    if (pricing.harga_dasar <= 0) {
      throw new Error('Layanan tidak tersedia untuk jenis kendaraan ini.');
    }

    const nextSeq = state.transaksi.length + 1;
    const kode_order = `WP-${String(nextSeq).padStart(3, '0')}`;

    const newOrder: Transaksi = {
      kode_order,
      tanggal: today,
      jam,
      plat_nomor: cleanPlat,
      nama_pelanggan:
        payload.nama_pelanggan.trim() ||
        existing?.nama_pelanggan ||
        'Pelanggan Umum',
      no_wa: payload.no_wa.trim() || existing?.no_wa || '',
      jenis_kendaraan: payload.jenis_kendaraan,
      id_layanan: service.id_layanan,
      nama_layanan: service.nama_layanan,
      harga_dasar: pricing.harga_dasar,
      diskon_loyalti: pricing.diskon_loyalti,
      total_harga: pricing.total_harga,
      metode_bayar: payload.langsung_bayar ? payload.metode_bayar : '',
      status_bayar: payload.langsung_bayar ? 'Lunas' : 'Belum Bayar',
      status_cuci: payload.status_cuci,
      stempel_sebelum: stempelSebelum,
      petugas: payload.petugas.trim() || 'Kasir',
    };

    const nextStempel = pricing.isFreeLoyalty ? 0 : stempelSebelum + 1;

    let updatedPelanggan: Pelanggan[];
    if (existing) {
      updatedPelanggan = state.pelanggan.map((p) =>
        normalizePlat(p.plat_nomor) === cleanPlat
          ? {
              ...p,
              nama_pelanggan: payload.nama_pelanggan.trim() || p.nama_pelanggan,
              no_wa: payload.no_wa.trim() || p.no_wa,
              jenis_kendaraan: payload.jenis_kendaraan,
              merek_model: payload.merek_model.trim() || p.merek_model,
              total_kunjungan: p.total_kunjungan + 1,
              stempel: nextStempel,
              total_belanja: p.total_belanja + pricing.total_harga,
              terakhir_kunjung: today,
            }
          : p
      );
    } else {
      const created: Pelanggan = {
        plat_nomor: cleanPlat,
        nama_pelanggan: payload.nama_pelanggan.trim() || 'Pelanggan Baru',
        no_wa: payload.no_wa.trim(),
        jenis_kendaraan: payload.jenis_kendaraan,
        merek_model: payload.merek_model.trim() || '-',
        total_kunjungan: 1,
        stempel: nextStempel,
        total_belanja: pricing.total_harga,
        terakhir_kunjung: today,
        catatan: '',
      };
      updatedPelanggan = [created, ...state.pelanggan];
    }

    return {
      nextState: {
        ...state,
        pelanggan: updatedPelanggan,
        transaksi: [newOrder, ...state.transaksi],
      },
      message: `Order ${kode_order} berhasil disimpan ke antrean.`,
      kode_order,
      gratis_loyalti: pricing.isFreeLoyalty,
    };
  }

  if (payload.action === 'update_order') {
    const targetOrder = state.transaksi.find(
      (t) => t.kode_order === payload.kode_order
    );
    if (!targetOrder) {
      throw new Error(`Order ${payload.kode_order} tidak ditemukan.`);
    }

    const updatedTransaksi = state.transaksi.map((t) => {
      if (t.kode_order !== payload.kode_order) return t;
      if ('lunaskan' in payload) {
        return {
          ...t,
          status_bayar: 'Lunas' as const,
          metode_bayar: payload.metode_bayar,
        };
      }
      const nextStatusCuci = payload.status_cuci;
      return {
        ...t,
        status_cuci: nextStatusCuci,
        status_bayar:
          nextStatusCuci === 'Batal' ? ('Batal' as const) : t.status_bayar,
      };
    });

    // If canceling an order, roll back customer's visit/stempel/spend count cleanly
    let updatedPelanggan = state.pelanggan;
    if (
      'status_cuci' in payload &&
      payload.status_cuci === 'Batal' &&
      targetOrder.status_cuci !== 'Batal'
    ) {
      const norm = normalizePlat(targetOrder.plat_nomor);
      updatedPelanggan = state.pelanggan.map((p) => {
        if (normalizePlat(p.plat_nomor) !== norm) return p;
        return {
          ...p,
          total_kunjungan: Math.max(0, p.total_kunjungan - 1),
          stempel: targetOrder.stempel_sebelum,
          total_belanja: Math.max(0, p.total_belanja - targetOrder.total_harga),
        };
      });
    }

    return {
      nextState: {
        ...state,
        pelanggan: updatedPelanggan,
        transaksi: updatedTransaksi,
      },
      message:
        'lunaskan' in payload
          ? `Pembayaran ${payload.kode_order} dilunasi (${payload.metode_bayar}).`
          : `Status ${payload.kode_order} diubah menjadi ${payload.status_cuci}.`,
    };
  }

  if (payload.action === 'upsert_customer') {
    const cleanPlat = normalizePlat(payload.plat_nomor);
    if (!cleanPlat) {
      throw new Error('Plat nomor wajib diisi.');
    }
    const existing = findExactCustomer(state.pelanggan, cleanPlat);
    const updatedPelanggan = existing
      ? state.pelanggan.map((p) =>
          normalizePlat(p.plat_nomor) === cleanPlat
            ? {
                ...p,
                nama_pelanggan: payload.nama_pelanggan.trim() || p.nama_pelanggan,
                no_wa: payload.no_wa.trim(),
                jenis_kendaraan: payload.jenis_kendaraan,
                merek_model: payload.merek_model.trim() || '-',
                catatan: payload.catatan.trim(),
              }
            : p
        )
      : [
          {
            plat_nomor: cleanPlat,
            nama_pelanggan: payload.nama_pelanggan.trim() || 'Pelanggan Baru',
            no_wa: payload.no_wa.trim(),
            jenis_kendaraan: payload.jenis_kendaraan,
            merek_model: payload.merek_model.trim() || '-',
            total_kunjungan: 0,
            stempel: 0,
            total_belanja: 0,
            terakhir_kunjung: '-',
            catatan: payload.catatan.trim(),
          },
          ...state.pelanggan,
        ];

    return {
      nextState: {
        ...state,
        pelanggan: updatedPelanggan,
      },
      message: existing
        ? `Profil ${formatPlat(cleanPlat)} berhasil diperbarui.`
        : `Pelanggan ${formatPlat(cleanPlat)} berhasil ditambahkan.`,
    };
  }

  if (payload.action === 'add_layanan') {
    const nextNum = state.layanan.length + 1;
    const id_layanan = `LYN-${String(nextNum).padStart(2, '0')}`;
    const newLayanan: Layanan = {
      id_layanan,
      nama_layanan: payload.nama_layanan.trim(),
      harga_motor: Math.max(0, Math.round(payload.harga_motor)),
      harga_mobil: Math.max(0, Math.round(payload.harga_mobil)),
      harga_suv: Math.max(0, Math.round(payload.harga_suv)),
      estimasi_menit: Math.max(5, Math.round(payload.estimasi_menit)),
      aktif: 'YA',
    };
    return {
      nextState: {
        ...state,
        layanan: [...state.layanan, newLayanan],
      },
      message: `Layanan "${newLayanan.nama_layanan}" berhasil ditambahkan.`,
    };
  }

  if (payload.action === 'update_layanan') {
    const updatedLayanan = state.layanan.map((l) =>
      l.id_layanan === payload.id_layanan
        ? {
            ...l,
            nama_layanan: payload.nama_layanan.trim(),
            harga_motor: Math.max(0, Math.round(payload.harga_motor)),
            harga_mobil: Math.max(0, Math.round(payload.harga_mobil)),
            harga_suv: Math.max(0, Math.round(payload.harga_suv)),
            estimasi_menit: Math.max(5, Math.round(payload.estimasi_menit)),
            aktif: payload.aktif,
          }
        : l
    );
    return {
      nextState: {
        ...state,
        layanan: updatedLayanan,
      },
      message: `Layanan ${payload.id_layanan} berhasil diperbarui.`,
    };
  }

  return { nextState: state, message: 'Selesai.' };
}

export type ReportDateRange = 'hari_ini' | '7_hari' | 'semua';

export interface ReportMetrics {
  omzetLunas: number;
  piutangBelumBayar: number;
  jumlahKendaraan: number;
  cuciGratisDiberikan: number;
  sevenDaySeries: Array<{
    tanggal: string;
    label: string;
    omzet: number;
    kendaraan: number;
  }>;
  serviceDistribution: Array<{
    nama_layanan: string;
    jumlah: number;
    omzet: number;
  }>;
  hourlyBusySeries: Array<{
    jam: string;
    jumlah: number;
  }>;
  topLoyalCustomers: Pelanggan[];
}

export function filterTransactionsByRange(
  transaksi: Transaksi[],
  range: ReportDateRange,
  now = new Date()
): Transaksi[] {
  if (range === 'semua') return transaksi;
  const todayStr = getTodayDateString(now);
  if (range === 'hari_ini') {
    return transaksi.filter((t) => t.tanggal === todayStr);
  }
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 6);
  const cutoffStr = getTodayDateString(cutoff);
  return transaksi.filter((t) => t.tanggal >= cutoffStr && t.tanggal <= todayStr);
}

export function computeReportMetrics(
  pelanggan: Pelanggan[],
  transaksi: Transaksi[],
  range: ReportDateRange,
  now = new Date()
): ReportMetrics {
  const todayStr = getTodayDateString(now);
  const ranged = filterTransactionsByRange(transaksi, range, now);

  let omzetLunas = 0;
  let piutangBelumBayar = 0;
  let jumlahKendaraan = 0;
  let cuciGratisDiberikan = 0;

  const serviceMap = new Map<string, { jumlah: number; omzet: number }>();
  const hourMap = new Map<number, number>();
  for (let h = 8; h <= 20; h++) hourMap.set(h, 0);

  for (const t of ranged) {
    if (t.status_cuci === 'Batal' || t.status_bayar === 'Batal') continue;

    jumlahKendaraan += 1;
    if (t.status_bayar === 'Lunas') {
      omzetLunas += Number(t.total_harga) || 0;
    } else if (t.status_bayar === 'Belum Bayar') {
      piutangBelumBayar += Number(t.total_harga) || 0;
    }
    if ((Number(t.diskon_loyalti) || 0) > 0) {
      cuciGratisDiberikan += 1;
    }

    const svc = serviceMap.get(t.nama_layanan) ?? { jumlah: 0, omzet: 0 };
    serviceMap.set(t.nama_layanan, {
      jumlah: svc.jumlah + 1,
      omzet: svc.omzet + (Number(t.total_harga) || 0),
    });

    const hourNum = Number((t.jam || '').split(':')[0]);
    if (!Number.isNaN(hourNum) && hourNum >= 8 && hourNum <= 20) {
      hourMap.set(hourNum, (hourMap.get(hourNum) ?? 0) + 1);
    }
  }

  // Build continuous 7-day window ending today
  const sevenDaySeries: ReportMetrics['sevenDaySeries'] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const dStr = getTodayDateString(d);
    const label = `${String(d.getDate()).padStart(2, '0')}/${String(
      d.getMonth() + 1
    ).padStart(2, '0')}`;

    const dayOrders = transaksi.filter(
      (t) => t.tanggal === dStr && t.status_cuci !== 'Batal' && t.status_bayar !== 'Batal'
    );
    const omzet = dayOrders
      .filter((t) => t.status_bayar === 'Lunas')
      .reduce((acc, t) => acc + (Number(t.total_harga) || 0), 0);

    sevenDaySeries.push({
      tanggal: dStr,
      label: dStr === todayStr ? `${label} (Hari Ini)` : label,
      omzet,
      kendaraan: dayOrders.length,
    });
  }

  const serviceDistribution = Array.from(serviceMap.entries())
    .map(([nama_layanan, val]) => ({
      nama_layanan,
      jumlah: val.jumlah,
      omzet: val.omzet,
    }))
    .sort((a, b) => b.jumlah - a.jumlah);

  const hourlyBusySeries = Array.from(hourMap.entries()).map(([h, jumlah]) => ({
    jam: `${String(h).padStart(2, '0')}:00`,
    jumlah,
  }));

  const topLoyalCustomers = [...pelanggan]
    .sort((a, b) => b.total_kunjungan - a.total_kunjungan)
    .slice(0, 5);

  return {
    omzetLunas,
    piutangBelumBayar,
    jumlahKendaraan,
    cuciGratisDiberikan,
    sevenDaySeries,
    serviceDistribution,
    hourlyBusySeries,
    topLoyalCustomers,
  };
}

export function exportTransactionsCsv(transaksi: Transaksi[]): string {
  const headers = [
    'kode_order',
    'tanggal',
    'jam',
    'plat_nomor',
    'nama_pelanggan',
    'no_wa',
    'jenis_kendaraan',
    'id_layanan',
    'nama_layanan',
    'harga_dasar',
    'diskon_loyalti',
    'total_harga',
    'metode_bayar',
    'status_bayar',
    'status_cuci',
    'petugas',
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transaksi.map((t) =>
    [
      t.kode_order,
      t.tanggal,
      t.jam,
      formatPlat(t.plat_nomor),
      t.nama_pelanggan,
      t.no_wa,
      t.jenis_kendaraan,
      t.id_layanan,
      t.nama_layanan,
      t.harga_dasar,
      t.diskon_loyalti,
      t.total_harga,
      t.metode_bayar,
      t.status_bayar,
      t.status_cuci,
      t.petugas,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
