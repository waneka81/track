import React from 'react';
import { DriverPerformance } from '../types/logistics';
import {
  ArrowLeft,
  ShieldCheck,
  Award,
  Calendar,
  FileCheck,
  TrendingUp,
  Clock,
  Truck,
  CheckCircle2,
  AlertCircle,
  Phone,
  UserCheck,
} from 'lucide-react';

interface DriverProfileViewProps {
  performance: DriverPerformance;
  onBack: () => void;
}

export const DriverProfileView: React.FC<DriverProfileViewProps> = ({
  performance,
  onBack,
}) => {
  return (
    <div className="max-w-6xl mx-auto px-2 py-3 sm:px-4 sm:py-6 space-y-3 sm:space-y-5 overflow-x-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-red-600" />
          <span>Kembali</span>
        </button>

        <span className="text-[11px] font-mono font-semibold text-slate-500">
          ID: {performance.driverId}
        </span>
      </div>

      {/* Main Profile Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-5">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden shrink-0 shadow-sm bg-slate-100 flex items-center justify-center aspect-square">
              <img
                src={performance.photoUrl}
                alt={performance.name}
                className="w-full h-full rounded-full object-cover aspect-square block"
              />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">{performance.name}</h1>
                <span className="bg-blue-100 text-blue-800 text-[10px] sm:text-xs font-bold px-2 py-0.2 rounded-full">
                  Senior Fleet Captain
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Divisi Distribusi Motor · PT Trans Motor Logistika
              </p>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-slate-600 pt-0.5">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">Double Decker Truck</span>
                </span>
                <span className="text-slate-300">·</span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3 h-3 text-blue-600 shrink-0" />
                  <span className="font-mono">+62 812-8891-4501</span>
                </span>
              </div>
            </div>
          </div>

          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 bg-slate-50 p-2 sm:p-3 rounded-lg border border-slate-200 shrink-0">
            <span className="text-[10px] sm:text-[11px] text-slate-500 uppercase tracking-wider font-semibold block">
              Rating Safety
            </span>
            <div className="flex items-center gap-1">
              <span className="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums">
                {performance.rating}
              </span>
              <span className="text-amber-500 text-base">★</span>
              <span className="text-[10px] text-slate-500">/ 5.0</span>
            </div>
          </div>
        </div>

        {/* Legal Credentials & Licensing Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-4 mt-3 sm:mt-5 pt-3 sm:pt-4 border-t border-slate-100 text-xs">
          <div className="p-2.5 sm:p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 text-[11px] sm:text-xs">
                <FileCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Lisensi Mengemudi (SIM)</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                AKTIF
              </span>
            </div>
            <p className="font-semibold text-slate-900 text-xs">{performance.simType}</p>
            <div className="flex justify-between text-[10px] sm:text-[11px] text-slate-500 pt-0.5">
              <span>No. SIM: <strong className="font-mono text-slate-700">{performance.simNumber}</strong></span>
              <span>Berlaku: <strong className="text-slate-800">{performance.simExpiry}</strong></span>
            </div>
          </div>

          <div className="p-2.5 sm:p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 text-[11px] sm:text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span>Sertifikasi KIR & Uji Emisi</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                LULUS
              </span>
            </div>
            <p className="font-semibold text-slate-900 text-xs">{performance.kirExpiry}</p>
            <div className="text-[10px] text-slate-500 pt-0.5">
              <span>Uji pengereman & muatan 28-unit standar Dishub.</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 text-xs">
        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">On-Time (OTD)</span>
          <span className="text-xl sm:text-2xl font-extrabold text-emerald-600 tabular-nums mt-0.5 block">
            {performance.onTimeDeliveryRate}%
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">6 bulan terakhir</span>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Unit Terkirim</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5 block">
            {performance.totalUnitsDelivered.toLocaleString()} <span className="text-xs font-semibold text-slate-500">Unit</span>
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block truncate">Dealer authorized</span>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Total Trip Selesai</span>
          <span className="text-xl sm:text-2xl font-extrabold text-blue-600 tabular-nums mt-0.5 block">
            {performance.totalTripsCompleted} <span className="text-xs font-semibold text-slate-500">Trip</span>
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block truncate">Multi-stop rute</span>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Zero Accident</span>
          <span className="text-xl sm:text-2xl font-extrabold text-indigo-600 tabular-nums mt-0.5 block">
            {performance.zeroAccidentDays} <span className="text-xs font-semibold text-slate-500">Hari</span>
          </span>
          <span className="text-[10px] text-emerald-600 font-semibold mt-0.5 block truncate">Keselamatan Prima</span>
        </div>
      </div>

      {/* Monthly Performance: Mobile compact list + Desktop table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 sm:p-4 border-b border-slate-200 bg-slate-50/50">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900">
            Riwayat Tren Kinerja Bulanan
          </h2>
          <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5">
            Rekapitulasi ritase pengiriman dan ketepatan waktu serah terima unit.
          </p>
        </div>

        {/* Mobile View: No horizontal scrolling */}
        <div className="block sm:hidden divide-y divide-slate-100">
          {performance.performanceHistory.map((h, i) => (
            <div key={i} className="p-2.5 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900 text-xs block">{h.month}</span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {h.trips} Trip · {h.units} Unit
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-emerald-600 block">
                  {h.otdRate}% OTD
                </span>
                <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                  Target Tercapai
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop View: Full Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3">Periode Bulan</th>
                <th className="py-2.5 px-3">Jumlah Trip Distribusi</th>
                <th className="py-2.5 px-3">Total Unit Motor</th>
                <th className="py-2.5 px-3">On-Time Delivery (OTD)</th>
                <th className="py-2.5 px-3">Status Pencapaian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {performance.performanceHistory.map((h, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-800">{h.month}</td>
                  <td className="py-2.5 px-3 font-mono">{h.trips} Trip</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{h.units} Unit</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-emerald-600">{h.otdRate}%</td>
                  <td className="py-2.5 px-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Memenuhi Target
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Trips Log */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 sm:p-4 border-b border-slate-200 bg-slate-50/50">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900">
            Log Perjalanan Pengiriman Terakhir
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {performance.recentDeliveries.map((trip, idx) => (
            <div key={idx} className="p-2.5 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-red-600 text-xs">{trip.tripCode}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500 font-medium text-[11px]">{trip.date}</span>
                </div>
                <p className="text-slate-800 font-medium mt-0.5 text-xs truncate">{trip.route}</p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <span className="font-mono font-bold text-slate-900 text-xs">{trip.units} Unit Motor</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold ${
                    trip.otdStatus === 'Tepat Waktu'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {trip.otdStatus}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
