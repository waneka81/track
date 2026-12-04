import React, { useState, useEffect, useCallback } from 'react';
import { DeliveryTrip, GeotagInfo } from '../types/logistics';
import {
  X,
  Truck,
  User,
  Building2,
  FileText,
  Clock,
  MapPin,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Camera,
  Upload,
} from 'lucide-react';
import { playNotificationChime } from '../utils/audio';
import { compressImageFile } from '../utils/image';

interface WarehouseCheckoutModalProps {
  isOpen: boolean;
  trip: DeliveryTrip;
  isSheetConnected: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirmCheckout: (
    departureDate: string,
    departureTime: string,
    location: GeotagInfo,
    photoEvidenceUrl: string
  ) => Promise<void> | void;
}

function formatWibTime(date: Date, includeSeconds = false): string {
  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  if (!includeSeconds) {
    return `${hh}:${mm} WIB`;
  }
  const ss = date.getSeconds().toString().padStart(2, '0');
  return `${hh}:${mm}:${ss} WIB`;
}

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIndoDate(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export const WarehouseCheckoutModal: React.FC<WarehouseCheckoutModalProps> = ({
  isOpen,
  trip,
  isSheetConnected,
  isSubmitting = false,
  onClose,
  onConfirmCheckout,
}) => {
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationSource, setLocationSource] = useState<'gps' | 'fallback' | 'pending'>('pending');
  const [locationNote, setLocationNote] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>(trip.originDepo.checkoutPhotoUrl || '');
  const [actualLocation, setActualLocation] = useState<GeotagInfo>(() => ({
    latitude: trip.originDepo.checkoutLocation?.latitude ?? trip.originDepo.coordinates[0],
    longitude: trip.originDepo.checkoutLocation?.longitude ?? trip.originDepo.coordinates[1],
    accuracyMeters: trip.originDepo.checkoutLocation?.accuracyMeters ?? 0,
    addressName:
      trip.originDepo.checkoutLocation?.addressName || trip.originDepo.address || trip.originDepo.name,
    capturedAt: trip.originDepo.checkoutLocation?.capturedAt || '-',
  }));

  const isAlreadyDeparted = trip.originDepo.status === 'departed';

  const detectCurrentLocation = useCallback(() => {
    setIsDetectingLocation(true);
    setLocationNote('');

    const fallbackToWarehouse = (noteMsg: string) => {
      const capturedTime = formatWibTime(new Date(), true);
      setActualLocation({
        latitude: trip.originDepo.coordinates[0],
        longitude: trip.originDepo.coordinates[1],
        accuracyMeters: 15,
        addressName: `${trip.originDepo.name} — ${trip.originDepo.address}`,
        capturedAt: capturedTime,
      });
      setLocationSource('fallback');
      setLocationNote(noteMsg);
      setIsDetectingLocation(false);
    };

    if (!('geolocation' in navigator)) {
      fallbackToWarehouse('Browser tidak mendukung GPS; memakai koordinat gudang.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy || 10);
        const capturedTime = formatWibTime(new Date(), true);

        let resolvedAddress = `Koordinat Aktual (${lat}, ${lng})`;
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 3500);
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
            { signal: controller.signal }
          );
          window.clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            if (data?.display_name) {
              resolvedAddress = data.display_name;
            }
          }
        } catch {
          resolvedAddress = `${trip.originDepo.name} (${lat}, ${lng})`;
        }

        setActualLocation({
          latitude: lat,
          longitude: lng,
          accuracyMeters: acc,
          addressName: resolvedAddress,
          capturedAt: capturedTime,
        });
        setLocationSource('gps');
        setLocationNote('');
        setIsDetectingLocation(false);
      },
      () => {
        fallbackToWarehouse(
          'Izin GPS tidak aktif di browser; memakai lokasi koordinat gudang asal.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, [trip.originDepo.address, trip.originDepo.coordinates, trip.originDepo.name]);

  useEffect(() => {
    if (!isOpen) return;
    setPhotoUrl(trip.originDepo.checkoutPhotoUrl || '');
    if (isAlreadyDeparted && trip.originDepo.checkoutLocation) {
      setActualLocation(trip.originDepo.checkoutLocation);
      setLocationSource('gps');
      setLocationNote('');
      setIsDetectingLocation(false);
    } else {
      detectCurrentLocation();
    }
  }, [
    isOpen,
    isAlreadyDeparted,
    trip.originDepo.checkoutLocation,
    trip.originDepo.checkoutPhotoUrl,
    detectCurrentLocation,
  ]);

  if (!isOpen) return null;

  const suratJalanList = Array.from(
    new Set(
      trip.stops
        .map((s) => s.suratJalanNo?.trim())
        .filter((sj): sj is string => !!sj && sj !== '-')
    )
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
      playNotificationChime('info');
    } catch {
      // ignore read failure
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirm = async () => {
    const confirmNow = new Date();
    const finalDate = formatIsoDate(confirmNow);
    const finalTime = formatWibTime(confirmNow, false);
    const finalLocation: GeotagInfo = {
      ...actualLocation,
      capturedAt: `${formatIndoDate(confirmNow)}, ${formatWibTime(confirmNow, true)}`,
    };
    playNotificationChime('success');
    await onConfirmCheckout(finalDate, finalTime, finalLocation, photoUrl);
  };

  const hasSavedDeparture = isAlreadyDeparted && trip.originDepo.departureTime !== '-';
  const departureDisplayText = hasSavedDeparture
    ? `${trip.originDepo.departureDate ? `${trip.originDepo.departureDate} · ` : ''}${trip.originDepo.departureTime}`
    : '-';

  return (
    <div
      className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header Compact */}
        <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2
              id="checkout-modal-title"
              className="text-sm sm:text-base font-bold tracking-tight truncate"
            >
              Check Out Keberangkatan Gudang
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300 truncate">
              {trip.originDepo.code} · {trip.originDepo.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-w-[36px] min-h-[36px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Tutup jendela check out"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Compact */}
        <div className="p-3 sm:p-4 space-y-2.5 overflow-y-auto flex-1">
          {/* Rincian Driver, Armada & Surat Jalan Compact */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200/80 text-xs">
            <div className="px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium flex items-center gap-1.5 shrink-0 text-[11px]">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Nama Driver
              </span>
              <span className="font-bold text-slate-900 text-right truncate">
                {trip.driverName}
              </span>
            </div>

            <div className="px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium flex items-center gap-1.5 shrink-0 text-[11px]">
                <Truck className="w-3.5 h-3.5 text-slate-400" />
                Nopol
              </span>
              <span className="font-mono font-bold text-slate-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded text-[11px]">
                {trip.vehiclePlate}
              </span>
            </div>

            <div className="px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium flex items-center gap-1.5 shrink-0 text-[11px]">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                Ekspedisi
              </span>
              <span className="font-semibold text-slate-900 text-right truncate text-[11px] sm:text-xs">
                {trip.expeditionName}
              </span>
            </div>

            <div className="px-3 py-1.5 flex items-start justify-between gap-2">
              <span className="text-slate-500 font-medium flex items-center gap-1.5 shrink-0 pt-0.5 text-[11px]">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                No. Surat Jalan
              </span>
              <div className="text-right font-mono font-bold text-slate-900 text-[11px] space-y-0.5">
                {suratJalanList.length > 0 ? (
                  suratJalanList.map((sj) => (
                    <div key={sj} className="leading-tight">
                      {sj}
                    </div>
                  ))
                ) : (
                  <span>-</span>
                )}
              </div>
            </div>

            {/* Tgl & Waktu Berangkat: Wajib 1 baris, terisi setelah konfirmasi check out */}
            <div className="px-3 py-1.5 flex items-center justify-between gap-2 whitespace-nowrap">
              <span className="text-slate-500 font-medium flex items-center gap-1 shrink-0 text-[11px]">
                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                <span>Tgl &amp; Waktu Berangkat</span>
              </span>
              <span
                className={`font-mono font-bold tabular-nums text-[11px] text-right truncate ${
                  hasSavedDeparture ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {departureDisplayText}
              </span>
            </div>
          </div>

          {/* Evidence Check Out (1 Baris: Foto Kiri, Geotag GPS Kanan) */}
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-red-600" />
                <span>Evidence Check Out</span>
              </h3>
              <button
                type="button"
                onClick={detectCurrentLocation}
                disabled={isDetectingLocation || isSubmitting}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isDetectingLocation ? 'animate-spin' : ''}`}
                />
                <span>{isDetectingLocation ? 'Deteksi...' : 'Perbarui GPS'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 items-stretch">
              {/* Kiri: Foto Check Out */}
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-900 min-h-[104px] flex items-center justify-center">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Bukti Foto Check Out"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover absolute inset-0"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 text-[10px] p-2 text-center">
                    <Camera className="w-5 h-5 mb-1 text-slate-500" />
                    <span>Belum ada foto</span>
                  </div>
                )}

                {photoUrl && !isSubmitting && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    aria-label="Hapus foto check out"
                    className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}

                <label className="absolute bottom-1.5 right-1.5 px-2 py-1 bg-white/95 hover:bg-white text-slate-900 rounded text-[10px] font-semibold shadow cursor-pointer transition-colors flex items-center gap-1">
                  <Upload className="w-3 h-3 text-red-600" />
                  <span>{photoUrl ? 'Ganti' : 'Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    disabled={isSubmitting}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Kanan: Geotag Lokasi */}
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex flex-col justify-between gap-1 text-[11px] min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-slate-700 flex items-center gap-1 text-[11px] truncate">
                    <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                    <span>Geotag GPS</span>
                  </span>
                </div>

                <div className="space-y-0.5 min-w-0">
                  {isDetectingLocation ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                      GPS...
                    </span>
                  ) : (
                    <>
                      <span className="font-mono font-bold text-slate-800 text-[10px] tabular-nums block truncate">
                        {actualLocation.latitude}, {actualLocation.longitude}
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 text-[10px] block truncate">
                        {locationSource === 'gps'
                          ? `Akurasi ±${actualLocation.accuracyMeters}m`
                          : 'Koordinat Gudang'}
                      </span>
                    </>
                  )}
                </div>

                <div className="pt-1 border-t border-slate-200/70">
                  <span className="text-[10px] text-slate-600 line-clamp-2 leading-tight">
                    {actualLocation.addressName}
                  </span>
                </div>
              </div>
            </div>

            {locationNote && (
              <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-800">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="leading-tight">{locationNote}</span>
              </div>
            )}
          </div>

          {isSheetConnected && (
            <p className="text-[11px] text-slate-500 px-0.5 leading-snug">
              Check out mencatat <strong className="text-slate-700">Tgl_Berangkat</strong>,{' '}
              <strong className="text-slate-700">Waktu_Berangkat</strong>,{' '}
              <strong className="text-slate-700">Koordinat_CheckOut</strong> ke Google Sheet.
            </p>
          )}
        </div>

        {/* Footer Actions Compact */}
        <div className="px-3 py-2.5 sm:px-4 border-t border-slate-200 bg-slate-50 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting || isDetectingLocation}
            className="flex-1 min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Konfirmasi Check Out</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
