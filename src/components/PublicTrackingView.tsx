import React, { useState } from 'react';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import { Search, PackageCheck, Truck, MapPin, CheckCircle2, Clock, Calendar, ArrowLeft, ExternalLink, ShieldCheck } from 'lucide-react';
import { formatDurationHHMM, computeDurationFromDepo } from '../utils/formatDuration';

interface PublicTrackingViewProps {
  trip: DeliveryTrip;
  onSelectDealer: (dealer: DealerStop) => void;
  onBack: () => void;
}

export const PublicTrackingView: React.FC<PublicTrackingViewProps> = ({
  trip,
  onSelectDealer,
  onBack,
}) => {
  const [searchTerm, setSearchTerm] = useState('SJ/MTX/2026/10/0842');
  const [searchResult, setSearchResult] = useState<DealerStop | null>(trip.stops[0]);
  const [hasSearched, setHasSearched] = useState(true);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTerm = searchTerm.trim().toLowerCase();
    const found = trip.stops.find(
      (s) =>
        s.suratJalanNo.toLowerCase().includes(cleanTerm) ||
        s.salesOrderNo.toLowerCase().includes(cleanTerm) ||
        s.dealerName.toLowerCase().includes(cleanTerm) ||
        s.dealerCode.toLowerCase().includes(cleanTerm) ||
        trip.vehiclePlate.toLowerCase().includes(cleanTerm)
    );
    setSearchResult(found || null);
    setHasSearched(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Top Header */}
      <div className="text-center space-y-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Beranda</span>
        </button>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Pelacakan Pengiriman Sepeda Motor Publik
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto">
          Cek status serah terima unit motor, surat jalan (DO), estimasi kedatangan truk, dan bukti serah terima dealer.
        </p>
      </div>

      {/* Search Input Box */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-md">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Masukkan No. Surat Jalan (DO) atau Nama Dealer..."
              className="w-full pl-10 pr-4 py-3 text-xs sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow cursor-pointer transition-colors shrink-0"
          >
            Lacak Sekarang
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span>Contoh cepat:</span>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('SJ/MTX/2026/10/0842');
              setSearchResult(trip.stops[0]);
            }}
            className="font-mono text-blue-600 hover:underline cursor-pointer"
          >
            SJ/MTX/2026/10/0842 (Bekasi)
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('SJ/MTX/2026/10/0843');
              setSearchResult(trip.stops[1]);
            }}
            className="font-mono text-blue-600 hover:underline cursor-pointer"
          >
            SJ/MTX/2026/10/0843 (Cikarang)
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('SJ/MTX/2026/10/0844');
              setSearchResult(trip.stops[2]);
            }}
            className="font-mono text-blue-600 hover:underline cursor-pointer"
          >
            SJ/MTX/2026/10/0844 (Karawang)
          </button>
        </div>
      </div>

      {/* Result Display */}
      {hasSearched && searchResult && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          {/* Header of Search Result */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <span className="text-xs font-mono font-bold text-blue-600">
                {searchResult.dealerCode} · {searchResult.suratJalanNo}
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                {searchResult.dealerName}
              </h2>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{searchResult.dealerAddress}</span>
              </p>
            </div>

            <div>
              {searchResult.status === 'completed' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Selesai
                </span>
              ) : searchResult.status === 'arrived' || searchResult.status === 'in_transit' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
                  <Clock className="w-4 h-4 text-blue-600" />
                  Intransit
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  <Clock className="w-4 h-4 text-slate-500" />
                  Menunggu (ETA {searchResult.eta})
                </span>
              )}
            </div>
          </div>

          {/* Key Facts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">Jumlah Unit</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">
                {searchResult.qtyUnit} Unit Motor
              </span>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">Truk Pengangkut</span>
              <span className="text-base font-mono font-bold text-slate-900">
                {trip.vehiclePlate}
              </span>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">Pengemudi</span>
              <span className="text-base font-bold text-slate-900 truncate block">
                {trip.driverName}
              </span>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">Waktu Tempuh</span>
              <span className="text-base font-bold text-slate-900 truncate block font-mono">
                {computeDurationFromDepo(trip.originDepo.departureTime, searchResult.actionTime, searchResult.travelDurationFromDepo)}
              </span>
            </div>
          </div>

          {/* Unit List Preview */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Daftar Unit Sepeda Motor Pada Surat Jalan Ini
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden text-xs">
              {searchResult.units.map((u, i) => (
                <div key={u.id} className="p-3 flex items-center justify-between bg-white hover:bg-slate-50">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400 text-[11px] w-5">{i + 1}.</span>
                    <div>
                      <p className="font-bold text-slate-900">{u.description}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        Kode: {u.motorCode} · Warna: {u.color}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px]">
                    <span className="text-slate-500 block">No. Mesin:</span>
                    <strong className="text-slate-800">{u.engineNumber}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Handover Evidence if available */}
          {searchResult.confirmation && (
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Bukti Serah Terima Digital Terverifikasi</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-emerald-800">
                    Diterima Oleh: <strong>{searchResult.confirmation.recipientName}</strong> ({searchResult.confirmation.recipientRole})
                  </p>
                  <p className="text-emerald-700 text-[11px] mt-1">
                    Waktu: {searchResult.confirmation.confirmedDate} pukul {searchResult.confirmation.confirmedTime}
                  </p>
                  <p className="text-emerald-700 text-[11px] mt-1 font-mono">
                    Lokasi GPS: {searchResult.confirmation.gpsTag.latitude}, {searchResult.confirmation.gpsTag.longitude}
                  </p>
                </div>
                <div className="h-28 rounded-lg overflow-hidden border border-emerald-300">
                  <img
                    src={searchResult.confirmation.photoEvidenceUrl}
                    alt="Bukti Serah Terima"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => onSelectDealer(searchResult)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>Buka Detail Lengkap Surat Jalan</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {hasSearched && !searchResult && (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-800">Surat Jalan atau No. Pol tidak ditemukan</p>
          <p className="text-xs text-slate-500 mt-1">Pastikan format nomor surat jalan benar, contoh: SJ/MTX/2026/10/0842</p>
        </div>
      )}
    </div>
  );
};
