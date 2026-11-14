import React, { useState } from 'react';
import { FleetTruck } from '../types/logistics';
import { Truck, Navigation, Gauge, Clock, ShieldAlert, CheckCircle, Boxes, Search, Activity, ArrowLeft } from 'lucide-react';

interface FleetMonitorViewProps {
  trucks: FleetTruck[];
  onSelectTruckTrip: (truckPlate: string) => void;
  onBack: () => void;
}

export const FleetMonitorView: React.FC<FleetMonitorViewProps> = ({
  trucks,
  onSelectTruckTrip,
  onBack,
}) => {
  const [filter, setFilter] = useState<'all' | 'on_delivery' | 'delayed' | 'loading'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTrucks = trucks.filter((t) => {
    const matchesFilter = filter === 'all' || t.status === filter;
    const matchesSearch =
      t.plateNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.driverName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.currentRoute.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const totalArmada = trucks.length;
  const onRoadCount = trucks.filter((t) => t.status === 'on_delivery' || t.status === 'delayed').length;
  const delayedCount = trucks.filter((t) => t.status === 'delayed').length;
  const totalUnitsOnRoad = trucks.reduce((sum, t) => sum + t.currentLoad, 0);

  return (
    <div className="max-w-6xl mx-auto px-2 py-3 sm:px-4 sm:py-6 space-y-3 sm:space-y-5 overflow-x-hidden">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-red-600" />
            <span>Kembali</span>
          </button>
          <h1 className="text-sm sm:text-lg md:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-1.5 flex-wrap">
            <span>Monitoring Armada Truk Real-Time</span>
            <span className="text-[10px] sm:text-xs font-mono font-bold bg-red-100 text-red-700 px-1.5 py-0.2 rounded-full">
              LIVE GPS
            </span>
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
            Pantau posisi GPS, muatan, kecepatan, dan status pengantaran unit motor.
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-500">
            Pembaruan GPS: Tiap 15 detik
          </span>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 text-xs">
        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Armada Aktif</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5 block">
            {totalArmada} Truk
          </span>
          <span className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 block">Kapasitas 28 unit</span>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Sedang Jalan</span>
          <span className="text-xl sm:text-2xl font-extrabold text-red-600 tabular-nums mt-0.5 block">
            {onRoadCount} Truk
          </span>
          <span className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-0.5 block truncate">
            Jabodetabek & Jabar
          </span>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Hambatan Rute</span>
          <span className="text-xl sm:text-2xl font-extrabold text-amber-600 tabular-nums mt-0.5 block">
            {delayedCount} Armada
          </span>
          <span className="text-[10px] sm:text-[11px] text-amber-700 font-medium mt-0.5 block truncate">
            Macet tol / cuaca
          </span>
        </div>

        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium">Unit Bergerak</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5 block">
            {totalUnitsOnRoad} Unit
          </span>
          <span className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 block truncate">Ke 12 Dealer</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-white p-2 sm:p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 text-[11px] sm:text-xs">
          <button
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 font-semibold rounded-lg cursor-pointer transition-colors shrink-0 ${
              filter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua ({trucks.length})
          </button>
          <button
            onClick={() => setFilter('on_delivery')}
            className={`px-2.5 py-1 font-semibold rounded-lg cursor-pointer transition-colors shrink-0 ${
              filter === 'on_delivery'
                ? 'bg-red-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Aktif
          </button>
          <button
            onClick={() => setFilter('delayed')}
            className={`px-2.5 py-1 font-semibold rounded-lg cursor-pointer transition-colors shrink-0 ${
              filter === 'delayed'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Keterlambatan
          </button>
          <button
            onClick={() => setFilter('loading')}
            className={`px-2.5 py-1 font-semibold rounded-lg cursor-pointer transition-colors shrink-0 ${
              filter === 'loading'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Gudang
          </button>
        </div>

        <div className="relative w-full sm:w-60 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari plat, driver, rute..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-slate-50"
          />
        </div>
      </div>

      {/* Fleet Trucks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {filteredTrucks.map((truck) => {
          const isDelayed = truck.status === 'delayed';
          const isCurrentActiveTrip = truck.plateNumber === 'B 9428 UXT';

          return (
            <div
              key={truck.id}
              className={`bg-white rounded-xl border p-3 sm:p-4 shadow-sm transition-all hover:shadow-md ${
                isDelayed ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isCurrentActiveTrip ? (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden shrink-0 bg-slate-100 shadow-xs flex items-center justify-center aspect-square">
                      <img
                        src="/src/assets/images/driver_agus_santoso_1792571294637.jpg"
                        alt={truck.driverName}
                        className="w-full h-full rounded-full object-cover aspect-square block"
                      />
                    </div>
                  ) : (
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center font-bold text-white shadow-sm shrink-0 ${
                        isDelayed
                          ? 'bg-amber-600'
                          : truck.status === 'loading'
                          ? 'bg-slate-700'
                          : 'bg-red-600'
                      }`}
                    >
                      <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-extrabold text-slate-900 text-sm sm:text-base">
                        {truck.plateNumber}
                      </span>
                      {isCurrentActiveTrip && (
                        <span className="text-[9px] font-bold text-red-700 bg-red-100 px-1.5 py-0.2 rounded">
                          Trip Ini
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-600 font-medium truncate">
                      {truck.driverName} · <span className="text-slate-400 font-normal">{truck.driverPhone}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold ${
                      truck.status === 'on_delivery'
                        ? 'bg-blue-100 text-blue-800'
                        : isDelayed
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {truck.status === 'on_delivery'
                      ? 'Intransit'
                      : isDelayed
                      ? 'Ada Hambatan'
                      : 'Gudang'}
                  </span>
                  <span className="text-[9px] sm:text-[10px] text-slate-400 block mt-0.5">
                    {truck.lastUpdated}
                  </span>
                </div>
              </div>

              {/* Rute Info */}
              <div className="py-2.5 space-y-1.5 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] block">Rute Pengiriman</span>
                  <p className="font-semibold text-slate-800 flex items-center gap-1 mt-0.5 text-xs truncate">
                    <Navigation className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span className="truncate">{truck.currentRoute}</span>
                  </p>
                </div>

                {/* Telemetry Row */}
                <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-slate-100 text-[10px] sm:text-[11px]">
                  <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
                    <span className="text-slate-500 block text-[9px] sm:text-[10px]">Speed GPS</span>
                    <span className="font-mono font-bold text-slate-900 text-[11px] sm:text-xs">
                      {truck.currentSpeedKmH} km/h
                    </span>
                  </div>

                  <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
                    <span className="text-slate-500 block text-[9px] sm:text-[10px]">Muatan</span>
                    <span className="font-mono font-bold text-slate-900 text-[11px] sm:text-xs">
                      {truck.currentLoad}/{truck.capacity}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
                    <span className="text-slate-500 block text-[9px] sm:text-[10px]">Progres</span>
                    <span className="font-mono font-bold text-emerald-700 text-[11px] sm:text-xs">
                      {truck.completedStops}/{truck.totalStops} Selesai
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500 pt-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>ETA: <strong>{truck.etaNextStop}</strong></span>
                  </span>
                  <span className="text-slate-400 font-mono text-[10px] truncate max-w-[120px]">
                    {truck.expedition}
                  </span>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end">
                <button
                  onClick={() => onSelectTruckTrip(truck.plateNumber)}
                  className="w-full sm:w-auto px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>Buka Tracking Truk</span>
                  <Navigation className="w-3 h-3 text-red-400" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
