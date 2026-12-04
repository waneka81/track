import React, { useEffect, useState } from 'react';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import {
  Calendar,
  ChevronRight,
  Phone,
  Compass,
  Motorbike,
  Clock,
  CheckCircle2,
  Truck,
  FileSpreadsheet,
  LogOut,
  MapPin,
  Camera,
  RotateCcw,
} from 'lucide-react';

interface DashboardViewProps {
  trip: DeliveryTrip;
  onSelectDealer: (dealer: DealerStop) => void;
  onOpenMap: () => void;
  onOpenDriverProfile: () => void;
  onOpenSheetsSync: () => void;
  onOpenWarehouseCheckout: () => void;
  onResetSimulation?: () => void;
}

function formatTripDate(dateStr?: string): { short: string; long: string } {
  if (!dateStr || dateStr === '-') {
    return { short: 'Belum ada tanggal', long: 'Belum ada tanggal' };
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return { short: dateStr, long: dateStr };
  }
  return {
    short: parsed.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: '2-digit',
    }),
    long: parsed.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  trip,
  onSelectDealer,
  onOpenMap,
  onOpenDriverProfile,
  onOpenSheetsSync,
  onOpenWarehouseCheckout,
  onResetSimulation,
}) => {
  const [currentTimeText, setCurrentTimeText] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTimeText(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const completedStopsCount = trip.stops.filter((s) => s.status === 'completed').length;
  const completedUnits = trip.stops
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.qtyUnit, 0);

  const hasStops = trip.stops.length > 0;
  const hasAnyStopStarted =
    hasStops && trip.stops.some((s) => s.status !== 'pending');
  const isAllDelivered =
    hasStops && trip.stops.every((s) => s.status === 'completed');
  const isDeparted =
    hasStops && (trip.originDepo.status === 'departed' || hasAnyStopStarted);
  const isInTransit =
    hasStops && !isAllDelivered && (hasAnyStopStarted || trip.originDepo.status === 'departed');

  const progressWidth = isAllDelivered
    ? '100%'
    : isInTransit
    ? '50%'
    : isDeparted
    ? '15%'
    : '0%';

  const progressBarColor = isAllDelivered
    ? 'bg-emerald-500'
    : isInTransit
    ? 'bg-gradient-to-r from-amber-500 to-blue-600'
    : 'bg-amber-500';

  const progressStatusText = !hasStops
    ? 'Belum ada jadwal'
    : isAllDelivered
    ? 'Delivered · Semua unit terkirim'
    : isInTransit
    ? `Intransit · ${completedStopsCount}/${trip.stops.length} Dealer`
    : isDeparted
    ? 'Depart · Siap jalan'
    : 'Menunggu Check Out Gudang';

  const progressStatusColor = !hasStops
    ? 'text-slate-400'
    : isAllDelivered
    ? 'text-emerald-700'
    : isInTransit
    ? 'text-blue-600'
    : isDeparted
    ? 'text-amber-700'
    : 'text-slate-500';

  const driverCardStatus: {
    label: 'Depart' | 'Intransit' | 'Delivered';
    className: string;
    dotClass: string;
  } = isAllDelivered
    ? {
        label: 'Delivered',
        className: 'bg-emerald-50/90 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
      }
    : isInTransit
    ? {
        label: 'Intransit',
        className: 'bg-blue-50/90 text-blue-700 border-blue-200',
        dotClass: 'bg-blue-600',
      }
    : {
        label: 'Depart',
        className: isDeparted
          ? 'bg-amber-50/90 text-amber-700 border-amber-200'
          : 'bg-slate-100/90 text-slate-600 border-slate-200',
        dotClass: isDeparted ? 'bg-amber-500' : 'bg-slate-400',
      };

  const formattedDate = formatTripDate(trip.date);
  const driverInitials =
    trip.driverName && trip.driverName !== 'Belum ada data driver' && trip.driverName !== '-'
      ? trip.driverName
          .split(' ')
          .map((n) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase()
      : 'DR';

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col">
      {/* 1. Card Header Tanggal & Identitas Driver Statis, Selebar Layar, Menempel pada Header Aplikasi */}
      <div className="shrink-0 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        {/* Bar Tanggal, Jam & Jumlah Unit (Sejajar & Rata Tengah, Full Screen Width) */}
        <div className="w-full bg-slate-900 text-white">
          <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-1.5 flex items-center justify-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-xs whitespace-nowrap">
            <div className="flex items-center gap-1 font-medium min-w-0">
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-400 shrink-0" />
              <span className="sm:hidden truncate">{formattedDate.short}</span>
              <span className="hidden sm:inline truncate">{formattedDate.long}</span>
            </div>
            <span className="text-slate-500 shrink-0">·</span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums shrink-0">
              {currentTimeText} WIB
            </span>
            <span className="text-slate-500 shrink-0">·</span>
            <span className="font-mono font-bold text-white tabular-nums shrink-0">
              {trip.actualLoad} Unit
            </span>
          </div>
        </div>

        {/* Identitas Driver 2 Baris (Baris 1: Nama & No HP, Baris 2: Nopol & Nama Ekspedisi) */}
        <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-2 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div
              onClick={onOpenDriverProfile}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden shrink-0 cursor-pointer shadow-xs hover:opacity-90 transition-opacity bg-slate-900 text-white font-bold text-sm flex items-center justify-center aspect-square"
              title="Lihat Profil Pengemudi"
            >
              {trip.driverPhotoUrl ? (
                <img
                  src={trip.driverPhotoUrl}
                  alt={trip.driverName}
                  className="w-full h-full rounded-full object-cover aspect-square block"
                />
              ) : (
                <span>{driverInitials}</span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              {/* Baris 1: Nama & No HP */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-slate-900 text-[13px] sm:text-sm leading-tight truncate">
                  {trip.driverName}
                </span>
                <span className="text-slate-300 shrink-0">·</span>
                <span className="font-mono text-slate-700 text-[11px] sm:text-xs flex items-center gap-1 tabular-nums shrink-0 whitespace-nowrap">
                  <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                  {trip.driverPhone}
                </span>
              </div>

              {/* Baris 2: Nopol & Nama Ekspedisi */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono font-bold text-slate-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] shrink-0 whitespace-nowrap leading-none">
                  {trip.vehiclePlate}
                </span>
                <span className="text-[11px] sm:text-xs text-slate-600 truncate">
                  {trip.expeditionName}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] sm:text-xs font-bold whitespace-nowrap ${driverCardStatus.className}`}
              title={`Status Pengiriman: ${driverCardStatus.label}`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${driverCardStatus.dotClass}`} />
              <span>{driverCardStatus.label}</span>
            </span>

            <button
              onClick={onOpenMap}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer shrink-0 transition-colors"
            >
              <Compass className="w-4 h-4 text-red-600" />
              <span>Peta Rute</span>
            </button>
          </div>
        </div>
      </div>

      {/* Konten Utama Dashboard (Lebar Seragam dengan Seluruh Menu) */}
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 pt-2 sm:pt-3 flex-1 min-h-0 flex flex-col">
        {/* Progress Pengiriman Horizontal (Statis di atas daftar, skala 75% dengan lebar tetap) */}
        <div className="shrink-0 pb-1.5 sm:pb-2 w-full">
          <div className="w-full bg-white/85 backdrop-blur-md rounded-lg border border-slate-200/90 shadow-xs px-2.5 sm:px-3 py-[7px]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[9.5px] sm:text-[10px] leading-tight font-bold text-slate-700">
                Progress Pengiriman
              </span>
              <span className={`text-[9.5px] sm:text-[10px] leading-tight font-semibold truncate ${progressStatusColor}`}>
                {progressStatusText}
              </span>
            </div>

            <div className="relative">
              {/* Garis Mendatar Kiri ke Kanan */}
              <div className="absolute top-[5px] left-[16.666%] right-[16.666%] h-[2px] bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                  style={{ width: progressWidth }}
                />
              </div>

              {/* 3 Checkpoints: Depart, Intransit, Delivered */}
              <div className="relative grid grid-cols-3 items-start">
                {/* Checkpoint 1: Depart */}
                <div className="flex flex-col items-center text-center">
                  <div
                    className={`w-3 h-3 rounded-full border-[1.5px] transition-colors ${
                      isAllDelivered
                        ? 'bg-emerald-500 border-emerald-200'
                        : isDeparted
                        ? 'bg-amber-500 border-amber-200'
                        : 'bg-slate-200 border-slate-300'
                    }`}
                  />
                  <span
                    className={`mt-[3px] text-[9px] sm:text-[9.5px] leading-tight ${
                      isAllDelivered
                        ? 'font-bold text-emerald-700'
                        : isDeparted
                        ? 'font-bold text-amber-700'
                        : 'font-medium text-slate-400'
                    }`}
                  >
                    Depart
                  </span>
                </div>

                {/* Checkpoint 2: Intransit */}
                <div className="flex flex-col items-center text-center">
                  <div
                    className={`w-3 h-3 rounded-full border-[1.5px] transition-colors ${
                      isAllDelivered
                        ? 'bg-emerald-500 border-emerald-200'
                        : isInTransit
                        ? 'bg-blue-600 border-blue-200 ring-[3px] ring-blue-100'
                        : 'bg-slate-200 border-slate-300'
                    }`}
                  />
                  <span
                    className={`mt-[3px] text-[9px] sm:text-[9.5px] leading-tight ${
                      isAllDelivered
                        ? 'font-bold text-emerald-700'
                        : isInTransit
                        ? 'font-bold text-blue-700'
                        : 'font-medium text-slate-400'
                    }`}
                  >
                    Intransit
                  </span>
                </div>

                {/* Checkpoint 3: Delivered */}
                <div className="flex flex-col items-center text-center">
                  <div
                    className={`w-3 h-3 rounded-full border-[1.5px] transition-colors ${
                      isAllDelivered
                        ? 'bg-emerald-600 border-emerald-200 ring-[3px] ring-emerald-100'
                        : 'bg-slate-200 border-slate-300'
                    }`}
                  />
                  <span
                    className={`mt-[3px] text-[9px] sm:text-[9.5px] leading-tight ${
                      isAllDelivered
                        ? 'font-bold text-emerald-700'
                        : 'font-medium text-slate-400'
                    }`}
                  >
                    Delivered
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Kontainer Scrollable untuk Gudang Asal & Timeline Stop Dealer */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 sm:space-y-3 pb-3">
        {/* 2. Card Gudang Asal, Waktu Berangkat & Check Out */}
        <div
          className={`rounded-xl border px-3 py-2 shadow-xs text-xs transition-colors backdrop-blur-sm ${
            isDeparted
              ? 'bg-white/90 border-emerald-300'
              : 'bg-white/85 border-slate-200/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 font-bold shadow-xs transition-colors ${
                  isDeparted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                🏢
              </div>
              <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                <span className="font-mono font-bold text-slate-500 text-xs sm:text-[13px]">
                  {trip.originDepo.code}
                </span>
                <span className="text-slate-300">·</span>
                <h3 className="font-bold text-slate-900 text-sm sm:text-[15px] truncate">
                  {trip.originDepo.name}
                </h3>
              </div>
            </div>

            <span className="font-bold text-slate-900 text-xs sm:text-sm whitespace-nowrap tabular-nums shrink-0">
              {trip.actualLoad} Unit
            </span>
          </div>

          <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-1 text-[11px] sm:text-xs text-slate-600 whitespace-nowrap">
              <span
                className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                  isDeparted ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                aria-label={isDeparted ? 'Sudah berangkat' : 'Belum berangkat'}
              />
              <span className="shrink-0">Berangkat:</span>
              <span
                className={`font-mono font-bold tabular-nums truncate ${
                  isDeparted ? 'text-emerald-700' : 'text-slate-800'
                }`}
              >
                {trip.originDepo.departureDate && isDeparted
                  ? `${trip.originDepo.departureDate} · ${trip.originDepo.departureTime}`
                  : trip.originDepo.departureTime}
              </span>
            </div>

            {hasStops && (
              <div className="flex items-center gap-1.5 shrink-0">
                {(isDeparted || hasAnyStopStarted) && onResetSimulation && (
                  <button
                    type="button"
                    onClick={onResetSimulation}
                    title="Reset status & check out untuk simulasi ulang"
                    className="min-h-[34px] px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3 text-amber-700" />
                    <span>Reset</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenWarehouseCheckout}
                  className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    isDeparted
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                      : 'bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-xs'
                  }`}
                >
                  {isDeparted ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5 text-white" />
                  )}
                  <span>Check Out</span>
                </button>
              </div>
            )}
          </div>

          {isDeparted && (trip.originDepo.checkoutLocation || trip.originDepo.checkoutPhotoUrl) && (
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
              <div className="flex items-center gap-1 min-w-0 truncate">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {trip.originDepo.checkoutLocation?.addressName || trip.originDepo.address}
                </span>
              </div>
              {trip.originDepo.checkoutPhotoUrl && (
                <button
                  type="button"
                  onClick={onOpenWarehouseCheckout}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold shrink-0 cursor-pointer hover:bg-emerald-100 transition-colors"
                >
                  <Camera className="w-3 h-3" />
                  <span>Foto</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 3. Timeline Stop Dealer */}
        <div className="space-y-2.5 pt-0.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[15px] sm:text-base font-bold text-slate-900 tracking-tight">
              Timeline Stop Dealer
            </h2>
            <span className="text-xs sm:text-[13px] font-semibold text-slate-500 tabular-nums">
              {completedUnits} / {trip.actualLoad} Unit terkirim
            </span>
          </div>

          {trip.stops.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900 text-sm">
                  Belum Ada Data Pengiriman dari Google Sheet
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Aplikasi kini hanya menampilkan data langsung dari Google Sheet yang terintegrasi. Silakan hubungkan dan tarik jadwal pengiriman Anda.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenSheetsSync}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Hubungkan & Tarik Data Google Sheet</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 relative">
              {trip.stops.map((stop, index) => {
                const isCompleted = stop.status === 'completed';
                const isInTransitStop = stop.status === 'in_transit' || stop.status === 'arrived';

                const circleBg = isCompleted
                  ? 'bg-emerald-600'
                  : isInTransitStop
                  ? 'bg-blue-600'
                  : 'bg-amber-500';

                const cardBorder = isInTransitStop
                  ? 'border-blue-300 ring-1 ring-blue-100 bg-white/90 backdrop-blur-sm'
                  : 'border-slate-200/90 bg-white/85 backdrop-blur-sm';

                let badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200/80';
                let StatusIcon = Clock;
                let statusLabel = 'Menunggu';

                if (isCompleted) {
                  badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
                  StatusIcon = CheckCircle2;
                  statusLabel = 'Selesai';
                } else if (isInTransitStop) {
                  badgeStyle = 'bg-blue-50 text-blue-600 border-blue-200/80';
                  StatusIcon = Truck;
                  statusLabel = 'Dalam Perjalanan';
                }

                return (
                  <div
                    key={stop.id}
                    className="relative flex items-stretch gap-2 sm:gap-3 group"
                  >
                    <div className="relative flex flex-col items-center justify-center shrink-0 w-5 sm:w-6">
                      {index > 0 && (
                        <div
                          className="absolute top-0 bottom-1/2 w-[1.5px] bg-slate-300 z-0 pointer-events-none"
                          style={{ top: '-0.75rem' }}
                        />
                      )}

                      {index < trip.stops.length - 1 && (
                        <div
                          className="absolute top-1/2 bottom-0 w-[1.5px] bg-slate-300 z-0 pointer-events-none"
                          style={{ bottom: '-0.75rem' }}
                        />
                      )}

                      <div
                        className={`relative z-10 w-[18px] h-[18px] sm:w-5 sm:h-5 rounded-full flex items-center justify-center font-bold text-[10px] sm:text-[11px] leading-none text-white shadow-xs shrink-0 select-none ${circleBg}`}
                      >
                        {isCompleted ? '✓' : index + 1}
                      </div>
                    </div>

                    <div
                      onClick={() => onSelectDealer(stop)}
                      className={`flex-1 min-h-[72px] sm:min-h-[76px] rounded-2xl border px-3.5 py-2.5 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-1 ${cardBorder}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${badgeStyle}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          <span>{statusLabel}</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 shrink-0 tabular-nums">
                          <Motorbike className="w-4 h-4 text-slate-600" />
                          <span className="whitespace-nowrap">{stop.qtyUnit} Unit</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0 flex items-center gap-1.5 flex-1 overflow-hidden">
                          <span className="font-mono font-bold text-xs sm:text-[13px] text-red-600 shrink-0">
                            {stop.dealerCode}
                          </span>
                          <span className="text-slate-300 shrink-0">·</span>
                          <h3
                            className="font-bold text-slate-900 text-[13px] sm:text-[15px] truncate group-hover:text-red-600 transition-colors"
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
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
