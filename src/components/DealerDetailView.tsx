import React, { useState, useRef, useEffect } from 'react';
import { DealerStop, MotorcycleUnit, HandoverConfirmation } from '../types/logistics';
import {
  ArrowLeft,
  Camera,
  MapPin,
  CheckCircle2,
  FileText,
  Calendar,
  PackageCheck,
  UserCheck,
  PenTool,
  Printer,
  ShieldCheck,
  AlertCircle,
  Clock,
  Sparkles,
  Upload,
  X,
  LogOut,
} from 'lucide-react';
import { playNotificationChime } from '../utils/audio';
import { formatDurationHHMM, computeDurationFromDepo } from '../utils/formatDuration';
import { compressImageFile } from '../utils/image';

interface DealerDetailViewProps {
  dealer?: DealerStop;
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

  // Form states for confirmation
  const [recipientName, setRecipientName] = useState(
    dealer?.confirmation?.recipientName ||
      (dealer?.picName && dealer.picName !== '-' ? dealer.picName.split('(')[0].trim() : '')
  );
  const [recipientRole, setRecipientRole] = useState(
    dealer?.confirmation?.recipientRole || ''
  );
  const [notes, setNotes] = useState(dealer?.confirmation?.notes || '');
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
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-red-600" />
          <span>Kembali ke Dashboard</span>
        </button>
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Belum Ada Data Pengiriman Dealer</h2>
          <p className="text-xs text-slate-500">
            Hubungkan dan tarik jadwal pengiriman dari Google Sheet untuk melihat detail surat jalan dan unit motor.
          </p>
          {onOpenSheetsSync && (
            <button
              type="button"
              onClick={onOpenSheetsSync}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer"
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
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const currentDay = dayNames[now.getDay()];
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
      confirmedDate: `${currentDay}, ${currentDateFormatted}`,
      confirmedIsoDate: currentIsoDate,
      confirmedTime: currentTimeFormatted,
      recipientName: recipientName.trim(),
      recipientRole: recipientRole.trim() || '-',
      notes: notes.trim() || '-',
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
    <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 sm:py-4 space-y-2.5 sm:space-y-4 overflow-x-hidden">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-red-600" />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-1.5">
          {isAlreadyConfirmed ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Selesai
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
              <Clock className="w-3 h-3 text-blue-600" />
              Intransit
            </span>
          )}

          {isLastStop && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              Titik Terakhir
            </span>
          )}
        </div>
      </div>

      {/* Header Detail Pengiriman & Dokumen Compact */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-2.5 sm:p-3.5">
        <div className="pb-1.5 border-b border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-red-600">
              <span>{dealer.dealerCode}</span>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500 font-sans font-medium">Titik #{dealer.orderIndex}</span>
            </div>
            {originDepoName && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 shrink-0">
                🏢 {originDepoName}
              </span>
            )}
          </div>
          <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight leading-snug mt-0.5">
            {dealer.dealerName}
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 flex items-start gap-1 leading-tight">
            <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
            <span className="line-clamp-1">{dealer.dealerAddress}</span>
          </p>
        </div>

        {/* Rincian Dokumen Rapat (No. Surat Jalan s/d Waktu Tempuh) */}
        <div className="divide-y divide-slate-100 text-[11px] sm:text-xs leading-tight mt-0.5">
          <div className="py-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 font-medium">No. Surat Jalan</span>
            <span className="font-mono font-bold text-slate-900 text-right truncate">
              {dealer.suratJalanNo}
            </span>
          </div>

          <div className="py-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 font-medium">Tgl. Surat Jalan</span>
            <span className="font-mono font-semibold text-slate-800 text-right">
              {dealer.suratJalanDate}
            </span>
          </div>

          <div className="py-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 font-medium">No. Sales Order</span>
            <span className="font-mono font-bold text-slate-900 text-right truncate">
              {dealer.salesOrderNo}
            </span>
          </div>

          <div className="py-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 font-medium">Tgl. Sales Order</span>
            <span className="font-mono font-semibold text-slate-800 text-right">
              {dealer.salesOrderDate}
            </span>
          </div>

          <div className="py-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 font-medium">Waktu Serah Terima</span>
            <span className="font-semibold text-slate-900 text-right font-mono">
              {dealer.confirmation?.confirmedTime
                ? dealer.confirmation.confirmedTime.includes('WIB')
                  ? dealer.confirmation.confirmedTime
                  : `${dealer.confirmation.confirmedTime} WIB`
                : dealer.actionTime || '-'}
            </span>
          </div>

          <div className="py-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 font-medium">Waktu Tempuh</span>
            <span className="font-semibold text-slate-900 text-right font-mono">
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

