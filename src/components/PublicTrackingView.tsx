import React, { useState } from 'react';
import { DeliveryTrip, DealerStop, UserRole } from '../types/logistics';
import { Search, MapPin, CheckCircle2, Clock, ArrowLeft, ExternalLink, ShieldCheck, FileSpreadsheet, Map as MapIcon } from 'lucide-react';
import { computeDurationFromDepo, formatDateDDMMMYY } from '../utils/formatDuration';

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
    <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 overflow-x-hidden">
      <div className="text-center space-y-2">
        {userRole !== 'public' && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900 cursor-pointer mb-1"
          >
            <ArrowLeft className="w-4 h-4 text-[#DC1E28]" />
            <span>Kembali ke Beranda</span>
          </button>
        )}
        <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
          Pelacakan Pengiriman Sepeda Motor
        </h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Lacak status surat jalan, unit motor, dan serah terima dealer langsung dari data Google Sheet.
        </p>
      </div>

      {/* Search Input Box */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-100 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        {allEntries.length === 0 ? (
          <div className="text-center py-5 space-y-3">
            <p className="text-sm text-slate-500">
              Belum ada data pengiriman yang dimuat dari Google Sheet.
            </p>
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Hubungkan &amp; Tarik Data Google Sheet</span>
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="No. Surat Jalan, Dealer, atau Nopol"
                  aria-label="Cari Nomor Surat Jalan, Kode/Nama Dealer, atau Nomor Polisi"
                  className="w-full pl-9 pr-3 py-3 text-[13px] sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#DC1E28] bg-slate-50 font-mono text-slate-900 placeholder:font-sans placeholder:text-xs sm:placeholder:text-sm placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="min-h-[46px] px-6 py-3 bg-[#DC1E28] hover:bg-[#B81620] text-white font-bold text-sm rounded-xl shadow-xs cursor-pointer transition-colors shrink-0"
              >
                Lacak Sekarang
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Contoh No. Surat Jalan:</span>
              {allEntries.slice(0, 1).map((entry) => (
                <button
                  key={entry.stop.id}
                  type="button"
                  onClick={() => {
                    setSearchTerm(entry.stop.suratJalanNo);
                    setSearchResult(entry);
                    setHasSearched(true);
                  }}
                  className="font-mono font-bold text-[#DC1E28] hover:underline cursor-pointer"
                >
                  {entry.stop.suratJalanNo}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Result Display */}
      {hasSearched && searchResult && (
        <div className="bg-white rounded-3xl border border-slate-100 p-4 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] space-y-3.5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="min-w-0 flex-1">
              <span className="text-xs font-mono font-extrabold text-[#DC1E28] block truncate">
                {searchResult.stop.dealerCode} · {searchResult.stop.suratJalanNo}
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug mt-0.5 truncate">
                {searchResult.stop.dealerName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 flex items-start gap-1.5 leading-snug">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span className="line-clamp-2">{searchResult.stop.dealerAddress}</span>
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-end gap-1">
              {searchResult.stop.status === 'completed' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Selesai</span>
                </span>
              ) : searchResult.stop.status === 'arrived' || searchResult.stop.status === 'in_transit' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Intransit</span>
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Waiting</span>
                  </span>
                  {searchResult.stop.eta && searchResult.stop.eta !== '-' && (
                    <span className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
                      ETA {searchResult.stop.eta}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-50 p-3 rounded-2xl min-w-0">
              <span className="text-slate-500 block text-xs leading-tight font-medium">
                Jumlah Unit
              </span>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums block truncate mt-1">
                {searchResult.stop.qtyUnit} Unit Motor
              </span>
            </div>
            <div className="bg-slate-50 p-3 rounded-2xl min-w-0">
              <span className="text-slate-500 block text-xs leading-tight font-medium">
                Truk Pengangkut
              </span>
              <span className="text-sm font-mono font-extrabold text-slate-900 block truncate mt-1">
                {searchResult.trip.vehiclePlate}
              </span>
            </div>
            <div className="bg-slate-50 p-3 rounded-2xl min-w-0">
              <span className="text-slate-500 block text-xs leading-tight font-medium">
                Pengemudi
              </span>
              <span className="text-sm font-extrabold text-slate-900 truncate block mt-1">
                {searchResult.trip.driverName}
              </span>
            </div>
            <div className="bg-slate-50 p-3 rounded-2xl min-w-0">
              <span className="text-slate-500 block text-xs leading-tight font-medium">
                Waktu Tempuh
              </span>
              <span className="text-sm font-extrabold text-slate-900 truncate block font-mono tabular-nums mt-1">
                {computeDurationFromDepo(
                  searchResult.trip.originDepo.departureTime,
                  searchResult.stop.actionTime,
                  searchResult.stop.travelDurationFromDepo
                )}
              </span>
            </div>
          </div>

          {searchResult.stop.units.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold text-slate-700">
                Daftar Unit Sepeda Motor
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                {searchResult.stop.units.map((u, i) => (
                  <div
                    key={u.id}
                    className="px-3.5 py-2.5 flex items-start gap-2.5 bg-white"
                  >
                    <span className="font-mono text-slate-400 text-xs font-bold shrink-0 mt-0.5">
                      {i + 1}.
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-bold text-[#DC1E28] text-xs sm:text-sm shrink-0">
                          {u.motorCode}
                        </span>
                        <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                          {u.description}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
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
            <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200/70 space-y-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 font-extrabold text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Bukti Serah Terima Digital Terverifikasi</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 text-xs">
                  <p className="text-emerald-900">
                    Diterima Oleh: <strong>{searchResult.stop.confirmation.recipientName}</strong> ({searchResult.stop.confirmation.recipientRole})
                  </p>
                  <p className="text-emerald-800">
                    Waktu:{' '}
                    {formatDateDDMMMYY(
                      searchResult.stop.confirmation.confirmedIsoDate ||
                        searchResult.stop.confirmation.confirmedDate
                    )}{' '}
                    pukul {searchResult.stop.confirmation.confirmedTime}
                  </p>
                  <p className="text-emerald-800 font-mono">
                    Lokasi GPS: {searchResult.stop.confirmation.gpsTag.latitude}, {searchResult.stop.confirmation.gpsTag.longitude}
                  </p>
                </div>
                {searchResult.stop.confirmation.photoEvidenceUrl && (
                  <div className="h-24 rounded-xl overflow-hidden border border-emerald-200">
                    <img
                      src={searchResult.stop.confirmation.photoEvidenceUrl}
                      alt="Bukti Serah Terima"
                      referrerPolicy="no-referrer"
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
                type="button"
                onClick={() => onOpenMapForTrip?.(searchResult.trip.id)}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#DC1E28] hover:bg-[#B81620] text-white font-bold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <MapIcon className="w-4 h-4" />
                <span>Lihat Rute di Peta</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectDealer(searchResult.stop)}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Buka Detail Lengkap Surat Jalan</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {hasSearched && !searchResult && (
        <div className="p-8 text-center bg-white rounded-3xl border border-slate-100 shadow-xs">
          <p className="text-base font-extrabold text-slate-800">Surat Jalan atau No. Pol tidak ditemukan</p>
          <p className="text-sm text-slate-500 mt-1">
            Periksa kembali nomor surat jalan, nama dealer, atau nomor polisi dari Google Sheet Anda.
          </p>
        </div>
      )}
    </div>
  );
};
