import React, { useState } from 'react';
import { DeliveryTrip, DealerStop, UserRole } from '../types/logistics';
import { Search, MapPin, CheckCircle2, Clock, ArrowLeft, ExternalLink, ShieldCheck, FileSpreadsheet, Map as MapIcon } from 'lucide-react';
import { computeDurationFromDepo } from '../utils/formatDuration';

interface PublicTrackingViewProps {
  allTrips: DeliveryTrip[];
  userRole?: UserRole;
  onSelectDealer: (dealer: DealerStop) => void;
  onOpenMapForTrip?: (tripId: string) => void;
  onBack: () => void;
  onOpenSheetsSync: () => void;
}

export const PublicTrackingView: React.FC<PublicTrackingViewProps> = ({
  allTrips,
  userRole = 'public',
  onSelectDealer,
  onOpenMapForTrip,
  onBack,
  onOpenSheetsSync,
}) => {
  const allEntries: { trip: DeliveryTrip; stop: DealerStop }[] = allTrips.flatMap((t) =>
    t.stops.map((stop) => ({ trip: t, stop }))
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResult, setSearchResult] = useState<{ trip: DeliveryTrip; stop: DealerStop } | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTerm = searchTerm.trim().toLowerCase();
    if (!cleanTerm) {
      setSearchResult(null);
      setHasSearched(false);
      return;
    }
    const found = allEntries.find(
      ({ trip, stop }) =>
        stop.suratJalanNo.toLowerCase().includes(cleanTerm) ||
        stop.salesOrderNo.toLowerCase().includes(cleanTerm) ||
        stop.dealerName.toLowerCase().includes(cleanTerm) ||
        stop.dealerCode.toLowerCase().includes(cleanTerm) ||
        trip.vehiclePlate.toLowerCase().includes(cleanTerm)
    );
    setSearchResult(found || null);
    setHasSearched(true);
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-3 sm:py-5 space-y-4 overflow-x-hidden">
      <div className="text-center space-y-2">
        {userRole !== 'public' && (
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </button>
        )}
        <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Pelacakan Pengiriman Sepeda Motor
        </h1>
        <p className="text-[13px] sm:text-sm text-slate-600 max-w-lg mx-auto">
          Lacak status surat jalan (DO), unit motor, dan serah terima dealer langsung dari data Google Sheet.
        </p>
      </div>

      {/* Search Input Box */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-md">
        {allEntries.length === 0 ? (
          <div className="text-center py-4 space-y-3">
            <p className="text-[13px] text-slate-500">
              Belum ada data pengiriman yang dimuat dari Google Sheet.
            </p>
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[13px] rounded-xl cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Hubungkan & Tarik Data Google Sheet</span>
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Masukkan No. Surat Jalan, Kode/Nama Dealer, atau No. Pol..."
                  className="w-full pl-10 pr-4 py-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-xl shadow cursor-pointer transition-colors shrink-0"
              >
                Lacak Sekarang
              </button>
            </form>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs text-slate-500">
              <span>Input No. Surat Jalan. Contoh :</span>
              {allEntries.slice(0, 1).map((entry) => (
                <button
                  key={entry.stop.id}
                  type="button"
                  onClick={() => {
                    setSearchTerm(entry.stop.suratJalanNo);
                    setSearchResult(entry);
                    setHasSearched(true);
                  }}
                  className="font-mono text-blue-600 hover:underline cursor-pointer"
                >
                  {entry.stop.suratJalanNo}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Result Display — Compact 75% Scale */}
      {hasSearched && searchResult && (
        <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3.5 shadow-sm space-y-2.5 sm:space-y-3">
          {/* Header Identitas Dealer (Kiri) & Status Pengiriman (Kanan) */}
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] sm:text-[11px] font-mono font-bold text-blue-600 block truncate">
                {searchResult.stop.dealerCode} · {searchResult.stop.suratJalanNo}
              </span>
              <h2 className="text-[13px] sm:text-[15px] font-bold text-slate-900 leading-snug mt-0.5 truncate">
                {searchResult.stop.dealerName}
              </h2>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 flex items-start gap-1 leading-tight">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                <span className="line-clamp-2">{searchResult.stop.dealerAddress}</span>
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-end gap-0.5">
              {searchResult.stop.status === 'completed' ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap leading-none">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Selesai</span>
                </span>
              ) : searchResult.stop.status === 'arrived' || searchResult.stop.status === 'in_transit' ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-300 whitespace-nowrap leading-none">
                  <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                  <span>Intransit</span>
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap leading-none">
                    <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>Menunggu</span>
                  </span>
                  {searchResult.stop.eta && searchResult.stop.eta !== '-' && (
                    <span className="text-[9px] text-slate-400 font-mono whitespace-nowrap">
                      ETA {searchResult.stop.eta}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 4 Info Ringkas Compact 75% */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 min-w-0">
              <span className="text-slate-500 block text-[9.5px] sm:text-[10px] leading-tight">
                Jumlah Unit
              </span>
              <span className="text-xs sm:text-[13px] font-bold text-slate-900 tabular-nums block truncate mt-0.5">
                {searchResult.stop.qtyUnit} Unit Motor
              </span>
            </div>
            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 min-w-0">
              <span className="text-slate-500 block text-[9.5px] sm:text-[10px] leading-tight">
                Truk Pengangkut
              </span>
              <span className="text-xs sm:text-[13px] font-mono font-bold text-slate-900 block truncate mt-0.5">
                {searchResult.trip.vehiclePlate}
              </span>
            </div>
            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 min-w-0">
              <span className="text-slate-500 block text-[9.5px] sm:text-[10px] leading-tight">
                Pengemudi
              </span>
              <span className="text-xs sm:text-[13px] font-bold text-slate-900 truncate block mt-0.5">
                {searchResult.trip.driverName}
              </span>
            </div>
            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 min-w-0">
              <span className="text-slate-500 block text-[9.5px] sm:text-[10px] leading-tight">
                Waktu Tempuh
              </span>
              <span className="text-xs sm:text-[13px] font-bold text-slate-900 truncate block font-mono mt-0.5">
                {computeDurationFromDepo(
                  searchResult.trip.originDepo.departureTime,
                  searchResult.stop.actionTime,
                  searchResult.stop.travelDurationFromDepo
                )}
              </span>
            </div>
          </div>

          {searchResult.stop.units.length > 0 && (
            <div className="space-y-1">
              <h3 className="text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Daftar Unit Sepeda Motor
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {searchResult.stop.units.map((u, i) => (
                  <div
                    key={u.id}
                    className="px-2 py-1 flex items-start gap-1.5 bg-white hover:bg-slate-50"
                  >
                    <span className="font-mono text-slate-400 text-[9.5px] font-bold shrink-0 mt-0.5">
                      {i + 1}.
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {/* Baris 1: Kode motor & nama motor (tanpa label Kode :) */}
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-mono font-bold text-red-700 text-[10.5px] sm:text-[11px] shrink-0 leading-tight">
                          {u.motorCode}
                        </span>
                        <span className="font-semibold text-slate-900 text-[10.5px] sm:text-[11px] truncate leading-tight">
                          {u.description}
                        </span>
                      </div>
                      {/* Baris 2: Warna motor & No. Mesin (tanpa label Warna : dan No. Mesin :) */}
                      <div className="flex items-center justify-between gap-2 text-[9.5px] sm:text-[10px] text-slate-600 leading-tight">
                        <span className="truncate">{u.color}</span>
                        <span className="font-mono font-semibold text-slate-800 shrink-0">
                          {u.engineNumber}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {searchResult.stop.confirmation && (
            <div className="p-2.5 sm:p-3 bg-emerald-50 rounded-lg border border-emerald-200 space-y-2 text-[10.5px] sm:text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Bukti Serah Terima Digital Terverifikasi</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-0.5">
                  <p className="text-emerald-800">
                    Diterima Oleh: <strong>{searchResult.stop.confirmation.recipientName}</strong> ({searchResult.stop.confirmation.recipientRole})
                  </p>
                  <p className="text-emerald-700 text-[10px]">
                    Waktu: {searchResult.stop.confirmation.confirmedDate} pukul {searchResult.stop.confirmation.confirmedTime}
                  </p>
                  <p className="text-emerald-700 text-[10px] font-mono">
                    Lokasi GPS: {searchResult.stop.confirmation.gpsTag.latitude}, {searchResult.stop.confirmation.gpsTag.longitude}
                  </p>
                </div>
                {searchResult.stop.confirmation.photoEvidenceUrl && (
                  <div className="h-20 rounded-lg overflow-hidden border border-emerald-300">
                    <img
                      src={searchResult.stop.confirmation.photoEvidenceUrl}
                      alt="Bukti Serah Terima"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="pt-1 flex justify-end">
            {userRole === 'public' ? (
              <button
                onClick={() => onOpenMapForTrip?.(searchResult.trip.id)}
                className="w-full sm:w-auto min-h-[34px] px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-[11px] sm:text-xs rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Lihat Rute di Peta</span>
              </button>
            ) : (
              <button
                onClick={() => onSelectDealer(searchResult.stop)}
                className="w-full sm:w-auto min-h-[34px] px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] sm:text-xs rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Buka Detail Lengkap Surat Jalan</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {hasSearched && !searchResult && (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-800">Surat Jalan atau No. Pol tidak ditemukan</p>
          <p className="text-xs text-slate-500 mt-1">
            Periksa kembali nomor surat jalan, nama dealer, atau nomor polisi dari Google Sheet Anda.
          </p>
        </div>
      )}
    </div>
  );
};