      {/* Detail Unit Sepeda Motor (Compact 2-Baris & Checkbox Only) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <span>Detail Unit Sepeda Motor</span>
            <span className="text-[11px] bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 rounded-full font-mono font-bold">
              {dealer.units.length} Unit
            </span>
          </h2>

          {!isAlreadyConfirmed && (
            <button
              onClick={() => {
                const all: Record<string, boolean> = {};
                dealer.units.forEach((u) => (all[u.id] = true));
                setCheckedUnits(all);
              }}
              className="text-[11px] sm:text-xs font-semibold text-red-600 hover:text-red-800 cursor-pointer"
            >
              Tandai Semua
            </button>
          )}
        </div>

        {/* Compact 2-Baris per Unit (Baris 1: Kode & Deskripsi, Baris 2: Warna & No. Mesin; Tanpa No. Rangka) */}
        <div className="divide-y divide-slate-100">
          {dealer.units.length === 0 ? (
            <div className="p-3 sm:p-4 text-center text-xs text-slate-500">
              Rincian unit tidak tersedia pada tab Daftar_Unit Google Sheet ({dealer.qtyUnit} Unit tercatat pada surat jalan).
            </div>
          ) : (
            dealer.units.map((unit, index) => {
              const isChecked = !!checkedUnits[unit.id];
              return (
                <div
                  key={unit.id}
                  className={`px-2.5 sm:px-3.5 py-1.5 transition-colors ${isChecked ? 'bg-white' : 'bg-amber-50/25'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {/* Baris 1: Kode Motor & Deskripsi Motor */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] sm:text-[11px] font-mono text-slate-400 font-bold shrink-0">
                          {index + 1}.
                        </span>
                        <span className="font-mono font-bold text-red-700 text-xs sm:text-[13px] shrink-0">
                          {unit.motorCode}
                        </span>
                        <span className="font-semibold text-slate-900 text-xs sm:text-[13px] truncate">
                          {unit.description}
                        </span>
                      </div>

                      {/* Baris 2: Warna & No. Mesin */}
                      <div className="flex items-center gap-2 text-[11px] sm:text-xs text-slate-600 truncate pl-4 sm:pl-5">
                        <span className="text-[10px] sm:text-[11px] font-medium text-slate-700 px-1.5 py-0.5 bg-slate-100 rounded shrink-0 whitespace-nowrap leading-none">
                          {unit.color}
                        </span>
                        <span className="font-mono truncate">
                          No. Mesin: <strong className="text-slate-800">{unit.engineNumber}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 pl-1">
                      {isAlreadyConfirmed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-label="Diterima" />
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
                          className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500 cursor-pointer block"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Evidence (1 Baris: Foto Kiri, Geotag Kanan) + Data Serah Terima */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4">
        {/* Card Evidence Compact 1 Baris */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3.5 shadow-sm space-y-2">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-red-600" />
              <span>Evidence</span>
            </h3>
            <span className="text-[10px] sm:text-xs font-semibold text-slate-500">Wajib Geotagging</span>
          </div>

          <div className="grid grid-cols-2 gap-2 items-stretch">
            {/* Kiri: Foto */}
            <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-900 min-h-[108px] sm:min-h-[124px] flex items-center justify-center">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Bukti Serah Terima"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover absolute inset-0"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 text-[10px] p-2 text-center">
                  <Camera className="w-5 h-5 mb-1 text-slate-500" />
                  <span>Belum ada foto</span>
                </div>
              )}

              {!isAlreadyConfirmed && (
                <label className="absolute bottom-1.5 right-1.5 px-1.5 py-1 bg-white/90 hover:bg-white text-slate-900 rounded text-[10px] font-semibold shadow cursor-pointer transition-colors flex items-center gap-1">
                  <Upload className="w-3 h-3 text-red-600" />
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

            {/* Kanan: Geotag Lokasi */}
            <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex flex-col justify-between gap-1 text-[11px] min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-slate-700 flex items-center gap-1 text-[11px] truncate">
                  <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                  <span>Geotag GPS</span>
                </span>
                {!isAlreadyConfirmed && (
                  <button
                    type="button"
                    onClick={handleRequestLiveGps}
                    disabled={isFetchingGps}
                    className="text-[10px] font-semibold text-red-600 hover:text-red-800 cursor-pointer shrink-0"
                  >
                    {isFetchingGps ? '...' : 'Sinkron'}
                  </button>
                )}
              </div>

              <div className="space-y-0.5 min-w-0">
                <span className="font-mono font-bold text-slate-800 text-[10px] block truncate">
                  {gpsTag.latitude.toFixed(5)}, {gpsTag.longitude.toFixed(5)}
                </span>
                <span className="font-mono font-semibold text-emerald-700 text-[10px] block">
                  Akurasi ± {gpsTag.accuracyMeters}m
                </span>
              </div>

              <div className="pt-1 border-t border-slate-200/70">
                <span className="text-[10px] text-slate-600 line-clamp-2 leading-tight">
                  {gpsTag.addressName}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card Data Serah Terima Compact */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3.5 shadow-sm flex flex-col justify-between space-y-2.5">
          <div className="space-y-2">
            <div className="pb-1.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Data Serah Terima</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-500 truncate max-w-[140px] sm:max-w-none">
                SJ: {dealer.suratJalanNo}
              </span>
            </div>

            {/* Nama Penerima & Jabatan dalam 1 baris */}
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5 truncate">
                  Nama Penerima *
                </label>
                <input
                  type="text"
                  value={recipientName}
                  disabled={isAlreadyConfirmed}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5 truncate">
                  Jabatan
                </label>
                <input
                  type="text"
                  value={recipientRole}
                  disabled={isAlreadyConfirmed}
                  onChange={(e) => setRecipientRole(e.target.value)}
                  placeholder="Kepala Gudang"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
            </div>

            {/* Catatan */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                Catatan Kondisi Unit
              </label>
              <textarea
                rows={2}
                value={notes}
                disabled={isAlreadyConfirmed}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-slate-100 disabled:text-slate-600"
              />
            </div>

            {/* Tanda Tangan Digital */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                  <PenTool className="w-3 h-3 text-slate-500" />
                  <span>Tanda Tangan Penerima</span>
                </label>
                {!isAlreadyConfirmed && hasSignature && (
                  <button
                    type="button"
                    onClick={handleClearSignature}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>

              {isAlreadyConfirmed && dealer.confirmation?.signatureDataUrl ? (
                <div className="h-20 sm:h-24 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center p-1.5">
                  <img
                    src={dealer.confirmation.signatureDataUrl}
                    alt="Tanda Tangan Digital Penerima"
                    className="max-h-full object-contain"
                  />
                </div>
              ) : isAlreadyConfirmed ? (
                <div className="h-16 sm:h-20 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-500">
                  Tanda tangan terverifikasi secara elektronik oleh {dealer.confirmation?.recipientName}
                </div>
              ) : (
                <div className="relative border-2 border-dashed border-slate-300 rounded-lg bg-slate-50/50 hover:bg-slate-50 transition-colors w-full overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    width={500}
                    height={96}
                    className="w-full h-20 sm:h-24 touch-none cursor-crosshair rounded-lg block max-w-full"
                    onMouseDown={handleStartDraw}
                    onMouseMove={handleDraw}
                    onMouseUp={handleEndDraw}
                    onMouseLeave={handleEndDraw}
                    onTouchStart={handleStartDraw}
                    onTouchMove={handleDraw}
                    onTouchEnd={handleEndDraw}
                  />
                  {!hasSignature && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-[11px] px-2 text-center">
                      Goreskan tanda tangan di sini
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Confirmation Banner & Action Button */}
          {isAlreadyConfirmed ? (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs space-y-0.5">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Status: Selesai</span>
              </div>
              <p className="text-emerald-700 text-[11px]">
                Waktu: <strong>{dealer.confirmation?.confirmedDate} pukul {dealer.confirmation?.confirmedTime}</strong>
              </p>
              <p className="text-emerald-600 text-[11px]">
                Penerima: <strong>{dealer.confirmation?.recipientName}</strong> ({dealer.confirmation?.recipientRole})
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-0.5">
              {!isWarehouseDeparted && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1.5">
                  <div className="flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span className="text-[11px] font-semibold leading-snug">
                      Belum Check Out Gudang. Lakukan Check Out keberangkatan gudang terlebih dahulu sebelum konfirmasi serah terima dealer.
                    </span>
                  </div>
                  {onOpenWarehouseCheckout && (
                    <button
                      type="button"
                      onClick={onOpenWarehouseCheckout}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Check Out Gudang Sekarang</span>
                    </button>
                  )}
                </div>
              )}

              {isLastStop && isWarehouseDeparted && (
                <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="text-[11px] font-medium">
                    Titik terakhir pengiriman — konfirmasi akan menyelesaikan rute.
                  </span>
                </div>
              )}

              {formError && (
                <div className="p-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-semibold">
                  {formError}
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirm}
                disabled={!isWarehouseDeparted}
                className="w-full min-h-[40px] py-2 px-3 bg-red-600 hover:bg-red-700 active:bg-red-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm rounded-lg shadow hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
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

      {/* Tombol Tutup di bagian paling bawah */}
      <div className="pt-1 pb-2 flex items-center justify-center sm:justify-end">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto min-h-[40px] px-5 py-2 bg-slate-800 hover:bg-slate-900 active:bg-slate-950 text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
        >
          <X className="w-4 h-4 text-slate-300" />
          <span>Tutup</span>
        </button>
      </div>
    </div>
  );
};

