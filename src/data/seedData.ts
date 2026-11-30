import type {
  Layanan,
  Pelanggan,
  Transaksi,
  WashPlateDataState,
} from '../types/washplate';
import { getTodayDateString } from '../utils/washplateLogic';

export function createDemoSeedData(loyaltiTarget = 10): WashPlateDataState {
  const today = getTodayDateString();

  const layanan: Layanan[] = [
    {
      id_layanan: 'LYN-01',
      nama_layanan: 'Cuci Reguler',
      harga_motor: 15000,
      harga_mobil: 35000,
      harga_suv: 45000,
      estimasi_menit: 25,
      aktif: 'YA',
    },
    {
      id_layanan: 'LYN-02',
      nama_layanan: 'Cuci Salju + Semir Ban',
      harga_motor: 20000,
      harga_mobil: 45000,
      harga_suv: 55000,
      estimasi_menit: 35,
      aktif: 'YA',
    },
    {
      id_layanan: 'LYN-03',
      nama_layanan: 'Cuci Wax & Vacuum Kabin',
      harga_motor: 0,
      harga_mobil: 65000,
      harga_suv: 80000,
      estimasi_menit: 50,
      aktif: 'YA',
    },
    {
      id_layanan: 'LYN-04',
      nama_layanan: 'Detailing Eksterior & Mesin',
      harga_motor: 0,
      harga_mobil: 120000,
      harga_suv: 150000,
      estimasi_menit: 75,
      aktif: 'YA',
    },
  ];

  const pelanggan: Pelanggan[] = [
    {
      plat_nomor: 'L1234AB',
      nama_pelanggan: 'Budi Santoso',
      no_wa: '081234567890',
      jenis_kendaraan: 'Mobil',
      merek_model: 'Toyota Avanza',
      total_kunjungan: 8,
      stempel: 8,
      total_belanja: 340000,
      terakhir_kunjung: today,
      catatan: 'Sering minta vakum kolong jok depan.',
    },
    {
      plat_nomor: 'L5678XY',
      nama_pelanggan: 'Siti Aminah',
      no_wa: '085612345678',
      jenis_kendaraan: 'Motor',
      merek_model: 'Honda Vario',
      total_kunjungan: 3,
      stempel: 3,
      total_belanja: 55000,
      terakhir_kunjung: today,
      catatan: 'Hindari semprotan air bertekanan langsung ke spidometer.',
    },
  ];

  const transaksi: Transaksi[] = [
    {
      kode_order: 'WP-003',
      tanggal: today,
      jam: '10:20',
      plat_nomor: 'L1234AB',
      nama_pelanggan: 'Budi Santoso',
      no_wa: '081234567890',
      jenis_kendaraan: 'Mobil',
      id_layanan: 'LYN-02',
      nama_layanan: 'Cuci Salju + Semir Ban',
      harga_dasar: 45000,
      diskon_loyalti: 0,
      total_harga: 45000,
      metode_bayar: '',
      status_bayar: 'Belum Bayar',
      status_cuci: 'Dicuci',
      stempel_sebelum: 7,
      petugas: 'Andi',
    },
    {
      kode_order: 'WP-002',
      tanggal: today,
      jam: '09:45',
      plat_nomor: 'L5678XY',
      nama_pelanggan: 'Siti Aminah',
      no_wa: '085612345678',
      jenis_kendaraan: 'Motor',
      id_layanan: 'LYN-02',
      nama_layanan: 'Cuci Salju + Semir Ban',
      harga_dasar: 20000,
      diskon_loyalti: 0,
      total_harga: 20000,
      metode_bayar: 'QRIS',
      status_bayar: 'Lunas',
      status_cuci: 'Selesai',
      stempel_sebelum: 2,
      petugas: 'Rizky',
    },
    {
      kode_order: 'WP-001',
      tanggal: today,
      jam: '08:30',
      plat_nomor: 'L9012CD',
      nama_pelanggan: 'Hendra Wijaya',
      no_wa: '081355667788',
      jenis_kendaraan: 'SUV',
      id_layanan: 'LYN-03',
      nama_layanan: 'Cuci Wax & Vacuum Kabin',
      harga_dasar: 80000,
      diskon_loyalti: 0,
      total_harga: 80000,
      metode_bayar: 'Tunai',
      status_bayar: 'Lunas',
      status_cuci: 'Selesai',
      stempel_sebelum: 0,
      petugas: 'Andi',
    },
  ];

  return {
    loyalti_target: loyaltiTarget,
    layanan,
    pelanggan,
    transaksi,
  };
}
