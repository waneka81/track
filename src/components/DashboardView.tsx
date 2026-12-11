import React, { useEffect, useState } from 'react';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import {
  Calendar,
  ChevronRight,
  Motorbike,
  Clock,
  CheckCircle2,
  Check,
  Truck,
  FileSpreadsheet,
  RotateCcw,
  ClipboardCheck,
} from 'lucide-react';
import { formatDateDDMMMYY } from '../utils/formatDuration';
import { formatCleanWarehouseName } from '../data/warehouses';

interface DashboardViewProps {
  trip: DeliveryTrip;
  armadaTrips?: DeliveryTrip[];
  userRole?: 'driver' | 'admin' | 'public';
  currentUser?: string;
  googleUser?: {
    displayName?: string | null;
    email?: string | null;
    photoURL?: string | null;
  } | null;
  onSelectDealer: (dealer: DealerStop, tripId?: string) => void;
  onOpenMap?: (tripId?: string) => void;
  onOpenDriverProfile: () => void;
  onOpenSheetsSync: () => void;
  onOpenWarehouseCheckout: (tripId?: string) => void;
  onResetSimulation?: (tripId?: string) => void;
}

function truncateDealerNameByWord(name: string, maxChars: number): string {
  const normalized = (name || '').trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxChars) return normalized;

  const words = normalized.split(' ');
  let result = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${result} ${words[i]}`;
    if (candidate.length > maxChars) break;
    result = candidate;
  }
  return result;
}

function formatTripDate(dateStr?: string): {
  short: string;
  long: string;
  dateOnly: string;
} {
  if (!dateStr || dateStr === '-') {
    return {
      short: 'Belum ada tanggal',
      long: 'Belum ada tanggal',
      dateOnly: 'Belum ada tanggal',
    };
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    const withoutWeekday = dateStr.replace(/^[A-Za-zÀ-ÿ]+,\s*/, '');
    return {
      short: dateStr,
      long: dateStr,
      dateOnly: withoutWeekday || dateStr,
    };
  }
  return {
    short: parsed.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    long: parsed.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    dateOnly: formatDateDDMMMYY(dateStr),
  };
}

function getTripMetrics(targetTrip: DeliveryTrip) {
  const completedStopsCount = targetTrip.stops.filter((s) => s.status === 'completed').length;
  const completedUnits = targetTrip.stops
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.qtyUnit, 0);

  const hasStops = targetTrip.stops.length > 0;
  const hasAnyStopStarted =
    hasStops && targetTrip.stops.some((s) => s.status !== 'pending');
  const isAllDelivered =
    hasStops && targetTrip.stops.every((s) => s.status === 'completed');
  const isDeparted =
    hasStops && (targetTrip.originDepo.status === 'departed' || hasAnyStopStarted);
  const isInTransit =
    hasStops &&
    !isAllDelivered &&
    (hasAnyStopStarted || targetTrip.originDepo.status === 'departed');

  const statusInfo: {
    label: 'Depart' | 'Intransit' | 'Delivered';
    textClass: string;
    icon: 'delivered' | 'transit' | 'depart';
  } = isAllDelivered
    ? {
        label: 'Delivered',
        textClass: 'text-emerald-700',
        icon: 'delivered',
      }
    : isInTransit
    ? {
        label: 'Intransit',
        textClass: 'text-sky-700',
        icon: 'transit',
      }
    : {
        label: 'Depart',
        textClass: isDeparted ? 'text-amber-700' : 'text-slate-600',
        icon: 'depart',
      };

  return {
    completedStopsCount,
    completedUnits,
    hasStops,
    hasAnyStopStarted,
    isAllDelivered,
    isDeparted,
    isInTransit,
    statusInfo,
  };
}

const TRIP_CARD_THEMES = [
  {
    sectionBg:
      'bg-white/55 backdrop-blur-xl border-white/80 shadow-[0_8px_28px_rgba(15,23,42,0.055)]',
    headerBorder: 'border-slate-200/60',
    tripTag: 'text-slate-900',
    progressCard:
      'bg-white/70 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseCard:
      'bg-sky-50/55 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseDivider: 'border-slate-300/45',
    warehouseUnitBox: 'bg-white/75 backdrop-blur-md border-white/90',
    dealerCard:
      'bg-white/70 backdrop-blur-xl border-white/85 hover:bg-white/88 hover:border-sky-300/80',
    dealerCardActive:
      'bg-white/88 backdrop-blur-xl border-sky-400/80 ring-1 ring-sky-200/70',
  },
  {
    sectionBg:
      'bg-[#FAF8F4]/58 backdrop-blur-xl border-white/80 shadow-[0_8px_28px_rgba(15,23,42,0.055)]',
    headerBorder: 'border-stone-200/60',
    tripTag: 'text-stone-900',
    progressCard:
      'bg-white/72 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseCard:
      'bg-amber-50/45 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseDivider: 'border-stone-300/45',
    warehouseUnitBox: 'bg-white/75 backdrop-blur-md border-white/90',
    dealerCard:
      'bg-white/70 backdrop-blur-xl border-white/85 hover:bg-white/88 hover:border-stone-300',
    dealerCardActive:
      'bg-white/88 backdrop-blur-xl border-stone-400/80 ring-1 ring-stone-200/70',
  },
  {
    sectionBg:
      'bg-[#F1F8F5]/58 backdrop-blur-xl border-white/80 shadow-[0_8px_28px_rgba(15,23,42,0.055)]',
    headerBorder: 'border-emerald-200/50',
    tripTag: 'text-emerald-950',
    progressCard:
      'bg-white/72 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseCard:
      'bg-emerald-50/45 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseDivider: 'border-emerald-200/55',
    warehouseUnitBox: 'bg-white/75 backdrop-blur-md border-white/90',
    dealerCard:
      'bg-white/70 backdrop-blur-xl border-white/85 hover:bg-white/88 hover:border-emerald-300/80',
    dealerCardActive:
      'bg-white/88 backdrop-blur-xl border-emerald-400/80 ring-1 ring-emerald-200/70',
  },
  {
    sectionBg:
      'bg-[#F2F4FA]/58 backdrop-blur-xl border-white/80 shadow-[0_8px_28px_rgba(15,23,42,0.055)]',
    headerBorder: 'border-indigo-200/50',
    tripTag: 'text-indigo-950',
    progressCard:
      'bg-white/72 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseCard:
      'bg-indigo-50/45 backdrop-blur-xl border-white/85 shadow-[0_6px_22px_rgba(15,23,42,0.045)]',
    warehouseDivider: 'border-indigo-200/55',
    warehouseUnitBox: 'bg-white/75 backdrop-blur-md border-white/90',
    dealerCard:
      'bg-white/70 backdrop-blur-xl border-white/85 hover:bg-white/88 hover:border-indigo-300/80',
    dealerCardActive:
      'bg-white/88 backdrop-blur-xl border-indigo-400/80 ring-1 ring-indigo-200/70',
  },
] as const;

type TripCardTheme = (typeof TRIP_CARD_THEMES)[number];

export const DashboardView: React.FC<DashboardViewProps> = ({
  trip,
  armadaTrips,
  userRole = 'driver',
  currentUser,
  googleUser,
  onSelectDealer,
  onOpenDriverProfile,
  onOpenSheetsSync,
  onOpenWarehouseCheckout,
  onResetSimulation,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const currentTimeText = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const currentHour = now.getHours();
  const greetingText =
    currentHour >= 4 && currentHour < 11
      ? 'Selamat pagi'
      : currentHour >= 11 && currentHour < 15
      ? 'Selamat siang'
      : currentHour >= 15 && currentHour < 18
      ? 'Selamat sore'
      : 'Selamat malam';

  const tripsToRender =
    armadaTrips && armadaTrips.length > 0 ? armadaTrips : [trip];
  const hasMultipleTrips = tripsToRender.length > 1;

  const formattedDate = formatTripDate(trip.date);

  const driverDisplayName = (() => {
    const rawTripDriver = trip.driverName?.trim();
    if (
      rawTripDriver &&
      rawTripDriver !== '-' &&
      rawTripDriver.toLowerCase() !== 'belum ada data driver'
    ) {
      return rawTripDriver;
    }

    const rawCurrentUser = currentUser?.trim();
    if (
      rawCurrentUser &&
      rawCurrentUser !== '-' &&
      rawCurrentUser.toLowerCase() !== 'pengguna' &&
      rawCurrentUser.toLowerCase() !== 'pengguna google' &&
      rawCurrentUser.toLowerCase() !== 'belum ada data driver'
    ) {
      return rawCurrentUser;
    }

    const googleName = googleUser?.displayName?.trim();
    if (googleName) {
      return googleName;
    }

    if (googleUser?.email) {
      const emailPrefix = googleUser.email.split('@')[0]?.trim();
      if (emailPrefix) {
        return emailPrefix;
      }
    }

    return 'Driver';
  })();

  const driverInitials = driverDisplayName
    ? driverDisplayName
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .slice(0, 1)
        .toUpperCase()
    : 'D';

  const driverPhoto = trip.driverPhotoUrl || googleUser?.photoURL || null;

  const nextGuidedAction = (() => {
    const hasAnyLoadedStops = tripsToRender.some((t) => t.stops.length > 0);
    if (!hasAnyLoadedStops) {
      return {
        label: 'Tarik Sheet',
        title: 'Hubungkan & Tarik Data Google Sheet',
        colorClass:
          'bg-emerald-700/95 hover:bg-emerald-800 text-white border-emerald-500/40 shadow-[0_6px_16px_rgba(4,120,87,0.28)]',
        icon: <FileSpreadsheet className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0" />,
        onClick: onOpenSheetsSync,
      };
    }

    const activeWorkflowTrip = tripsToRender.find(
      (t) => t.stops.length > 0 && t.stops.some((s) => s.status !== 'completed')
    );

    if (!activeWorkflowTrip) {
      return {
        label: 'Selesai',
        title: 'Semua pengiriman selesai — Lihat Rekap Pengiriman',
        colorClass:
          'bg-emerald-700/95 hover:bg-emerald-800 text-white border-emerald-500/40 shadow-[0_6px_16px_rgba(4,120,87,0.28)]',
        icon: <Check className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0" strokeWidth={2.75} />,
        onClick: onOpenDriverProfile,
      };
    }

    const activeMetrics = getTripMetrics(activeWorkflowTrip);

    if (!activeMetrics.isDeparted) {
      return {
        label: 'Check Out',
        title: hasMultipleTrips
          ? `Check Out Gudang ${formatCleanWarehouseName(activeWorkflowTrip.originDepo.name) || activeWorkflowTrip.originDepo.name}`
          : 'Check Out Keberangkatan Gudang',
        colorClass:
          'bg-[#B91C24] hover:bg-[#9E161D] text-white border-white/30 shadow-[0_6px_16px_rgba(185,28,36,0.3)]',
        icon: <CheckCircle2 className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0" />,
        onClick: () => onOpenWarehouseCheckout(activeWorkflowTrip.id),
      };
    }

    const activeStopIdx = activeWorkflowTrip.stops.findIndex(
      (s) => s.status === 'arrived' || s.status === 'in_transit'
    );
    const nextStopIdx =
      activeStopIdx >= 0
        ? activeStopIdx
        : activeWorkflowTrip.stops.findIndex((s) => s.status !== 'completed');
    const nextStop =
      nextStopIdx >= 0
        ? activeWorkflowTrip.stops[nextStopIdx]
        : activeWorkflowTrip.stops[0];

    return {
      label: 'Serah Terima',
      title: `Lanjut Serah Terima Titik #${(nextStopIdx >= 0 ? nextStopIdx : 0) + 1}: ${nextStop.dealerName}`,
      colorClass:
        'bg-sky-700/95 hover:bg-sky-800 text-white border-sky-400/40 shadow-[0_6px_16px_rgba(3,105,161,0.28)]',
      icon: <ClipboardCheck className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0" />,
      onClick: () => onSelectDealer(nextStop, activeWorkflowTrip.id),
    };
  })();

  const renderProgressBlock = (
    metrics: ReturnType<typeof getTripMetrics>,
    tripTheme: TripCardTheme
  ) => {
    const step1Done = metrics.isDeparted || metrics.isInTransit || metrics.isAllDelivered;
    const step2Active = metrics.isInTransit;
    const step2Done = metrics.isAllDelivered;
    const step3Done = metrics.isAllDelivered;

    const progressDotIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

    return (
      <div className={`w-full rounded-2xl border px-3.5 py-2.5 ${tripTheme.progressCard}`}>
        <div className="relative">
          {/* Connector track 1 -> 2 */}
          <div
            className="absolute top-[7.5px] left-[calc(16.666%+12px)] right-[calc(50%+12px)] flex items-center justify-between pointer-events-none"
            aria-hidden="true"
          >
            {progressDotIndices.map((dotIdx) => {
              const dotColor =
                step2Done || step2Active
                  ? 'bg-emerald-600'
                  : step1Done && dotIdx < 5
                  ? 'bg-amber-500'
                  : 'bg-slate-300/85';
              return (
                <span
                  key={dotIdx}
                  className={`w-[3px] h-[3px] rounded-full shrink-0 transition-colors duration-200 ${dotColor}`}
                />
              );
            })}
          </div>

          {/* Connector track 2 -> 3 */}
          <div
            className="absolute top-[7.5px] left-[calc(50%+12px)] right-[calc(16.666%+12px)] flex items-center justify-between pointer-events-none"
            aria-hidden="true"
          >
            {progressDotIndices.map((dotIdx) => {
              const dotColor = step3Done
                ? 'bg-emerald-600'
                : step2Active && dotIdx < 5
                ? 'bg-sky-600'
                : 'bg-slate-300/85';
              return (
                <span
                  key={dotIdx}
                  className={`w-[3px] h-[3px] rounded-full shrink-0 transition-colors duration-200 ${dotColor}`}
                />
              );
            })}
          </div>

          <div className="relative grid grid-cols-3 items-start">
            {/* Step 1: Departed */}
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                  step1Done
                    ? step3Done || step2Active
                      ? 'bg-emerald-700 text-white'
                      : 'bg-amber-600 text-white ring-[3px] ring-amber-100'
                    : 'bg-slate-200/85 text-slate-400'
                }`}
              >
                {step1Done ? (
                  <Check className="w-[11px] h-[11px]" strokeWidth={3} />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                )}
              </div>
              <span
                className={`mt-1 text-xs leading-tight ${
                  step1Done ? 'font-bold text-slate-900' : 'font-semibold text-slate-500'
                }`}
              >
                Departed
              </span>
            </div>

            {/* Step 2: Intransit */}
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                  step2Done
                    ? 'bg-emerald-700 text-white'
                    : step2Active
                    ? 'bg-sky-700 text-white ring-[3px] ring-sky-100'
                    : 'bg-slate-200/85 text-slate-500'
                }`}
              >
                {step2Done ? (
                  <Check className="w-[11px] h-[11px]" strokeWidth={3} />
                ) : step2Active ? (
                  <Truck className="w-[11px] h-[11px]" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                )}
              </div>
              <span
                className={`mt-1 text-xs leading-tight ${
                  step2Done
                    ? 'font-bold text-slate-900'
                    : step2Active
                    ? 'font-bold text-sky-800'
                    : 'font-semibold text-slate-500'
                }`}
              >
                Intransit
              </span>
            </div>

            {/* Step 3: Delivered */}
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                  step3Done
                    ? 'bg-emerald-700 text-white ring-[3px] ring-emerald-100'
                    : 'bg-slate-200/85 text-slate-500'
                }`}
              >
                {step3Done ? (
                  <Check className="w-[11px] h-[11px]" strokeWidth={3} />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                )}
              </div>
              <span
                className={`mt-1 text-xs leading-tight ${
                  step3Done ? 'font-bold text-slate-900' : 'font-semibold text-slate-500'
                }`}
              >
                Delivered
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderWarehouseCard = (
    targetTrip: DeliveryTrip,
    metrics: ReturnType<typeof getTripMetrics>,
    tripTheme: TripCardTheme
  ) => {
    const showResetBtn =
      userRole === 'admin' &&
      (metrics.isDeparted || metrics.hasAnyStopStarted) &&
      Boolean(onResetSimulation);

    const formattedDepDate =
      targetTrip.originDepo.departureDate && targetTrip.originDepo.departureDate !== '-'
        ? formatDateDDMMMYY(targetTrip.originDepo.departureDate)
        : '-';

    const formattedDepTime =
      targetTrip.originDepo.departureTime && targetTrip.originDepo.departureTime !== '-'
        ? targetTrip.originDepo.departureTime
        : '-';

    return (
      <div className={`rounded-2xl border p-3.5 space-y-2.5 ${tripTheme.warehouseCard}`}>
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                metrics.isDeparted
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-800 text-white'
              }`}
            >
              <Truck className="w-3.5 h-3.5" strokeWidth={2.1} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg leading-tight truncate">
                <span className="italic font-medium text-slate-600">Gudang</span>{' '}
                <span className="not-italic font-bold text-slate-900">
                  {formatCleanWarehouseName(targetTrip.originDepo.name) ||
                    targetTrip.originDepo.name}
                </span>
              </h3>
            </div>
          </div>

          <div
            className={`border rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1.5 shrink-0 ${tripTheme.warehouseUnitBox}`}
          >
            <Motorbike className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
              {targetTrip.actualLoad} Unit
            </span>
          </div>
        </div>

        <div
          className={`pt-2.5 border-t flex items-center justify-between gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-700 ${tripTheme.warehouseDivider}`}
        >
          <div className="flex items-start gap-1.5 min-w-0 flex-1 overflow-hidden">
            <span className="text-slate-600 font-medium leading-[14px] shrink-0">
              Departed:
            </span>
            <div className="flex flex-col min-w-0">
              <div className="inline-flex items-center gap-1 min-w-0 leading-[14px]">
                <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
                <span
                  className={`text-[11px] font-bold tabular-nums truncate ${
                    metrics.isDeparted ? 'text-slate-900' : 'text-slate-700'
                  }`}
                  title={formattedDepDate}
                >
                  {formattedDepDate}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 min-w-0 leading-[14px]">
                <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                <span
                  className={`text-[11px] font-bold tabular-nums truncate ${
                    metrics.isDeparted ? 'text-slate-900' : 'text-slate-600'
                  }`}
                  title={formattedDepTime}
                >
                  {formattedDepTime}
                </span>
              </div>
            </div>
          </div>

          {metrics.hasStops && (
            <div className="flex items-center gap-1.5 shrink-0">
              {showResetBtn && (
                <button
                  type="button"
                  onClick={() => onResetSimulation?.(targetTrip.id)}
                  title="Reset status & check out untuk simulasi ulang"
                  aria-label="Reset status & check out"
                  className="w-8 h-8 rounded-full border border-white/90 bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 transition-colors cursor-pointer inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenWarehouseCheckout(targetTrip.id)}
                className={`px-3 py-1.5 rounded-xl text-white text-[11px] sm:text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  metrics.isDeparted
                    ? 'bg-emerald-700 hover:bg-emerald-800 focus-visible:ring-emerald-700'
                    : 'bg-[#B91C24] hover:bg-[#9E161D] focus-visible:ring-[#B91C24]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
                <span>Check Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderStopList = (
    targetTrip: DeliveryTrip,
    metrics: ReturnType<typeof getTripMetrics>,
    tripTheme: TripCardTheme
  ) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
          Stop Dealer
        </h2>
        <div className="inline-flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-700 tabular-nums">
            {metrics.completedUnits} / {targetTrip.actualLoad} Unit
          </span>
          {metrics.isAllDelivered && (
            <span className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5" strokeWidth={3} />
            </span>
          )}
        </div>
      </div>

      {targetTrip.stops.length === 0 ? (
        <div className="glass-panel rounded-2xl border border-dashed border-slate-300/90 p-6 sm:p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-700 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Belum Ada Data Pengiriman dari Google Sheet
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Hubungkan dan tarik jadwal pengiriman dari Google Sheet untuk mulai memantau rute dealer.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm rounded-xl cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Hubungkan &amp; Tarik Data Google Sheet</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 relative">
          {targetTrip.stops.map((stop, index) => {
            const isCompleted = stop.status === 'completed';
            const isInTransitStop =
              stop.status === 'in_transit' || stop.status === 'arrived';

            const circleBg = isCompleted
              ? 'bg-emerald-700 text-white'
              : isInTransitStop
              ? 'bg-sky-700 text-white'
              : 'bg-slate-600 text-white';

            const lineColor = isCompleted ? 'bg-emerald-400/75' : 'bg-slate-300/80';

            const cardSurface = isInTransitStop
              ? tripTheme.dealerCardActive
              : tripTheme.dealerCard;

            let statusTextClass = 'text-slate-600';
            let StatusIcon = Clock;
            let statusLabel = 'Waiting';

            if (isCompleted) {
              statusTextClass = 'text-emerald-700';
              StatusIcon = CheckCircle2;
              statusLabel = 'Selesai';
            } else if (isInTransitStop) {
              statusTextClass = 'text-sky-700';
              StatusIcon = Truck;
              statusLabel = 'Intransit';
            }

            return (
              <div
                key={stop.id}
                className="relative flex items-stretch gap-2.5 group w-full min-w-0"
              >
                {/* Left Timeline Indicator */}
                <div className="relative flex flex-col items-center justify-center shrink-0 w-[18px]">
                  {index > 0 && (
                    <div
                      className={`absolute top-0 bottom-1/2 w-[2px] z-0 pointer-events-none ${lineColor}`}
                      style={{ top: '-0.5rem' }}
                    />
                  )}

                  {index < targetTrip.stops.length - 1 && (
                    <div
                      className={`absolute top-1/2 bottom-0 w-[2px] z-0 pointer-events-none ${lineColor}`}
                      style={{ bottom: '-0.5rem' }}
                    />
                  )}

                  <div
                    className={`relative z-10 w-[18px] h-[18px] rounded-full flex items-center justify-center font-bold text-[10px] leading-none shrink-0 select-none ${circleBg}`}
                  >
                    {isCompleted ? (
                      <Check className="w-[11px] h-[11px]" strokeWidth={3} />
                    ) : (
                      index + 1
                    )}
                  </div>
                </div>

                {/* Right Dealer Frosted Glass Card */}
                <button
                  type="button"
                  onClick={() => onSelectDealer(stop, targetTrip.id)}
                  className={`flex-1 min-w-0 w-full min-h-[66px] text-left rounded-2xl border px-3.5 py-2.5 shadow-[0_4px_16px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition-all duration-150 cursor-pointer flex flex-col justify-between gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C24] ${cardSurface}`}
                >
                  <div className="flex items-center justify-between gap-2 w-full min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${statusTextClass}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{statusLabel}</span>
                    </span>

                    <div className="flex items-center gap-1 text-[13px] sm:text-sm font-bold text-slate-800 shrink-0 tabular-nums">
                      <Motorbike className="w-3.5 h-3.5 text-slate-500" />
                      <span className="whitespace-nowrap">{stop.qtyUnit} Unit</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 min-w-0 w-full">
                    <div className="min-w-0 flex items-center gap-1.5 flex-1 overflow-hidden">
                      <span className="font-mono font-semibold text-xs sm:text-[13px] text-slate-500 shrink-0 tracking-tight">
                        {stop.dealerCode}
                      </span>
                      <span className="text-slate-300 text-xs shrink-0" aria-hidden="true">
                        ·
                      </span>
                      <h3
                        className="font-bold text-slate-900 text-[13px] sm:text-sm truncate min-w-0 group-hover:text-[#B91C24] transition-colors"
                        title={stop.dealerName}
                      >
                        <span className="sm:hidden">
                          {truncateDealerNameByWord(stop.dealerName, 22)}
                        </span>
                        <span className="hidden sm:inline">
                          {truncateDealerNameByWord(stop.dealerName, 34)}
                        </span>
                      </h3>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#B91C24] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderTripSection = (
    targetTrip: DeliveryTrip,
    tripIndex: number,
    showTripHeader: boolean
  ) => {
    const metrics = getTripMetrics(targetTrip);
    const tripTheme = TRIP_CARD_THEMES[tripIndex % TRIP_CARD_THEMES.length];

    if (!showTripHeader) {
      return (
        <section
          key={targetTrip.id}
          id={`trip-section-${targetTrip.id}`}
          className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start"
        >
          <div className="lg:col-span-5 space-y-2.5">
            {renderProgressBlock(metrics, tripTheme)}
            {renderWarehouseCard(targetTrip, metrics, tripTheme)}
          </div>
          <div className="lg:col-span-7">
            {renderStopList(targetTrip, metrics, tripTheme)}
          </div>
        </section>
      );
    }

    return (
      <section
        key={targetTrip.id}
        id={`trip-section-${targetTrip.id}`}
        className={`rounded-3xl border p-3 sm:p-4 space-y-3 ${tripTheme.sectionBg}`}
      >
        <div
          className={`flex items-center justify-between gap-2 pb-2.5 border-b min-w-0 flex-nowrap ${tripTheme.headerBorder}`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1 flex-nowrap overflow-hidden text-xs sm:text-sm">
            <span className={`font-extrabold tracking-tight shrink-0 whitespace-nowrap ${tripTheme.tripTag}`}>
              Trip {tripIndex + 1}
            </span>
            {targetTrip.date && (
              <>
                <span className="text-slate-300 shrink-0" aria-hidden="true">·</span>
                <span className="text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0 tabular-nums">
                  {formatTripDate(targetTrip.date).dateOnly}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${metrics.statusInfo.textClass}`}
            >
              {metrics.statusInfo.icon === 'delivered' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : metrics.statusInfo.icon === 'transit' ? (
                <Truck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{metrics.statusInfo.label}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {renderProgressBlock(metrics, tripTheme)}
            {renderWarehouseCard(targetTrip, metrics, tripTheme)}
          </div>
          <div className="lg:col-span-7">
            {renderStopList(targetTrip, metrics, tripTheme)}
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="w-full flex-1 min-h-0 overflow-y-auto">
      {/* Frosted Crimson Date & Time Strip */}
      <div className="w-full glass-header-bar pt-0 pb-6 px-3 sm:px-6 relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-10 right-12 w-44 h-44 rounded-full bg-white/10 blur-2xl"
          aria-hidden="true"
        />
        <div className="w-full max-w-6xl mx-auto flex justify-center relative z-10">
          <div className="inline-flex items-center justify-center gap-2.5 px-3.5 py-1 rounded-xl bg-slate-950/20 backdrop-blur-md border border-white/20 text-white text-xs font-medium whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-white/85 shrink-0" />
              <span className="sm:hidden">{formattedDate.short}</span>
              <span className="hidden sm:inline">{formattedDate.long}</span>
            </span>
            <span className="h-3.5 w-px bg-white/25 shrink-0" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-white/95 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-white/85 shrink-0" />
              <span>{currentTimeText} WIB</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Overlapping Curved Band */}
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-5 -mt-4 pb-6 space-y-3 relative z-10">
        {/* Driver Identity Frosted Glass Card */}
        <div className="bg-white/98 backdrop-blur-md rounded-2xl px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5 shadow-md border border-slate-200/80">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onOpenDriverProfile}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden shrink-0 cursor-pointer hover:opacity-90 transition-opacity bg-slate-800 text-white font-display font-bold text-base flex items-center justify-center border-2 border-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C24]"
              title="Lihat Profil Pengemudi"
            >
              {driverPhoto ? (
                <img
                  src={driverPhoto}
                  alt={driverDisplayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover block"
                />
              ) : (
                <span>{driverInitials}</span>
              )}
            </button>

            <div className="min-w-0 flex-1 space-y-0.5">
              <h1 className="text-slate-900 text-sm sm:text-base leading-tight truncate">
                <span className="italic font-medium text-slate-600">{greetingText},</span>{' '}
                <button
                  type="button"
                  onClick={onOpenDriverProfile}
                  className="not-italic font-bold text-slate-900 hover:text-[#B91C24] transition-colors cursor-pointer inline p-0 m-0 bg-transparent text-left"
                  title="Lihat Profil Pengemudi"
                >
                  {driverDisplayName}
                </button>
              </h1>
              <div className="flex items-center gap-1.5 min-w-0 flex-nowrap overflow-hidden text-[11px] sm:text-xs text-slate-600">
                <span className="font-mono font-bold text-slate-800 shrink-0 whitespace-nowrap tabular-nums">
                  {trip.vehiclePlate}
                </span>
                <span className="text-slate-300 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium truncate min-w-0 flex-1" title={trip.expeditionName}>
                  {trip.expeditionName}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={nextGuidedAction.onClick}
            title={nextGuidedAction.title}
            aria-label={`Action berikutnya: ${nextGuidedAction.label}`}
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full shrink-0 inline-flex flex-col items-center justify-center gap-0.5 border transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${nextGuidedAction.colorClass}`}
          >
            {nextGuidedAction.icon}
            <span className="text-[9px] sm:text-[10px] font-bold leading-none tracking-tight">
              Action
            </span>
          </button>
        </div>

        {/* Trip Content Sections */}
        <div className={hasMultipleTrips ? 'space-y-3' : ''}>
          {tripsToRender.map((t, idx) => renderTripSection(t, idx, hasMultipleTrips))}
        </div>
      </div>
    </div>
  );
};
