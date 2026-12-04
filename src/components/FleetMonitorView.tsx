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
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-2 sm:py-3 space-y-2.5 overflow-x-hidden">
      {/* Top Bar Compact */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs sm:text-[13px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-red-600" />
            <span>Kembali</span>
          </button>
          <span className="text-slate-300 shrink-0">|</span>
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate">
            Monitoring Armada Truk
          </h1>
        </div>
        <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded shrink-0">
          GOOGLE SHEETS
        </span>
      </div>

      {/* KPI Cards Strip Compact */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium truncate">Armada</span>
          <span className="text-sm sm:text-lg font-extrabold text-slate-900 tabular-nums block leading-tight mt-0.5">
            {totalArmada} Truk
          </span>
        </div>

        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium truncate">Jalan</span>
          <span className="text-sm sm:text-lg font-extrabold text-red-600 tabular-nums block leading-tight mt-0.5">
            {onRoadCount} Truk
          </span>
        </div>

        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium truncate">Selesai</span>
          <span className="text-sm sm:text-lg font-extrabold text-emerald-600 tabular-nums block leading-tight mt-0.5">
            {completedFleetCount} Truk
          </span>
        </div>

        <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 block text-[10px] sm:text-xs font-medium truncate">
            Total ({totalStopsAll} DLR)
          </span>
          <span className="text-sm sm:text-lg font-extrabold text-slate-900 tabular-nums block leading-tight mt-0.5">
            {totalUnitsOnRoad} Unit
          </span>
        </div>
      </div>

      {/* Filter Gudang Compact */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {WAREHOUSE_LIST.map((wh) => {
          const active = warehouseFilter === wh.id;
          return (
            <button
              key={wh.id}
              type="button"
              onClick={() => setWarehouseFilter(active ? 'all' : wh.id)}
              className={`text-left px-2.5 py-1.5 sm:p-2.5 rounded-xl border transition-all cursor-pointer min-w-0 ${
                active
                  ? 'bg-red-50 border-red-400 ring-1 ring-red-200'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="font-bold text-slate-900 text-[11px] sm:text-xs truncate">
                  {wh.name}
                </span>
                <span className="font-mono text-[10px] font-bold text-red-600 shrink-0 hidden sm:inline">
                  {wh.code}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                <span className="truncate">{wh.areaDescription}</span>
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar Compact */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-white p-2 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[11px] sm:text-xs">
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

        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari plat, driver, rute..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-slate-50"
          />
        </div>
      </div>

      {/* Empty State or Fleet Trucks Grid Compact */}
      {filteredTrucks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2.5">
          <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 text-sm">
              {trucks.length === 0
                ? 'Belum Ada Armada Dimuat dari Google Sheet'
                : 'Tidak Ada Armada yang Sesuai Filter'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {trucks.length === 0
                ? 'Tarik data pengiriman dari Google Sheet untuk menampilkan armada dan progres pengantaran tiap gudang.'
                : 'Ubah kata kunci pencarian atau filter gudang untuk melihat armada lainnya.'}
            </p>
          </div>
          {trucks.length === 0 && (
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Tarik Data Google Sheet</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {filteredTrucks.map((truck) => {
            const isCompleted = truck.totalStops > 0 && truck.completedStops === truck.totalStops;

            return (
              <div
                key={truck.id}
                className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3 shadow-xs transition-all hover:shadow-sm space-y-2"
              >
                {/* Header Armada */}
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white shadow-xs shrink-0 ${
                        isCompleted ? 'bg-emerald-600' : 'bg-red-600'
                      }`}
                    >
                      <Truck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-extrabold text-slate-900 text-sm leading-tight">
                          {truck.plateNumber}
                        </span>
                        {activeTripId === truck.id && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold leading-none">
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 font-medium truncate">
                        {truck.driverName} ·{' '}
                        <span className="text-slate-400 font-normal">{truck.expedition}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-bold leading-none ${
                        isCompleted
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {isCompleted ? 'Selesai' : 'Intransit'}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      {truck.lastUpdated}
                    </span>
                  </div>
                </div>

                {/* Rute & Gudang Info Compact */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-800 flex items-center gap-1 min-w-0 truncate">
                      <Navigation className="w-3 h-3 text-red-600 shrink-0" />
                      <span className="truncate">{truck.currentRoute}</span>
                    </p>
                    {truck.warehouseName && (
                      <span className="text-[10px] font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded border border-red-200 shrink-0 whitespace-nowrap">
                        {truck.warehouseName}
                      </span>
                    )}
                  </div>

                  {/* Muatan & Progres Compact (Tanpa keterangan nama dealer di bawahnya) */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100">
                    <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 flex items-center justify-between gap-1">
                      <span className="text-slate-500 text-[11px]">Muatan</span>
                      <span className="font-mono font-bold text-slate-900 text-xs tabular-nums">
                        {truck.currentLoad} Unit
                      </span>
                    </div>

                    <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 flex items-center justify-between gap-1">
                      <span className="text-slate-500 text-[11px]">Progres</span>
                      <span className="font-mono font-bold text-emerald-700 text-xs tabular-nums">
                        {truck.completedStops}/{truck.totalStops} Selesai
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button Compact */}
                <button
                  onClick={() => onSelectTruckTrip(truck.plateNumber, truck.id)}
                  className="w-full min-h-[34px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>Buka Rute Truk</span>
                  <Navigation className="w-3 h-3 text-red-400" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
