export type JenisKendaraan = 'Motor' | 'Mobil' | 'SUV';

export type StatusCuci = 'Antre' | 'Dicuci' | 'Selesai' | 'Batal';

export type StatusBayar = 'Belum Bayar' | 'Lunas' | 'Batal';

export type MetodeBayar = 'Tunai' | 'QRIS' | 'Transfer';

export type AppPage = 'kasir' | 'antrean' | 'pelanggan' | 'laporan' | 'pengaturan';

export interface Layanan {
  id_layanan: string;
  nama_layanan: string;
  harga_motor: number;
  harga_mobil: number;
  harga_suv: number;
  estimasi_menit: number;
  aktif: 'YA' | 'TIDAK';
}

export interface Pelanggan {
  plat_nomor: string;
  nama_pelanggan: string;
  no_wa: string;
  jenis_kendaraan: JenisKendaraan;
  merek_model: string;
  total_kunjungan: number;
  stempel: number;
  total_belanja: number;
  terakhir_kunjung: string;
  catatan: string;
}

export interface Transaksi {
  kode_order: string;
  tanggal: string;
  jam: string;
  plat_nomor: string;
  nama_pelanggan: string;
  no_wa: string;
  jenis_kendaraan: JenisKendaraan;
  id_layanan: string;
  nama_layanan: string;
  harga_dasar: number;
  diskon_loyalti: number;
  total_harga: number;
  metode_bayar: MetodeBayar | '';
  status_bayar: StatusBayar;
  status_cuci: StatusCuci;
  stempel_sebelum: number;
  petugas: string;
}

export interface WashPlateDataState {
  loyalti_target: number;
  layanan: Layanan[];
  pelanggan: Pelanggan[];
  transaksi: Transaksi[];
}

export interface SheetApiResponse extends WashPlateDataState {
  status: 'success' | 'error';
  message?: string;
  gratis_loyalti?: boolean;
  kode_order?: string;
}

export type SheetActionPayload =
  | {
      action: 'add_order';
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
    }
  | {
      action: 'update_order';
      kode_order: string;
      status_cuci: StatusCuci;
    }
  | {
      action: 'update_order';
      kode_order: string;
      lunaskan: true;
      metode_bayar: MetodeBayar;
    }
  | {
      action: 'upsert_customer';
      plat_nomor: string;
      nama_pelanggan: string;
      no_wa: string;
      jenis_kendaraan: JenisKendaraan;
      merek_model: string;
      catatan: string;
    }
  | {
      action: 'add_layanan';
      nama_layanan: string;
      harga_motor: number;
      harga_mobil: number;
      harga_suv: number;
      estimasi_menit: number;
    }
  | {
      action: 'update_layanan';
      id_layanan: string;
      nama_layanan: string;
      harga_motor: number;
      harga_mobil: number;
      harga_suv: number;
      estimasi_menit: number;
      aktif: 'YA' | 'TIDAK';
    };

export interface GeminiPlateScanResult {
  plat_nomor: string;
  keyakinan: number;
  jenis_kendaraan: 'Motor' | 'Mobil' | 'SUV' | 'Tidak diketahui';
  merek_model: string;
}
