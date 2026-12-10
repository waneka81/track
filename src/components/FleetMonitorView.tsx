import React, { useState } from 'react';
import { FleetTruck, WarehouseId } from '../types/logistics';
import { WAREHOUSE_LIST } from '../data/warehouses';
import { Truck, Navigation, Search, ArrowLeft, MapPin, FileSpreadsheet } from 'lucide-react';

interface FleetMonitorViewProps {
  trucks: FleetTruck[];
  activeTripId?: string;
  onSelectTruckTrip: (truckPlate: string, tripId: string) => void;
  onBack: () => void;
  onOpenSheetsSync: () => void;
}

export const FleetMonitorView: React.FC<FleetMonitorViewProps> = ({
  trucks,
  activeTripId,
  onSelectTruckTrip,
  onBack,
  onOpenSheetsSync,
}) => {
  const [filter, setFilter] = useState<'all' | 'on_delivery' | 'delayed' | 'loading'>('all');
  const [warehouseFilter, setWarehouseFilter] = useState<'all' | WarehouseId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTrucks = trucks.filter((t) => {
    const matchesFilter = filter === 'all' || t.status === filter;
    const matchesWarehouse = warehouseFilter === 'all' || t.warehouseId === warehouseFilter;
    const matchesSearch =
      t.plateNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.driverName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.currentRoute.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.warehouseName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.areaCoverage || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesWarehouse && matchesSearch;
  });

  const totalArmada = trucks.length;
  const onRoadCount = trucks.filter((t) => t.status === 'on_delivery' || t.status === 'delayed').length;
  const completedFleetCount = trucks.filter((t) => t.completedStops === t.totalStops && t.totalStops > 0).length;
  const totalUnitsOnRoad = trucks.reduce((sum, t) => sum + t.currentLoad, 0);
  const totalStopsAll = trucks.reduce((sum, t) => sum + t.totalStops, 0);

  return (
    <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-3.5 sm:py-5 space-y-3.5 overflow-x-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-slate-900 cursor-pointer shrink-0 min-h-[36px]"
          >
            <ArrowLeft className="w-4 h-4 text-[#DC1E28]" />
            <span>Kembali</span>
          </button>
          <span className="text-slate-300 shrink-0">|</span>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
            Monitoring Armada Truk
          </h1>
        </div>
        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full shrink-0">
          Google Sheets
        </span>
      </div>

      {/* KPI Cards Strip (Single Row 4 Columns) */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
        <div className="bg-white px-2 py-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200/85 shadow-[0_1px_4px_rgba(15,23,42,0.03)] min-w-0">
          <span className="text-slate-500 block text-[11px] sm:text-xs font-semibold truncate leading-tight">
            Armada
          </span>
          <span className="text-[13px] sm:text-lg font-bold text-slate-900 tabular-nums block leading-tight mt-0.5 sm:mt-1 whitespace-nowrap truncate">
            {totalArmada} Truk
          </span>
        </div>

        <div className="bg-white px-2 py-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200/85 shadow-[0_1px_4px_rgba(15,23,42,0.03)] min-w-0">
          <span className="text-slate-500 block text-[11px] sm:text-xs font-semibold truncate leading-tight">
            Intransit
          </span>
          <span className="text-[13px] sm:text-lg font-bold text-[#B91C24] tabular-nums block leading-tight mt-0.5 sm:mt-1 whitespace-nowrap truncate">
            {onRoadCount} Truk
          </span>
        </div>

        <div className="bg-white px-2 py-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200/85 shadow-[0_1px_4px_rgba(15,23,42,0.03)] min-w-0">
          <span className="text-slate-500 block text-[11px] sm:text-xs font-semibold truncate leading-tight">
            Selesai
          </span>
          <span className="text-[13px] sm:text-lg font-bold text-emerald-700 tabular-nums block leading-tight mt-0.5 sm:mt-1 whitespace-nowrap truncate">
            {completedFleetCount} Truk
          </span>
        </div>

        <div className="bg-white px-2 py-2 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200/85 shadow-[0_1px_4px_rgba(15,23,42,0.03)] min-w-0">
          <span className="text-slate-500 block text-[11px] sm:text-xs font-semibold truncate leading-tight">
            Total<span className="hidden sm:inline"> ({totalStopsAll} Dealer)</span>
          </span>
          <span className="text-[13px] sm:text-lg font-bold text-slate-900 tabular-nums block leading-tight mt-0.5 sm:mt-1 whitespace-nowrap truncate">
            {totalUnitsOnRoad} Unit
          </span>
        </div>
      </div>

      {/* Filter Gudang */}
      <div className="grid grid-cols-3 gap-2">
        {WAREHOUSE_LIST.map((wh) => {
          const active = warehouseFilter === wh.id;
          return (
            <button
              key={wh.id}
              type="button"
              onClick={() => setWarehouseFilter(active ? 'all' : wh.id)}
              className={`text-left px-3 py-2.5 rounded-2xl border transition-all cursor-pointer min-w-0 ${
                active
                  ? 'bg-red-50 border-red-400 ring-1 ring-red-200'
                  : 'bg-white border-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="font-extrabold text-slate-900 text-xs sm:text-sm truncate">
                  {wh.name}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#DC1E28] shrink-0 hidden sm:inline">
                  {wh.code}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-[#DC1E28] shrink-0" />
                <span className="truncate">{wh.areaDescription}</span>
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white p-2.5 rounded-2xl border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[36px] px-3 py-1.5 font-bold rounded-xl cursor-pointer transition-colors shrink-0 ${
              filter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua ({trucks.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('on_delivery')}
            className={`min-h-[36px] px-3 py-1.5 font-bold rounded-xl cursor-pointer transition-colors shrink-0 ${
              filter === 'on_delivery'
                ? 'bg-[#DC1E28] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Aktif
          </button>
          <button
            type="button"
            onClick={() => setFilter('loading')}
            className={`min-h-[36px] px-3 py-1.5 font-bold rounded-xl cursor-pointer transition-colors shrink-0 ${
              filter === 'loading'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Gudang
          </button>
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari plat, driver, rute..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 bg-slate-50"
          />
        </div>
      </div>

      {/* Empty State or Fleet Trucks Grid */}
      {filteredTrucks.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-extrabold text-slate-900 text-base">
              {trucks.length === 0
                ? 'Belum Ada Armada Dimuat dari Google Sheet'
                : 'Tidak Ada Armada yang Sesuai Filter'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {trucks.length === 0
                ? 'Tarik data pengiriman dari Google Sheet untuk menampilkan armada dan progres pengantaran tiap gudang.'
                : 'Ubah kata kunci pencarian atau filter gudang untuk melihat armada lainnya.'}
            </p>
          </div>
          {trucks.length === 0 && (
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Tarik Data Google Sheet</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredTrucks.map((truck) => {
            const isCompleted = truck.totalStops > 0 && truck.completedStops === truck.totalStops;

            return (
              <div
                key={truck.id}
                className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all hover:shadow-md space-y-3"
              >
                {/* Header Armada */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shadow-xs shrink-0 ${
                        isCompleted ? 'bg-emerald-600' : 'bg-[#DC1E28]'
                      }`}
                    >
                      <Truck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-extrabold text-slate-900 text-sm sm:text-base leading-tight">
                          {truck.plateNumber}
                        </span>
                        {truck.tripCode && truck.tripCode !== '-' && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-bold leading-none">
                            {truck.tripCode}
                          </span>
                        )}
                        {activeTripId === truck.id && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-bold leading-none">
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 font-medium truncate mt-0.5">
                        {truck.driverName} ·{' '}
                        <span className="text-slate-500">{truck.expedition}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold leading-none ${
                        isCompleted
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {isCompleted ? 'Selesai' : 'Intransit'}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      {truck.lastUpdated}
                    </span>
                  </div>
                </div>

                {/* Rute & Gudang Info */}
                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-800 flex items-center gap-1.5 min-w-0 truncate">
                      <Navigation className="w-3.5 h-3.5 text-[#DC1E28] shrink-0" />
                      <span className="truncate">{truck.currentRoute}</span>
                    </p>
                    {truck.warehouseName && (
                      <span className="text-xs font-bold text-[#DC1E28] bg-red-50 px-2 py-0.5 rounded-lg shrink-0 whitespace-nowrap">
                        {truck.warehouseName}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="bg-slate-50 px-3 py-2 rounded-xl flex items-center justify-between gap-1">
                      <span className="text-slate-500 text-xs font-medium">Muatan</span>
                      <span className="font-mono font-extrabold text-slate-900 text-xs sm:text-sm tabular-nums">
                        {truck.currentLoad} Unit
                      </span>
                    </div>

                    <div className="bg-slate-50 px-3 py-2 rounded-xl flex items-center justify-between gap-1">
                      <span className="text-slate-500 text-xs font-medium">Progres</span>
                      <span className="font-mono font-extrabold text-emerald-700 text-xs sm:text-sm tabular-nums">
                        {truck.completedStops}/{truck.totalStops} Selesai
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  onClick={() => onSelectTruckTrip(truck.plateNumber, truck.id)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Buka Rute Truk</span>
                  <Navigation className="w-3.5 h-3.5 text-red-400" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
