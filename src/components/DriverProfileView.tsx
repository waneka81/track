import React from 'react';
import { User } from 'firebase/auth';
import { DeliveryTrip } from '../types/logistics';
import { ArrowLeft, Phone, FileSpreadsheet, CheckCircle2, Truck } from 'lucide-react';

interface DriverProfileViewProps {
  activeTrip: DeliveryTrip;
  allTrips: DeliveryTrip[];
  googleUser: User | null;
  onBack: () => void;
  onOpenSheetsSync: () => void;
}

export const DriverProfileView: React.FC<DriverProfileViewProps> = ({
  activeTrip,
  allTrips: rawTrips,
  googleUser,
  onBack,
  onOpenSheetsSync,
}) => {
  const normalizedDriver = activeTrip.driverName?.trim().toLowerCase() || '';
  const normalizedPlate = activeTrip.vehiclePlate?.trim().toLowerCase() || '';
  const hasValidDriver =
    Boolean(normalizedDriver) &&
    normalizedDriver !== '-' &&
    normalizedDriver !== 'belum ada data driver';
  const hasValidPlate = Boolean(normalizedPlate) && normalizedPlate !== '-';

  const driverTrips = rawTrips.filter((t) => {
    if (t.stops.length === 0) return false;
    if (hasValidPlate && t.vehiclePlate.trim().toLowerCase() === normalizedPlate) {
      return true;
    }
    if (hasValidDriver && t.driverName.trim().toLowerCase() === normalizedDriver) {
      return true;
    }
    return t.id === activeTrip.id;
  });

  const totalStops = driverTrips.reduce((sum, t) => sum + t.stops.length, 0);
  const completedStops = driverTrips.reduce(
    (sum, t) => sum + t.stops.filter((s) => s.status === 'completed').length,
    0
  );
  const totalUnits = driverTrips.reduce((sum, t) => sum + t.actualLoad, 0);
  const deliveredUnits = driverTrips.reduce(
    (sum, t) =>
      sum +
      t.stops
        .filter((s) => s.status === 'completed')
        .reduce((uSum, s) => uSum + s.qtyUnit, 0),
    0
  );

  const displayName =
    (activeTrip.driverName &&
    activeTrip.driverName !== 'Belum ada data driver' &&
    activeTrip.driverName !== '-'
      ? activeTrip.driverName
      : googleUser?.displayName) || 'Belum ada data driver';

  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 sm:py-4 space-y-2.5 sm:space-y-3.5 overflow-x-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-red-600" />
          <span>Kembali</span>
        </button>

        <span className="text-[11px] font-mono font-semibold text-slate-500">
          {activeTrip.tripCode !== '-' ? activeTrip.tripCode : 'Profil Driver'}
        </span>
      </div>

      {/* Profile Card Compact */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-full overflow-hidden shrink-0 shadow-sm bg-slate-900 text-white font-bold text-sm flex items-center justify-center aspect-square">
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={displayName}
                className="w-full h-full rounded-full object-cover aspect-square block"
              />
            ) : (
              <span>{initials || 'DR'}</span>
            )}
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            {/* Baris 1: Nama Driver */}
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate leading-tight">
              {displayName}
            </h1>

            {/* Baris 2: Nopol Kendaraan & Nama Ekspedisi */}
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] sm:text-xs">
              <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] shrink-0 whitespace-nowrap leading-none">
                <Truck className="w-3 h-3 text-red-600 shrink-0" />
                <span>{activeTrip.vehiclePlate}</span>
              </span>
              <span className="text-slate-600 font-medium truncate">
                {activeTrip.expeditionName}
              </span>
            </div>

            {/* Baris 3: Email & No Telp */}
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] sm:text-xs text-slate-600">
              {googleUser?.email && (
                <>
                  <span className="text-emerald-700 font-medium truncate min-w-0">
                    {googleUser.email}
                  </span>
                  <span className="text-slate-300 shrink-0">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1 font-mono text-slate-700 shrink-0 whitespace-nowrap tabular-nums">
                <Phone className="w-3 h-3 text-blue-600 shrink-0" />
                <span>{activeTrip.driverPhone}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Driver Scoped Stats Strip Compact */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[11px] font-medium">Trip Aktif</span>
          <span className="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums mt-0.5 block leading-tight">
            {driverTrips.length} Trip
          </span>
        </div>

        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[11px] font-medium">Dealer Selesai</span>
          <span className="text-lg sm:text-xl font-extrabold text-emerald-600 tabular-nums mt-0.5 block leading-tight">
            {completedStops} / {totalStops}
          </span>
        </div>

        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[11px] font-medium">Unit Terkirim</span>
          <span className="text-lg sm:text-xl font-extrabold text-blue-600 tabular-nums mt-0.5 block leading-tight">
            {deliveredUnits} / {totalUnits}
          </span>
        </div>

        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[11px] font-medium">Gudang Aktif</span>
          <span className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums mt-0.5 block leading-tight truncate">
            {activeTrip.originDepo.name.replace('Gudang ', '')}
          </span>
          <span className="text-[10px] text-slate-500 block truncate">
            Berangkat: {activeTrip.originDepo.departureTime}
          </span>
        </div>
      </div>

      {/* Ringkasan Pengiriman Driver */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900">
            Rekap Pengiriman Driver
          </h2>
          <button
            type="button"
            onClick={onOpenSheetsSync}
            className="text-[11px] sm:text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer flex items-center gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Sinkronkan</span>
          </button>
        </div>

        {driverTrips.length === 0 ? (
          <div className="p-5 text-center space-y-2 text-xs text-slate-500">
            <p>Belum ada data pengiriman untuk driver ini.</p>
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg cursor-pointer"
            >
              Hubungkan Google Sheet
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {driverTrips.map((t) => {
              const done = t.stops.filter((s) => s.status === 'completed').length;
              return (
                <div
                  key={t.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-red-600">{t.tripCode}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-800 truncate">{t.originDepo.name}</span>
                      {t.date && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500 text-[11px]">{t.date}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 truncate">
                      {t.driverName} ({t.vehiclePlate}) · {t.stops.length} Dealer
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-slate-900">{t.actualLoad} Unit</span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                      <CheckCircle2 className="w-3 h-3" />
                      {done}/{t.stops.length}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
