import React from 'react';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import {
  Calendar,
  ChevronRight,
  Phone,
  Compass,
  Package,
  Clock,
  CheckCircle2,
  Truck,
} from 'lucide-react';

interface DashboardViewProps {
  trip: DeliveryTrip;
  onSelectDealer: (dealer: DealerStop) => void;
  onOpenMap: () => void;
  onOpenDetailShortcut?: () => void;
  onOpenFleetMonitor?: () => void;
  onOpenDriverProfile: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  trip,
  onSelectDealer,
  onOpenMap,
  onOpenDriverProfile,
}) => {
  // Hitung total unit yang sudah selesai diserahterimakan
  const completedUnits = trip.stops
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.qtyUnit, 0);

  return (
    <div className="max-w-5xl w-full mx-auto px-3 sm:px-6 pt-2 sm:pt-3 pb-2 flex-1 flex flex-col justify-between">
      <div className="space-y-3 sm:space-y-3.5">
        {/* 1. Header Profil Driver Kompak (Nama, No Pol, Ekspedisi, No Telepon) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Top bar tanggal singkat & Muatan Total */}
          <div className="bg-slate-900 text-white px-3 sm:px-4 py-1.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[11px] sm:text-xs">
              <Calendar className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="sm:hidden">Rab, 21 Okt 26</span>
              <span className="hidden sm:inline">Rabu, 21 Oktober 2026</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-slate-300">{trip.tripCode}</span>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-mono text-slate-300">
                <span className="hidden sm:inline">Muatan: </span>
                <strong className="text-white font-bold">{trip.actualLoad} Unit</strong>
              </span>
            </div>
          </div>

          {/* Profil Driver Disederhanakan */}
          <div className="p-2 sm:p-2.5 px-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div
                onClick={onOpenDriverProfile}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden shrink-0 cursor-pointer shadow-xs hover:opacity-90 transition-opacity bg-slate-100 flex items-center justify-center aspect-square"
                title="Lihat Profil Pengemudi"
              >
                <img
                  src={trip.driverPhotoUrl}
                  alt={trip.driverName}
                  className="w-full h-full rounded-full object-cover aspect-square block"
                />
              </div>

              <div className="min-w-0 text-xs">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-slate-900 text-xs sm:text-sm">
                    {trip.driverName}
                  </span>
                  <span className="font-mono font-bold text-slate-900 bg-amber-100 border border-amber-300 px-1 py-0.2 rounded text-[10px] sm:text-[11px]">
                    {trip.vehiclePlate}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0 text-[11px] text-slate-600">
                  <span>{trip.expeditionName}</span>
                  <span className="text-slate-300 hidden sm:inline">·</span>
                  <span className="font-mono text-slate-700 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400 inline" />
                    {trip.driverPhone}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={onOpenMap}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold cursor-pointer shrink-0 transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-red-600" />
              <span>Peta Rute</span>
            </button>
          </div>
        </div>

        {/* 2. Depo Asal Keberangkatan */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 shadow-xs text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs shrink-0 font-bold shadow-xs">
              🏢
            </div>
            <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-slate-500 text-xs">
                {trip.originDepo.code}
              </span>
              <span className="text-slate-300">·</span>
              <h3 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                {trip.originDepo.name}
              </h3>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <span className="font-bold text-slate-900 text-xs sm:text-sm whitespace-nowrap">
              {trip.actualLoad} Unit
            </span>
          </div>
        </div>

        {/* 3. Timeline Stop Dealer dengan Garis Penghubung Antar Titik */}
        <div className="space-y-2.5 pt-0.5">
          {/* Header Timeline */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
              Timeline Stop Dealer
            </h2>
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              {completedUnits} / {trip.actualLoad} Unit terkirim
            </span>
          </div>

          {/* List Titik dengan Garis Penghubung Vertikal */}
          <div className="space-y-3 relative">
            {trip.stops.map((stop, index) => {
              const isCompleted = stop.status === 'completed';
              const isInTransit = stop.status === 'in_transit' || stop.status === 'arrived';

              // Warna Circle Badge:
              // - Biru (Blue) untuk Dalam Perjalanan / Sedang dikirim (seperti titik 1 pada gambar)
              // - Oranye/Amber untuk Menunggu (seperti titik 2, 3, 4 pada gambar)
              // - Hijau/Emerald untuk Selesai
              const circleBg = isCompleted
                ? 'bg-emerald-600'
                : isInTransit
                ? 'bg-blue-600'
                : 'bg-amber-500';

              // Card styling & border
              const cardBorder = isInTransit
                ? 'border-blue-300 ring-1 ring-blue-100 bg-white'
                : 'border-slate-200 bg-white';

              // Status pill badge setup
              let badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200/80';
              let StatusIcon = Clock;
              let statusLabel = 'Menunggu';

              if (isCompleted) {
                badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
                StatusIcon = CheckCircle2;
                statusLabel = 'Selesai';
              } else if (isInTransit) {
                badgeStyle = 'bg-blue-50 text-blue-600 border-blue-200/80';
                StatusIcon = Truck;
                statusLabel = 'Dalam Perjalanan';
              }

              return (
                <div
                  key={stop.id}
                  className="relative flex items-stretch gap-2.5 sm:gap-3.5 group"
                >
                  {/* Kolom Indikator Titik & Garis Penghubung */}
                  <div className="relative flex flex-col items-center justify-center shrink-0 w-9 sm:w-10">
                    {/* Garis penghubung atas (ke titik sebelumnya) */}
                    {index > 0 && (
                      <div
                        className="absolute top-0 bottom-1/2 w-0.5 bg-slate-300 z-0 pointer-events-none"
                        style={{ top: '-0.75rem' }}
                      />
                    )}

                    {/* Garis penghubung bawah (ke titik berikutnya) */}
                    {index < trip.stops.length - 1 && (
                      <div
                        className="absolute top-1/2 bottom-0 w-0.5 bg-slate-300 z-0 pointer-events-none"
                        style={{ bottom: '-0.75rem' }}
                      />
                    )}

                    {/* Lingkaran Titik Nomor */}
                    <div
                      className={`relative z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-extrabold text-sm sm:text-base text-white shadow-xs shrink-0 select-none ${circleBg}`}
                    >
                      {isCompleted ? '✓' : index + 1}
                    </div>
                  </div>

                  {/* Card Info Dealer dengan Ukuran Statis Seragam */}
                  <div
                    onClick={() => onSelectDealer(stop)}
                    className={`flex-1 h-[68px] sm:h-[72px] rounded-2xl border px-3 py-2 sm:py-2.5 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between ${cardBorder}`}
                  >
                    {/* Baris 1: Status badge di kiri & Jumlah unit di kanan */}
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold border shrink-0 ${badgeStyle}`}
                      >
                        <StatusIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span>{statusLabel}</span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 shrink-0">
                        <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
                        <span className="whitespace-nowrap">{stop.qtyUnit} Unit</span>
                      </div>
                    </div>

                    {/* Baris 2: Nama Dealer & Chevron Panah (Single line terpotong rapi dengan truncate) */}
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex items-center gap-1.5 flex-1 overflow-hidden">
                        <span className="font-mono font-bold text-[11px] sm:text-xs text-red-600 shrink-0">
                          {stop.dealerCode}
                        </span>
                        <span className="text-slate-300 shrink-0">·</span>
                        <h3
                          className="font-bold text-slate-900 text-xs sm:text-sm truncate group-hover:text-red-600 transition-colors"
                          title={stop.dealerName}
                        >
                          {stop.dealerName}
                        </h3>
                      </div>

                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-red-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
