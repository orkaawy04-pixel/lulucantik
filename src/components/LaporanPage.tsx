import { useMemo, useState } from 'react';
import { Award, Car, Download, Gift, Wallet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Pelanggan, Transaksi } from '../types/washplate';
import {
  type ReportDateRange,
  computeReportMetrics,
  exportTransactionsCsv,
  filterTransactionsByRange,
  formatPlat,
  formatRupiah,
  getTodayDateString,
} from '../utils/washplateLogic';

interface LaporanPageProps {
  pelangganList: Pelanggan[];
  transaksiList: Transaksi[];
}

const PIE_COLORS = ['#0891b2', '#0f172a', '#16a34a', '#d97706', '#6366f1'];

export function LaporanPage({
  pelangganList,
  transaksiList,
}: LaporanPageProps) {
  const [range, setRange] = useState<ReportDateRange>('hari_ini');

  const metrics = useMemo(
    () => computeReportMetrics(pelangganList, transaksiList, range),
    [pelangganList, transaksiList, range]
  );

  const handleDownloadCsv = () => {
    const ranged = filterTransactionsByRange(transaksiList, range);
    const csv = exportTransactionsCsv(ranged);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `washplate-transaksi-${range}-${getTodayDateString()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filter & CSV Export Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter rentang waktu laporan"
          className="grid grid-cols-3 sm:inline-flex gap-1.5 p-1 rounded-xl bg-slate-100"
        >
          {[
            { id: 'hari_ini' as const, label: 'Hari Ini' },
            { id: '7_hari' as const, label: '7 Hari' },
            { id: 'semua' as const, label: 'Semua' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={range === item.id}
              onClick={() => setRange(item.id)}
              className={`min-h-[44px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                range === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Unduh CSV Transaksi</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <section
        aria-label="KPI Laporan"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{range === 'hari_ini' ? 'Omzet Hari Ini' : 'Omzet Lunas'}</span>
            <Wallet className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-mono font-extrabold text-slate-900 tabular-nums">
            {formatRupiah(metrics.omzetLunas)}
          </p>
          <p className="text-xs text-slate-500">Khusus transaksi berstatus Lunas</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{range === 'hari_ini' ? 'Piutang Hari Ini' : 'Piutang Belum Bayar'}</span>
            <Wallet className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-mono font-extrabold text-amber-700 tabular-nums">
            {formatRupiah(metrics.piutangBelumBayar)}
          </p>
          <p className="text-xs text-slate-500">Belum Bayar & tidak Batal</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Jumlah Kendaraan Dicuci</span>
            <Car className="w-4 h-4 text-cyan-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-mono font-extrabold text-slate-900 tabular-nums">
            {metrics.jumlahKendaraan}{' '}
            <span className="text-sm font-sans font-medium text-slate-500">Unit</span>
          </p>
          <p className="text-xs text-slate-500">Tidak termasuk order Batal</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Cuci Gratis Loyalti</span>
            <Gift className="w-4 h-4 text-cyan-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-mono font-extrabold text-slate-900 tabular-nums">
            {metrics.cuciGratisDiberikan}{' '}
            <span className="text-sm font-sans font-medium text-slate-500">Kali</span>
          </p>
          <p className="text-xs text-slate-500">Diskon stempel diberikan</p>
        </div>
      </section>

      {/* 3 Responsive Recharts Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chart 1: Composed Chart Omzet & Kendaraan 7 Hari Terakhir */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Omzet & Jumlah Kendaraan 7 Hari Terakhir
            </h2>
            <p className="text-xs text-slate-500">
              Grafik batang omzet (Rp) dan garis jumlah unit kendaraan
            </p>
          </div>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={metrics.sevenDaySeries}
                margin={{ top: 10, right: 20, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  padding={{ left: 8, right: 16 }}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}rb`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#0f172a' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    return name === 'Omzet'
                      ? [formatRupiah(num), 'Omzet Lunas']
                      : [`${num} Unit`, 'Kendaraan'];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  yAxisId="left"
                  dataKey="omzet"
                  name="Omzet"
                  fill="#0891b2"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={40}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="kendaraan"
                  name="Kendaraan"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0f172a' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 2: Donut Distribusi Layanan Terlaris */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Distribusi Layanan Terlaris
            </h2>
            <p className="text-xs text-slate-500">
              Berdasarkan rentang tanggal yang dipilih
            </p>
          </div>
          {metrics.serviceDistribution.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-xs text-slate-500">
              Belum ada data transaksi pada rentang ini.
            </div>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.serviceDistribution}
                    dataKey="jumlah"
                    nameKey="nama_layanan"
                    cx="50%"
                    cy="44%"
                    innerRadius={50}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {metrics.serviceDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.nama_layanan}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const payload = item?.payload as { omzet?: number } | undefined;
                      return [
                        `${Number(value ?? 0)}x (${formatRupiah(payload?.omzet ?? 0)})`,
                        'Order',
                      ];
                    }}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Chart 3: Jam Tersibuk (08:00 - 20:00) */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Jam Tersibuk (08:00 – 20:00)
            </h2>
            <p className="text-xs text-slate-500">
              Distribusi jumlah kendaraan masuk berdasarkan jam
            </p>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.hourlyBusySeries}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="jam"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => [`${Number(v ?? 0)} Transaksi`, 'Volume']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="jumlah"
                  name="Transaksi"
                  fill="#0f172a"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Top 5 Pelanggan Setia */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-cyan-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">
              Pelanggan Setia (Top 5)
            </h2>
          </div>

          {metrics.topLoyalCustomers.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data pelanggan.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.topLoyalCustomers.map((cust, idx) => (
                <div
                  key={cust.plat_nomor}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {cust.nama_pelanggan}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {formatPlat(cust.plat_nomor)} · {cust.jenis_kendaraan}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-sm text-cyan-700 tabular-nums">
                      {cust.total_kunjungan}x
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {formatRupiah(cust.total_belanja)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
