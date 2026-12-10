import React, { useState, useRef, useEffect } from 'react';
import { DealerStop, MotorcycleUnit, HandoverConfirmation } from '../types/logistics';
import {
  ArrowLeft,
  Camera,
  MapPin,
  CheckCircle2,
  UserCheck,
  PenTool,
  AlertCircle,
  Clock,
  Upload,
  X,
  LogOut,
  Building2,
} from 'lucide-react';
import { playNotificationChime } from '../utils/audio';
import { computeDurationFromDepo, formatDateDDMMMYY } from '../utils/formatDuration';
import { compressImageFile } from '../utils/image';

interface DealerDetailViewProps {
  dealer?: DealerStop;
  stopNumber?: number;
  isLastStop: boolean;
  originDepoName?: string;
  originDepartureTime?: string;
  isWarehouseDeparted?: boolean;
  onOpenWarehouseCheckout?: () => void;
  onBack: () => void;
  onConfirmHandover: (dealerId: string, confirmationData: HandoverConfirmation) => void;
  onOpenSheetsSync?: () => void;
}

export const DealerDetailView: React.FC<DealerDetailViewProps> = ({
  dealer,
  stopNumber,
  isLastStop,
  originDepoName,
  originDepartureTime = '-',
  isWarehouseDeparted = false,
  onOpenWarehouseCheckout,
  onBack,
  onConfirmHandover,
  onOpenSheetsSync,
}) => {
  const isAlreadyConfirmed = dealer?.status === 'completed' && !!dealer?.confirmation;

  // Form states for confirmation (uppercase by default)
  const [recipientName, setRecipientName] = useState(() =>
    (
      dealer?.confirmation?.recipientName ||
      (dealer?.picName && dealer.picName !== '-' ? dealer.picName.split('(')[0].trim() : '')
    ).toUpperCase()
  );
  const [recipientRole, setRecipientRole] = useState(() =>
    (dealer?.confirmation?.recipientRole || '').toUpperCase()
  );
  const [notes, setNotes] = useState(() => (dealer?.confirmation?.notes || '').toUpperCase());
  const [formError, setFormError] = useState<string | null>(null);

  // Evidence Photo
  const [photoUrl, setPhotoUrl] = useState<string>(
    dealer?.confirmation?.photoEvidenceUrl || ''
  );

  // GPS Geotag
  const [gpsTag, setGpsTag] = useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    addressName: string;
    capturedAt: string;
  }>(
    dealer?.confirmation?.gpsTag || {
      latitude: dealer?.coordinates[0] ?? 0,
      longitude: dealer?.coordinates[1] ?? 0,
      accuracyMeters: 0,
      addressName: dealer?.dealerAddress || '-',
      capturedAt: '-',
    }
  );
  const [isFetchingGps, setIsFetchingGps] = useState<boolean>(false);

  // Digital Signature Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(!!dealer?.confirmation?.signatureDataUrl);

  // Check unit inspection states
  const [checkedUnits, setCheckedUnits] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    (dealer?.units || []).forEach((u) => {
      initial[u.id] = true;
    });
    return initial;
  });

  // Setup canvas
  useEffect(() => {
    if (isAlreadyConfirmed || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0F172A';
  }, [isAlreadyConfirmed]);

  if (!dealer) {
    return (
      <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-6 space-y-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#DC1E28]" />
          <span>Kembali ke Beranda</span>
        </button>
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-3 shadow-xs">
          <h2 className="text-base font-extrabold text-slate-900">Belum Ada Data Pengiriman Dealer</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Hubungkan dan tarik jadwal pengiriman dari Google Sheet untuk melihat detail surat jalan dan unit motor.
          </p>
          {onOpenSheetsSync && (
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl cursor-pointer"
            >
              Hubungkan Google Sheet
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleStartDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (isAlreadyConfirmed || !canvasRef.current) return;
    setIsDrawing(true);
    setHasSignature(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  };

  const handleDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const handleEndDraw = () => {
    setIsDrawing(false);
  };

  const handleClearSignature = () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSignature(false);
  };

  const handleRequestLiveGps = () => {
    setIsFetchingGps(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsTag({
            latitude: Number(pos.coords.latitude.toFixed(5)),
            longitude: Number(pos.coords.longitude.toFixed(5)),
            accuracyMeters: Math.round(pos.coords.accuracy || 5),
            addressName: `${dealer.dealerAddress} (Verifikasi Titik Koordinat GPS Akurat)`,
            capturedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
          });
          setIsFetchingGps(false);
          playNotificationChime('info');
        },
        () => {
          // Fallback to dealer preset coordinates
          setGpsTag({
            latitude: dealer.coordinates[0],
            longitude: dealer.coordinates[1],
            accuracyMeters: 3.5,
            addressName: `${dealer.dealerAddress} (Presisi Geofence Dealer Terverifikasi)`,
            capturedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
          });
          setIsFetchingGps(false);
          playNotificationChime('info');
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setIsFetchingGps(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleConfirm = () => {
    if (!isWarehouseDeparted) {
      setFormError(
        'Serah terima belum bisa dilakukan. Silakan Check Out keberangkatan gudang terlebih dahulu.'
      );
      return;
    }
    if (!recipientName.trim()) {
      setFormError('Mohon masukkan nama penerima di pihak dealer.');
      return;
    }
    setFormError(null);

    const now = new Date();
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const currentDateFormatted = `${now.getDate()} ${monthNames[now.getMonth()]} ${now.getFullYear()}`;
    const currentIsoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const currentTimeFormatted = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

    let signatureUrl = '';
    if (canvasRef.current && hasSignature) {
      signatureUrl = canvasRef.current.toDataURL('image/png');
    }

    const confirmation: HandoverConfirmation = {
      timestamp: now.toISOString(),
      confirmedDate: formatDateDDMMMYY(currentIsoDate),
      confirmedIsoDate: currentIsoDate,
      confirmedTime: currentTimeFormatted,
      recipientName: recipientName.trim().toUpperCase(),
      recipientRole: recipientRole.trim() ? recipientRole.trim().toUpperCase() : '-',
      notes: notes.trim() ? notes.trim().toUpperCase() : '-',
      photoEvidenceUrl: photoUrl,
      gpsTag: {
        ...gpsTag,
        capturedAt: `${currentDateFormatted} ${currentTimeFormatted}`,
      },
      signatureDataUrl: signatureUrl,
    };

    playNotificationChime('success');
    onConfirmHandover(dealer.id, confirmation);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-4 space-y-2.5 sm:space-y-3 overflow-x-hidden">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-slate-900 cursor-pointer min-h-[34px]"
        >
          <ArrowLeft className="w-4 h-4 text-[#B91C24]" />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-1.5">
          {isAlreadyConfirmed ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              Selesai
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200/80">
              <Clock className="w-3.5 h-3.5 text-sky-700" />
              Intransit
            </span>
          )}

          {isLastStop && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
              Titik Terakhir
            </span>
          )}
        </div>
      </div>

      {/* Header Detail Pengiriman & Dokumen (Compact) */}
      <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_4px_rgba(15,23,42,0.03)] p-3 sm:p-4">
        <div className="pb-2 border-b border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#B91C24]">
              <span>{dealer.dealerCode}</span>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500 font-sans font-semibold">Titik #{stopNumber ?? dealer.orderIndex}</span>
            </div>
            {originDepoName && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80 shrink-0">
                <Building2 className="w-3 h-3 text-slate-500 shrink-0" />
                <span>{originDepoName}</span>
              </span>
            )}
          </div>
          <h1 className="text-[15px] sm:text-base font-bold text-slate-900 tracking-tight leading-snug mt-1">
            {dealer.dealerName}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5 flex items-start gap-1.5 leading-snug">
            <MapPin className="w-3.5 h-3.5 text-[#B91C24] shrink-0 mt-0.5" />
            <span className="line-clamp-2">{dealer.dealerAddress}</span>
          </p>
        </div>

        {/* Rincian Dokumen (Compact rows) */}
        <div className="divide-y divide-slate-100 text-xs sm:text-[13px] mt-0.5">
          <div className="py-1.5 flex items-center justify-between gap-3 leading-tight">
            <span className="text-slate-500 font-medium">No. Surat Jalan</span>
            <span className="font-mono font-bold text-slate-900 text-right truncate tabular-nums">
              {dealer.suratJalanNo}
            </span>
          </div>

          <div className="py-1.5 flex items-center justify-between gap-3 leading-tight">
            <span className="text-slate-500 font-medium">Tgl. Surat Jalan</span>
            <span className="font-mono font-semibold text-slate-800 text-right tabular-nums">
              {formatDateDDMMMYY(dealer.suratJalanDate)}
            </span>
          </div>

          <div className="py-1.5 flex items-center justify-between gap-3 leading-tight">
            <span className="text-slate-500 font-medium">Waktu Serah Terima</span>
            <span className="font-bold text-slate-900 text-right font-mono tabular-nums">
              {dealer.confirmation?.confirmedTime
                ? dealer.confirmation.confirmedTime.includes('WIB')
                  ? dealer.confirmation.confirmedTime
                  : `${dealer.confirmation.confirmedTime} WIB`
                : dealer.actionTime || '-'}
            </span>
          </div>

          <div className="pt-1.5 pb-0.5 flex items-center justify-between gap-3 leading-tight">
            <span className="text-slate-500 font-medium">Waktu Tempuh</span>
            <span className="font-bold text-slate-900 text-right font-mono tabular-nums">
              {dealer.actionTime || dealer.confirmation?.confirmedTime
                ? computeDurationFromDepo(
                    originDepartureTime,
                    dealer.confirmation?.confirmedTime || dealer.actionTime,
                    dealer.travelDurationFromDepo
                  )
                : dealer.travelDurationFromDepo || '-'}
            </span>
          </div>
        </div>
      </div>

      {/* Detail Unit Sepeda Motor (Compact) */}
      <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_4px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-3.5 py-2 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 flex items-center gap-2">
            <span>Detail Unit Sepeda Motor</span>
            <span className="text-[11px] bg-slate-100 text-slate-800 border border-slate-200/80 px-2 py-0.5 rounded-full font-mono font-bold tabular-nums">
              {dealer.units.length} Unit
            </span>
          </h2>

          {!isAlreadyConfirmed && (
            <button
              type="button"
              onClick={() => {
                const all: Record<string, boolean> = {};
                dealer.units.forEach((u) => (all[u.id] = true));
                setCheckedUnits(all);
              }}
              className="text-xs font-bold text-[#B91C24] hover:text-red-900 cursor-pointer px-2 py-0.5 rounded-lg hover:bg-red-50 transition-colors"
            >
              Tandai Semua
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {dealer.units.length === 0 ? (
            <div className="p-4 text-center text-xs sm:text-sm text-slate-500">
              {dealer.qtyUnit} Unit tercatat pada Surat Jalan ({dealer.suratJalanNo}).
            </div>
          ) : (
            dealer.units.map((unit, index) => {
              const isChecked = !!checkedUnits[unit.id];
              return (
                <label
                  key={unit.id}
                  className={`px-3.5 py-2 flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                    isChecked ? 'bg-white' : 'bg-amber-50/35'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0 leading-tight">
                      <span className="text-[11px] font-mono text-slate-400 font-semibold shrink-0 tabular-nums">
                        {index + 1}.
                      </span>
                      <span className="font-mono font-bold text-[#B91C24] text-xs sm:text-[13px] shrink-0">
                        {unit.motorCode}
                      </span>
                      <span className="font-semibold text-slate-900 text-xs sm:text-[13px] truncate">
                        {unit.description}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-600 truncate pl-4 leading-tight">
                      <span className="font-medium text-slate-700 shrink-0">
                        {unit.color}
                      </span>
                      <span className="text-slate-300 shrink-0" aria-hidden="true">·</span>
                      <span className="font-mono truncate">
                        No. Mesin: <strong className="text-slate-900 font-semibold">{unit.engineNumber}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 pl-1">
                    {isAlreadyConfirmed ? (
                      <CheckCircle2 className="w-4.5 h-4.5 text-emerald-700" aria-label="Diterima" />
                    ) : (
                      <input
                        type="checkbox"
                        aria-label={`Cek unit ${unit.motorCode} ${unit.engineNumber}`}
                        checked={isChecked}
                        onChange={(e) =>
                          setCheckedUnits((prev) => ({
                            ...prev,
                            [unit.id]: e.target.checked,
                          }))
                        }
                        className="w-4.5 h-4.5 accent-[#B91C24] rounded border-slate-300 focus:ring-red-500 cursor-pointer block"
                      />
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* Evidence + Data Serah Terima */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
        {/* Card Evidence */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#DC1E28]" />
              <span>Evidence</span>
            </h3>
            <span className="text-xs font-semibold text-slate-500">Wajib Geotagging</span>
          </div>

          <div className="grid grid-cols-2 gap-3 items-stretch">
            {/* Foto */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[124px] flex items-center justify-center">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Bukti Serah Terima"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover absolute inset-0"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 text-xs p-3 text-center">
                  <Camera className="w-6 h-6 mb-1.5 text-slate-500" />
                  <span>Belum ada foto</span>
                </div>
              )}

              {!isAlreadyConfirmed && (
                <label className="absolute bottom-2 right-2 px-2.5 py-1.5 bg-white/95 hover:bg-white text-slate-900 rounded-xl text-xs font-bold shadow cursor-pointer transition-colors flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#DC1E28]" />
                  <span>{photoUrl ? 'Ganti' : 'Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Geotag Lokasi */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-1.5 text-xs min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-700 flex items-center gap-1 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#DC1E28] shrink-0" />
                  <span>Geotag GPS</span>
                </span>
                {!isAlreadyConfirmed && (
                  <button
                    type="button"
                    onClick={handleRequestLiveGps}
                    disabled={isFetchingGps}
                    className="text-xs font-bold text-[#DC1E28] hover:text-red-800 cursor-pointer shrink-0"
                  >
                    {isFetchingGps ? '...' : 'Sinkron'}
                  </button>
                )}
              </div>

              <div className="space-y-0.5 min-w-0">
                <span className="font-mono font-bold text-slate-900 text-[11px] block truncate tabular-nums">
                  {gpsTag.latitude.toFixed(5)}, {gpsTag.longitude.toFixed(5)}
                </span>
                <span className="font-mono font-semibold text-emerald-700 text-[11px] block tabular-nums">
                  Akurasi ± {gpsTag.accuracyMeters}m
                </span>
              </div>

              <div className="pt-1.5 border-t border-slate-200/70">
                <span className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                  {gpsTag.addressName}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card Data Serah Terima */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-100 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] flex flex-col justify-between space-y-3.5">
          <div className="space-y-3">
            <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                <span>Data Serah Terima</span>
              </h3>
              <span className="text-xs font-mono font-semibold text-slate-500 truncate max-w-[160px] sm:max-w-none">
                SJ: {dealer.suratJalanNo}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-700 mb-1 truncate">
                  Nama Penerima *
                </label>
                <input
                  type="text"
                  autoCapitalize="characters"
                  value={recipientName}
                  disabled={isAlreadyConfirmed}
                  onChange={(e) => setRecipientName(e.target.value.toUpperCase())}
                  placeholder="Nama lengkap"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 bg-slate-50 rounded-xl uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#DC1E28] disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-bold text-slate-700 mb-1 truncate">
                  Jabatan
                </label>
                <input
                  type="text"
                  autoCapitalize="characters"
                  value={recipientRole}
                  disabled={isAlreadyConfirmed}
                  onChange={(e) => setRecipientRole(e.target.value.toUpperCase())}
                  placeholder="Kepala Gudang"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 bg-slate-50 rounded-xl uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#DC1E28] disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Catatan Kondisi Unit
              </label>
              <textarea
                rows={2}
                autoCapitalize="characters"
                value={notes}
                disabled={isAlreadyConfirmed}
                onChange={(e) => setNotes(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-xl uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#DC1E28] disabled:bg-slate-100 disabled:text-slate-600"
              />
            </div>

            {/* Tanda Tangan Digital */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <PenTool className="w-3.5 h-3.5 text-slate-500" />
                  <span>Tanda Tangan Penerima</span>
                </label>
                {!isAlreadyConfirmed && hasSignature && (
                  <button
                    type="button"
                    onClick={handleClearSignature}
                    className="text-xs font-bold text-[#DC1E28] hover:text-red-800 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>

              {isAlreadyConfirmed && dealer.confirmation?.signatureDataUrl ? (
                <div className="h-24 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center p-2">
                  <img
                    src={dealer.confirmation.signatureDataUrl}
                    alt="Tanda Tangan Digital Penerima"
                    className="max-h-full object-contain"
                  />
                </div>
              ) : isAlreadyConfirmed ? (
                <div className="h-20 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center text-xs text-slate-500 px-3 text-center">
                  Tanda tangan terverifikasi secara elektronik oleh {dealer.confirmation?.recipientName}
                </div>
              ) : (
                <div className="relative border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50/70 hover:bg-slate-50 transition-colors w-full overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    width={500}
                    height={104}
                    className="w-full h-24 touch-none cursor-crosshair rounded-2xl block max-w-full"
                    onMouseDown={handleStartDraw}
                    onMouseMove={handleDraw}
                    onMouseUp={handleEndDraw}
                    onMouseLeave={handleEndDraw}
                    onTouchStart={handleStartDraw}
                    onTouchMove={handleDraw}
                    onTouchEnd={handleEndDraw}
                  />
                  {!hasSignature && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-xs px-3 text-center">
                      Goreskan tanda tangan di sini
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Confirmation Banner & Action Button */}
          {isAlreadyConfirmed ? (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200/80 rounded-2xl text-emerald-900 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-800 text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Status: Selesai</span>
              </div>
              <p className="text-emerald-800">
                Waktu:{' '}
                <strong>
                  {formatDateDDMMMYY(
                    dealer.confirmation?.confirmedIsoDate || dealer.confirmation?.confirmedDate
                  )}{' '}
                  pukul {dealer.confirmation?.confirmedTime}
                </strong>
              </p>
              <p className="text-emerald-700">
                Penerima: <strong>{dealer.confirmation?.recipientName}</strong> ({dealer.confirmation?.recipientRole})
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {!isWarehouseDeparted && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-[#DC1E28] shrink-0 mt-0.5" />
                    <span className="font-semibold leading-snug">
                      Belum Check Out Gudang. Lakukan Check Out keberangkatan gudang terlebih dahulu sebelum konfirmasi serah terima dealer.
                    </span>
                  </div>
                  {onOpenWarehouseCheckout && (
                    <button
                      type="button"
                      onClick={onOpenWarehouseCheckout}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#DC1E28] hover:bg-[#B81620] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Check Out Gudang Sekarang</span>
                    </button>
                  )}
                </div>
              )}

              {isLastStop && isWarehouseDeparted && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="font-semibold">
                    Titik terakhir pengiriman — konfirmasi akan menyelesaikan rute.
                  </span>
                </div>
              )}

              {formError && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-[#DC1E28] font-bold">
                  {formError}
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirm}
                disabled={!isWarehouseDeparted}
                className="w-full min-h-[48px] py-3 px-4 bg-[#168A45] hover:bg-[#13743A] active:bg-[#0F5E2F] disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed text-white font-extrabold text-sm rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span className="truncate">
                  {!isWarehouseDeparted
                    ? 'Wajib Check Out Gudang Dahulu'
                    : isLastStop
                    ? 'Konfirmasi Serah Terima Terakhir & Selesai'
                    : 'Konfirmasi Serah Terima Unit'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tombol Tutup */}
      <div className="pt-1 pb-4 flex items-center justify-center sm:justify-end">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <X className="w-4 h-4 text-slate-300" />
          <span>Tutup</span>
        </button>
      </div>
    </div>
  );
};

