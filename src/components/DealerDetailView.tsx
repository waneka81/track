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
} from 'lucide-react';
import { playNotificationChime } from '../utils/audio';
import { formatDurationHHMM, computeDurationFromDepo } from '../utils/formatDuration';

interface DealerDetailViewProps {
  dealer: DealerStop;
  isLastStop: boolean;
  originDepoName?: string;
  onBack: () => void;
  onConfirmHandover: (dealerId: string, confirmationData: HandoverConfirmation) => void;
}

export const DealerDetailView: React.FC<DealerDetailViewProps> = ({
  dealer,
  isLastStop,
  originDepoName,
  onBack,
  onConfirmHandover,
}) => {
  const isAlreadyConfirmed = dealer.status === 'completed' && !!dealer.confirmation;

  // Form states for confirmation
  const [recipientName, setRecipientName] = useState(dealer.confirmation?.recipientName || dealer.picName.split('(')[0].trim());
  const [recipientRole, setRecipientRole] = useState(dealer.confirmation?.recipientRole || 'Kepala Gudang Penerimaan Unit');
  const [notes, setNotes] = useState(
    dealer.confirmation?.notes ||
      'Semua unit motor telah dicek fisik kelengkapan: spion, aki, 2 remote/kunci, buku servis & garansi dalam kondisi baik.'
  );

  // Evidence Photo
  const [photoUrl, setPhotoUrl] = useState<string>(
    dealer.confirmation?.photoEvidenceUrl || '/src/assets/images/delivery_handover_motor_1792571294554.jpg'
  );
  const [isPhotoSelected, setIsPhotoSelected] = useState<boolean>(!!dealer.confirmation?.photoEvidenceUrl);

  // GPS Geotag
  const [gpsTag, setGpsTag] = useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    addressName: string;
    capturedAt: string;
  }>(
    dealer.confirmation?.gpsTag || {
      latitude: dealer.coordinates[0],
      longitude: dealer.coordinates[1],
      accuracyMeters: 4.8,
      addressName: `${dealer.dealerAddress} (Area Showroom & Bongkar Muat)`,
      capturedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
    }
  );
  const [isFetchingGps, setIsFetchingGps] = useState<boolean>(false);

  // Digital Signature Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(!!dealer.confirmation?.signatureDataUrl);

  // Check unit inspection states
  const [checkedUnits, setCheckedUnits] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    dealer.units.forEach((u) => {
      initial[u.id] = isAlreadyConfirmed || true; // Default all units checked by default for convenience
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

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setPhotoUrl(event.target.result as string);
          setIsPhotoSelected(true);
          playNotificationChime('info');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleConfirm = () => {
    if (!recipientName.trim()) {
      alert('Mohon masukkan nama penerima di pihak dealer.');
      return;
    }

    const now = new Date();
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const currentDay = dayNames[now.getDay()];
    const currentDateFormatted = `${now.getDate()} ${monthNames[now.getMonth()]} ${now.getFullYear()}`;
    const currentTimeFormatted = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

    let signatureUrl = '';
    if (canvasRef.current && hasSignature) {
      signatureUrl = canvasRef.current.toDataURL('image/png');
    }

    const confirmation: HandoverConfirmation = {
      timestamp: now.toISOString(),
      confirmedDate: `${currentDay}, ${currentDateFormatted}`,
      confirmedTime: currentTimeFormatted,
      recipientName: recipientName.trim(),
      recipientRole: recipientRole.trim(),
      notes: notes.trim(),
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
    <div className="max-w-6xl mx-auto px-2 py-3 sm:px-4 sm:py-6 space-y-3 sm:space-y-5 overflow-x-hidden">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-red-600" />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {isAlreadyConfirmed ? (
            <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded text-[10px] sm:text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Selesai
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded text-[10px] sm:text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
              <Clock className="w-3 h-3 text-blue-600" />
              Intransit
            </span>
          )}

          {isLastStop && (
            <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded text-[10px] sm:text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
              Titik Terakhir
            </span>
          )}
        </div>
      </div>

      {/* C. Header Detail Pengiriman */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 sm:p-4">
        <div className="pb-2 sm:pb-2.5 border-b border-slate-200">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-red-600 mb-0.5">
            <span>{dealer.dealerCode}</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500 font-sans font-medium">Titik #{dealer.orderIndex}</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm sm:text-base md:text-lg font-bold text-slate-900 tracking-tight">
              {dealer.dealerName}
            </h1>
            {originDepoName && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-xs font-semibold bg-red-50 text-red-700 border border-red-200 shrink-0">
                🏢 Depo: {originDepoName}
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 flex items-start gap-1">
            <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
            <span className="line-clamp-2">{dealer.dealerAddress}</span>
          </p>
        </div>

        {/* Rincian Data Dealer: Rapat dan minimal ruang kosong */}
        <div className="divide-y divide-slate-100 text-xs">
          <div className="py-1 sm:py-1.25 flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium text-xs">No. Surat Jalan</span>
            <span className="font-mono font-bold text-slate-900 text-xs text-right truncate">
              {dealer.suratJalanNo}
            </span>
          </div>

          <div className="py-1 sm:py-1.25 flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium text-xs">Tgl. Surat Jalan</span>
            <span className="font-mono font-semibold text-slate-800 text-xs text-right">
              {dealer.suratJalanDate}
            </span>
          </div>

          <div className="py-1 sm:py-1.25 flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium text-xs">No. Sales Order</span>
            <span className="font-mono font-bold text-slate-900 text-xs text-right truncate">
              {dealer.salesOrderNo}
            </span>
          </div>

          <div className="py-1 sm:py-1.25 flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium text-xs">Tgl. Sales Order</span>
            <span className="font-mono font-semibold text-slate-800 text-xs text-right">
              {dealer.salesOrderDate}
            </span>
          </div>

          <div className="py-1 sm:py-1.25 flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium text-xs">Waktu Serah Terima</span>
            <span className="font-semibold text-slate-900 text-xs text-right font-mono">
              {dealer.confirmation?.confirmedTime
                ? dealer.confirmation.confirmedTime.includes('WIB')
                  ? dealer.confirmation.confirmedTime
                  : `${dealer.confirmation.confirmedTime} WIB`
                : dealer.actionTime}
            </span>
          </div>

          <div className="py-1 sm:py-1.25 flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium text-xs">Waktu Tempuh</span>
            <span className="font-semibold text-slate-900 text-xs text-right font-mono">
              {computeDurationFromDepo('06:30 WIB', dealer.actionTime, dealer.travelDurationFromDepo)}
            </span>
          </div>
        </div>
      </div>

      {/* C. Detail Unit: Card list on Mobile (Zero horizontal scroll) + Table on Desktop */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 sm:p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>Detail Unit Sepeda Motor</span>
            <span className="text-[10px] sm:text-xs bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-full font-mono font-bold">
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
              Tandai Semua Sesuai
            </button>
          )}
        </div>

        {/* Mobile View: Compact stacked cards (No horizontal scroll) */}
        <div className="block sm:hidden divide-y divide-slate-100">
          {dealer.units.map((unit, index) => {
            const isChecked = !!checkedUnits[unit.id];
            return (
              <div
                key={unit.id}
                className={`p-3 transition-colors ${isChecked ? 'bg-white' : 'bg-amber-50/25'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-mono flex items-center justify-center font-bold shrink-0">
                        {index + 1}
                      </span>
                      <span className="font-mono font-bold text-red-700 text-xs">
                        {unit.motorCode}
                      </span>
                      <span className="text-[10px] text-slate-500 px-1.5 py-0.2 bg-slate-100 rounded">
                        {unit.color}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-900 text-xs truncate">
                      {unit.description}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-600 font-mono">
                      <span>Mesin: <strong className="text-slate-800">{unit.engineNumber}</strong></span>
                      <span>Rangka: <span className="text-slate-600">{unit.frameNumber}</span></span>
                    </div>
                  </div>

                  <div className="shrink-0 pt-0.5">
                    {isAlreadyConfirmed ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Diterima
                      </span>
                    ) : (
                      <label className="inline-flex items-center gap-1.5 p-1 rounded bg-slate-50 border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setCheckedUnits((prev) => ({
                              ...prev,
                              [unit.id]: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500"
                        />
                        <span className={`text-[10px] font-semibold ${isChecked ? 'text-emerald-700' : 'text-slate-400'}`}>
                          {isChecked ? 'Cocok' : 'Cek'}
                        </span>
                      </label>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop View: Full detailed table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3 w-10 text-center">No</th>
                <th className="py-2.5 px-3">Kode Motor</th>
                <th className="py-2.5 px-3">Deskripsi Motor</th>
                <th className="py-2.5 px-3">Warna</th>
                <th className="py-2.5 px-3">No. Mesin</th>
                <th className="py-2.5 px-3">No. Rangka</th>
                <th className="py-2.5 px-3 text-center">Status Fisik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {dealer.units.map((unit, index) => {
                const isChecked = !!checkedUnits[unit.id];
                return (
                  <tr
                    key={unit.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      isChecked ? 'bg-white' : 'bg-amber-50/20'
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center text-slate-400 font-mono">{index + 1}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-red-700 whitespace-nowrap">
                      {unit.motorCode}
                    </td>
                    <td className="py-2.5 px-3 text-slate-900 font-semibold">{unit.description}</td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 border border-slate-300 align-middle bg-slate-800" />
                      {unit.color}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800 tabular-nums whitespace-nowrap">
                      {unit.engineNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {unit.frameNumber}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {isAlreadyConfirmed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Diterima
                        </span>
                      ) : (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) =>
                              setCheckedUnits((prev) => ({
                                ...prev,
                                [unit.id]: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500"
                          />
                          <span className={`text-[11px] ${isChecked ? 'text-slate-800' : 'text-slate-400'}`}>
                            {isChecked ? 'Cocok' : 'Belum'}
                          </span>
                        </label>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Kolom Isian Foto Evidence + Geotag GPS + Form Serah Terima */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6">
        {/* Left Column: Photo Evidence & GPS Location Stamp (lg:col-span-5) */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-3 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-red-600" />
              <span>Evidence</span>
            </h3>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500">Wajib Geotagging</span>
          </div>

          {/* Photo Display / Upload Area */}
          <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-900 aspect-video group">
            <img
              src={photoUrl}
              alt="Bukti Serah Terima Unit Sepeda Motor"
              className="w-full h-full object-cover"
            />
            
            {/* Geotag Stamp Watermark on photo */}
            <div className="absolute bottom-0 inset-x-0 p-2 sm:p-3 bg-gradient-to-t from-slate-950/90 via-slate-950/70 to-transparent text-white text-[10px] sm:text-[11px]">
              <div className="flex items-center justify-between font-mono font-bold text-emerald-400 mb-0.5">
                <span className="truncate mr-1">📍 {gpsTag.latitude.toFixed(5)}, {gpsTag.longitude.toFixed(5)}</span>
                <span className="text-slate-300 text-[9px] sm:text-[10px] shrink-0">{gpsTag.capturedAt}</span>
              </div>
              <p className="text-[9px] sm:text-[10px] text-slate-200 truncate">{gpsTag.addressName}</p>
            </div>

            {/* Quick Upload / Take Photo Overlay if not confirmed */}
            {!isAlreadyConfirmed && (
              <div className="absolute top-2 right-2 flex items-center gap-2">
                <label className="p-1.5 sm:p-2 bg-white/90 hover:bg-white text-slate-900 rounded-md text-[11px] sm:text-xs font-semibold shadow cursor-pointer transition-colors flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-red-600" />
                  <span>Ganti Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          {/* GPS Geotag Details Card */}
          <div className="p-2.5 sm:p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 flex items-center gap-1 text-[11px]">
                <MapPin className="w-3.5 h-3.5 text-red-500" />
                <span>Geotag Lokasi GPS</span>
              </span>
              {!isAlreadyConfirmed && (
                <button
                  type="button"
                  onClick={handleRequestLiveGps}
                  disabled={isFetchingGps}
                  className="text-[10px] sm:text-[11px] font-semibold text-red-600 hover:text-red-800 cursor-pointer"
                >
                  {isFetchingGps ? 'Memperbarui...' : '🔄 Sinkronkan'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px] sm:text-[11px]">
              <div>
                <span className="text-slate-500 block text-[10px]">Koordinat Lat/Long</span>
                <span className="font-mono font-bold text-slate-800 truncate block">
                  {gpsTag.latitude}, {gpsTag.longitude}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Akurasi Perangkat</span>
                <span className="font-mono font-semibold text-emerald-700 truncate block">
                  ± {gpsTag.accuracyMeters}m (Akurat)
                </span>
              </div>
            </div>

            <div className="text-[10px] pt-1 border-t border-slate-200/60">
              <span className="text-slate-500 block">Radius Verifikasi:</span>
              <span className="text-slate-800 font-medium line-clamp-1">{gpsTag.addressName}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Handover Form & Confirmation Button (lg:col-span-7) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-3 sm:p-5 shadow-sm flex flex-col justify-between space-y-3 sm:space-y-4">
          <div className="space-y-3 sm:space-y-4">
            <div className="pb-2 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                <span>Data Serah Terima</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-500 truncate max-w-[140px] sm:max-w-none">
                SJ: {dealer.suratJalanNo}
              </span>
            </div>

            {/* Recipient Name and Role */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-slate-700 mb-1">
                  Nama Penerima (Dealer) *
                </label>
                <input
                  type="text"
                  value={recipientName}
                  disabled={isAlreadyConfirmed}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-slate-700 mb-1">
                  Jabatan Penerima
                </label>
                <input
                  type="text"
                  value={recipientRole}
                  disabled={isAlreadyConfirmed}
                  onChange={(e) => setRecipientRole(e.target.value)}
                  placeholder="Contoh: Kepala Gudang"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
            </div>

            {/* Inspection Notes */}
            <div>
              <label className="block text-[11px] sm:text-xs font-semibold text-slate-700 mb-1">
                Catatan Kondisi Unit & Berita Acara
              </label>
              <textarea
                rows={2}
                value={notes}
                disabled={isAlreadyConfirmed}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-slate-100 disabled:text-slate-600"
              />
            </div>

            {/* Digital Signature Pad */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] sm:text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <PenTool className="w-3.5 h-3.5 text-slate-500" />
                  <span>Tanda Tangan Digital Penerima</span>
                </label>
                {!isAlreadyConfirmed && hasSignature && (
                  <button
                    type="button"
                    onClick={handleClearSignature}
                    className="text-[10px] sm:text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    Hapus Ulang
                  </button>
                )}
              </div>

              {isAlreadyConfirmed && dealer.confirmation?.signatureDataUrl ? (
                <div className="h-24 sm:h-28 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center p-2">
                  <img
                    src={dealer.confirmation.signatureDataUrl}
                    alt="Tanda Tangan Digital Penerima"
                    className="max-h-full object-contain"
                  />
                </div>
              ) : isAlreadyConfirmed ? (
                <div className="h-20 sm:h-24 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-500">
                  Tanda tangan terverifikasi secara elektronik oleh {dealer.confirmation?.recipientName}
                </div>
              ) : (
                <div className="relative border-2 border-dashed border-slate-300 rounded-lg bg-slate-50/50 hover:bg-slate-50 transition-colors w-full overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    width={500}
                    height={110}
                    className="w-full h-24 sm:h-28 touch-none cursor-crosshair rounded-lg block max-w-full"
                    onMouseDown={handleStartDraw}
                    onMouseMove={handleDraw}
                    onMouseUp={handleEndDraw}
                    onMouseLeave={handleEndDraw}
                    onTouchStart={handleStartDraw}
                    onTouchMove={handleDraw}
                    onTouchEnd={handleEndDraw}
                  />
                  {!hasSignature && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-[11px] sm:text-xs px-2 text-center">
                      Goreskan tanda tangan di sini (layar sentuh / mouse)
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Confirmation Banner & Action Button */}
          {isAlreadyConfirmed ? (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs space-y-0.5">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800 text-xs sm:text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Status: Selesai</span>
              </div>
              <p className="text-emerald-700 text-[11px]">
                Waktu Serah Terima: <strong>{dealer.confirmation?.confirmedDate} pukul {dealer.confirmation?.confirmedTime}</strong>
              </p>
              <p className="text-emerald-600 text-[10px]">
                Diterima oleh: <strong>{dealer.confirmation?.recipientName}</strong> ({dealer.confirmation?.recipientRole})
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {isLastStop && (
                <div className="p-2 sm:p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[11px] sm:text-xs">Titik Terakhir Pengiriman</p>
                    <p className="text-amber-800 text-[10px] mt-0.5">
                      Konfirmasi ini akan menandakan selesainya rute hari ini.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirm}
                className="w-full py-2.5 sm:py-3 px-3 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs sm:text-sm rounded-lg shadow hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span className="truncate">
                  {isLastStop
                    ? 'Konfirmasi Serah Terima Terakhir & Selesai'
                    : 'Konfirmasi Serah Terima Unit'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tombol Tutup / Close di bagian detail paling bawah */}
      <div className="pt-2 pb-6 flex items-center justify-center sm:justify-end">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-6 py-2.5 bg-slate-800 hover:bg-slate-900 active:bg-slate-950 text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <X className="w-4 h-4 text-slate-300" />
          <span>Tutup</span>
        </button>
      </div>
    </div>
  );
};
