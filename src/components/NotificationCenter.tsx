import React, { useState } from 'react';
import { RouteAlert } from '../types/logistics';
import { Bell, AlertTriangle, AlertCircle, Info, Check, Plus, Volume2, VolumeX, X } from 'lucide-react';
import { playNotificationChime } from '../utils/audio';

interface NotificationCenterProps {
  alerts: RouteAlert[];
  onAcknowledge: (id: string) => void;
  onSimulateNewAlert: (alert: RouteAlert) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  alerts,
  onAcknowledge,
  onSimulateNewAlert,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const unreadCount = alerts.filter((a) => !a.acknowledged).length;

  const handleSimulateAlert = (type: 'traffic' | 'weather' | 'breakdown') => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

    let newAlert: RouteAlert;
    if (type === 'traffic') {
      newAlert = {
        id: `alt-${Date.now()}`,
        title: 'Kemacetan Baru di Simpang Tol Cikarang Barat',
        message: 'Antrean kendaraan mencapai 3.2 km imbas perbaikan aspal di lajur 2. Estimasi penambahan waktu tempuh +20 menit.',
        severity: 'warning',
        timestamp: timeStr,
        tripCode: 'TRIP-JKT-BKS-KRW-01',
        plateNumber: 'B 9428 UXT',
        acknowledged: false,
        delayMinutes: 20,
      };
    } else if (type === 'weather') {
      newAlert = {
        id: `alt-${Date.now()}`,
        title: 'Peringatan Hujan Deras & Angin Kencang',
        message: 'Jalur arteri Karawang Barat diguyur hujan lebat. Kecepatan truk dibatasi maksimal 40 km/jam untuk keselamatan unit sepeda motor.',
        severity: 'info',
        timestamp: timeStr,
        tripCode: 'TRIP-JKT-BKS-KRW-01',
        plateNumber: 'B 9428 UXT',
        acknowledged: false,
        delayMinutes: 10,
      };
    } else {
      newAlert = {
        id: `alt-${Date.now()}`,
        title: 'Pengalihan Arus Jalur Alternatif',
        message: 'Dishub setempat memberlakukan pengalihan arus sementara di Jl. Raya Cibarusah karena perbaikan jembatan timbang.',
        severity: 'urgent',
        timestamp: timeStr,
        tripCode: 'TRIP-JKT-BKS-KRW-01',
        plateNumber: 'B 9428 UXT',
        acknowledged: false,
        delayMinutes: 25,
      };
    }

    if (soundEnabled) {
      playNotificationChime(newAlert.severity === 'urgent' ? 'alert' : 'info');
    }
    onSimulateNewAlert(newAlert);
  };

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
        title="Pusat Peringatan & Gangguan Rute"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-red-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Centered Modal Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          {/* Backdrop click to close */}
          <div className="fixed inset-0" onClick={() => setIsOpen(false)} />

          <div className="relative w-full max-w-lg max-h-[85vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-10 animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-3.5 sm:p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold text-xs sm:text-sm tracking-wide">Peringatan Rute & Notifikasi</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className="text-slate-400 hover:text-white p-1 rounded transition-colors cursor-pointer"
                  title={soundEnabled ? 'Suara Aktif' : 'Suara Dimatikan'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-slate-400 hover:text-white p-1 rounded transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Simulation Bar (Point 13 testability) */}
            <div className="p-2.5 bg-amber-50 border-b border-amber-200 text-amber-950 text-[11px] shrink-0">
              <p className="font-semibold mb-1 flex items-center gap-1">
                <span>Uji Simulasi Push Notifikasi Otomatis:</span>
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => handleSimulateAlert('traffic')}
                  className="px-2 py-0.5 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded font-semibold text-[10px] cursor-pointer transition-colors"
                >
                  + Macet Tol (+20m)
                </button>
                <button
                  onClick={() => handleSimulateAlert('weather')}
                  className="px-2 py-0.5 bg-blue-100 hover:bg-blue-200 text-blue-900 rounded font-semibold text-[10px] cursor-pointer transition-colors"
                >
                  + Cuaca Hujan
                </button>
                <button
                  onClick={() => handleSimulateAlert('breakdown')}
                  className="px-2 py-0.5 bg-red-100 hover:bg-red-200 text-red-900 rounded font-semibold text-[10px] cursor-pointer transition-colors"
                >
                  + Pengalihan Rute
                </button>
              </div>
            </div>

            {/* Alerts List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 min-h-0">
              {alerts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Tidak ada gangguan rute. Pengiriman berjalan lancar tanpa hambatan.
                </div>
              ) : (
                alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-3.5 transition-colors ${
                      !alert.acknowledged ? 'bg-amber-50/40' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        {alert.severity === 'urgent' ? (
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        ) : alert.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">{alert.title}</h4>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                            {alert.message}
                          </p>
                          <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400 font-mono">
                            <span>{alert.timestamp}</span>
                            <span>·</span>
                            <span className="text-slate-700 font-bold">{alert.plateNumber}</span>
                            {alert.delayMinutes > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-amber-700 font-bold bg-amber-100 px-1 rounded">
                                  +{alert.delayMinutes} Menit
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {!alert.acknowledged ? (
                        <button
                          onClick={() => onAcknowledge(alert.id)}
                          className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-semibold shrink-0 cursor-pointer flex items-center gap-0.5"
                          title="Tandai Sudah Dibaca"
                        >
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>OK</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 shrink-0">Dibaca</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
