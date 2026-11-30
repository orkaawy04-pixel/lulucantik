import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDemoAction,
  buildWhatsAppReadyUrl,
  calculateLoyaltyPricing,
  computeReportMetrics,
  exportTransactionsCsv,
  findExactCustomer,
  findFuzzyCustomer,
  formatPlat,
  formatRupiah,
  getActiveServicesForVehicle,
  isValidIndonesianPlate,
  levenshtein,
  normalizePlat,
} from './washplateLogic';
import { createDemoSeedData } from '../data/seedData';

test('normalizePlat, formatPlat, and isValidIndonesianPlate format Indonesian plates cleanly', () => {
  assert.equal(normalizePlat(' l  1234  ab '), 'L1234AB');
  assert.equal(formatPlat('L1234AB'), 'L 1234 AB');
  assert.equal(formatPlat('b99xyz'), 'B 99 XYZ');
  assert.equal(isValidIndonesianPlate('L 1234 AB'), true);
  assert.equal(isValidIndonesianPlate('INVALID12345'), false);
});

test('levenshtein catches single-character OCR confusion and matches database plate', () => {
  assert.equal(levenshtein('L1234AB', 'L1234AC'), 1);
  assert.equal(levenshtein('L1234AB', 'L1234A8'), 1);

  const seed = createDemoSeedData();
  const fuzzy = findFuzzyCustomer(seed.pelanggan, 'L 1234 A8', 1);
  assert.ok(fuzzy);
  assert.equal(fuzzy.plat_nomor, 'L1234AB');
  assert.equal(fuzzy.nama_pelanggan, 'Budi Santoso');

  // Exact match must not return fuzzy prompt
  assert.equal(findFuzzyCustomer(seed.pelanggan, 'L1234AB', 1), null);
});

test('service filtering hides price=0 or aktif=TIDAK packages', () => {
  const seed = createDemoSeedData();
  const motorServices = getActiveServicesForVehicle(seed.layanan, 'Motor');
  assert.equal(motorServices.length, 2); // LYN-03 & LYN-04 have harga_motor=0
  const mobilServices = getActiveServicesForVehicle(seed.layanan, 'Mobil');
  assert.equal(mobilServices.length, 4);
});

test('loyalty discount caps at LYN-01 price for that vehicle type when stempel >= target - 1', () => {
  const seed = createDemoSeedData(10);
  const lyn03 = seed.layanan.find((l) => l.id_layanan === 'LYN-03')!;

  // Stempel 8 (< 9): not free yet
  const paid = calculateLoyaltyPricing({
    selectedService: lyn03,
    layananList: seed.layanan,
    jenisKendaraan: 'Mobil',
    customerStempel: 8,
    loyaltiTarget: 10,
  });
  assert.equal(paid.isFreeLoyalty, false);
  assert.equal(paid.diskon_loyalti, 0);
  assert.equal(paid.total_harga, 65000);

  // Stempel 9 (>= 9): gets LYN-01 Mobil discount (35000) off LYN-03 (65000) => pays 30000
  const discounted = calculateLoyaltyPricing({
    selectedService: lyn03,
    layananList: seed.layanan,
    jenisKendaraan: 'Mobil',
    customerStempel: 9,
    loyaltiTarget: 10,
  });
  assert.equal(discounted.isFreeLoyalty, true);
  assert.equal(discounted.diskon_loyalti, 35000);
  assert.equal(discounted.total_harga, 30000);
});

test('applyDemoAction processes add_order, loyalty rollover, lunaskan, and Batal exclusion', () => {
  const seed = createDemoSeedData(10);

  // Budi (stempel 8) orders LYN-02 Mobil -> stempel becomes 9
  const step1 = applyDemoAction(seed, {
    action: 'add_order',
    plat_nomor: 'L 1234 AB',
    nama_pelanggan: 'Budi Santoso',
    no_wa: '081234567890',
    jenis_kendaraan: 'Mobil',
    merek_model: 'Toyota Avanza',
    id_layanan: 'LYN-02',
    langsung_bayar: false,
    metode_bayar: 'Tunai',
    status_cuci: 'Antre',
    petugas: 'Andi',
  });
  assert.equal(step1.gratis_loyalti, false);
  assert.equal(findExactCustomer(step1.nextState.pelanggan, 'L1234AB')?.stempel, 9);

  // Budi (stempel 9) orders LYN-01 Mobil -> FREE loyalty wash, stempel resets to 0
  const step2 = applyDemoAction(step1.nextState, {
    action: 'add_order',
    plat_nomor: 'L1234AB',
    nama_pelanggan: 'Budi Santoso',
    no_wa: '081234567890',
    jenis_kendaraan: 'Mobil',
    merek_model: 'Toyota Avanza',
    id_layanan: 'LYN-01',
    langsung_bayar: true,
    metode_bayar: 'QRIS',
    status_cuci: 'Antre',
    petugas: 'Andi',
  });
  assert.equal(step2.gratis_loyalti, true);
  assert.equal(step2.nextState.transaksi[0].total_harga, 0);
  assert.equal(findExactCustomer(step2.nextState.pelanggan, 'L1234AB')?.stempel, 0);

  // Lunaskan step1 order
  const step3 = applyDemoAction(step2.nextState, {
    action: 'update_order',
    kode_order: step1.kode_order!,
    lunaskan: true,
    metode_bayar: 'Transfer',
  });
  const settled = step3.nextState.transaksi.find(
    (t) => t.kode_order === step1.kode_order
  );
  assert.equal(settled?.status_bayar, 'Lunas');
  assert.equal(settled?.metode_bayar, 'Transfer');

  // Cancel WP-001 -> status_bayar becomes Batal & excluded from omzet
  const step4 = applyDemoAction(step3.nextState, {
    action: 'update_order',
    kode_order: 'WP-001',
    status_cuci: 'Batal',
  });
  const canceled = step4.nextState.transaksi.find((t) => t.kode_order === 'WP-001');
  assert.equal(canceled?.status_bayar, 'Batal');

  const metrics = computeReportMetrics(
    step4.nextState.pelanggan,
    step4.nextState.transaksi,
    'hari_ini'
  );
  // Lunas today: WP-002 (20k) + step1 (45k) + step2 (0) = 65k (WP-001 canceled so excluded)
  assert.equal(metrics.omzetLunas, 65000);
  // Piutang today: WP-003 (45k)
  assert.equal(metrics.piutangBelumBayar, 45000);
  assert.equal(metrics.cuciGratisDiberikan, 1);
});

test('buildWhatsAppReadyUrl & exportTransactionsCsv format properly', () => {
  const seed = createDemoSeedData();
  const url = buildWhatsAppReadyUrl(seed.transaksi[1]); // Siti Aminah
  assert.ok(url.startsWith('https://wa.me/6285612345678?text='));
  assert.ok(decodeURIComponent(url).includes('L 5678 XY'));
  assert.ok(decodeURIComponent(url).includes('Rp 20.000'));
  assert.equal(formatRupiah(35000), 'Rp 35.000');

  const csv = exportTransactionsCsv(seed.transaksi);
  assert.ok(csv.includes('kode_order,tanggal,jam'));
  assert.ok(csv.includes('WP-003'));
});
