import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import { MapPin, Navigation, ArrowLeft, Eye, Clock, CheckCircle2, AlertTriangle, Truck } from 'lucide-react';
import { formatDurationHHMM, computeDurationFromDepo } from '../utils/formatDuration';

interface MapViewProps {
  trip: DeliveryTrip;
  onBack: () => void;
  onSelectDealer: (dealer: DealerStop) => void;
}

export const MapView: React.FC<MapViewProps> = ({ trip, onBack, onSelectDealer }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const [selectedStop, setSelectedStop] = useState<DealerStop | null>(null);
  const [isTrafficSimulated, setIsTrafficSimulated] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Destroy existing instance if any
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    // Default center between Sunter and Karawang
    const defaultCenter: [number, number] = [-6.23, 107.08];
    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 11,
      zoomControl: false,
    });

    mapInstanceRef.current = map;

    // Add standard OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> kontributor',
      maxZoom: 18,
    }).addTo(map);

    // Zoom control in top-right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Collect all coordinates for polyline and fitBounds
    const allCoords: [number, number][] = [
      trip.originDepo.coordinates,
      ...trip.stops.map((s) => s.coordinates),
    ];

    // Create polyline route with styling
    const routeLine = L.polyline(allCoords, {
      color: '#2563EB',
      weight: 5,
      opacity: 0.85,
      dashArray: isTrafficSimulated ? '8, 8' : undefined,
    }).addTo(map);

    // 1. Depo Marker
    const depoIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div class="relative flex items-center justify-center">
          <div class="w-10 h-10 rounded-full bg-slate-900 border-2 border-white shadow-lg flex items-center justify-center text-white font-bold text-xs">
            🏢
          </div>
          <div class="absolute -bottom-6 bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow whitespace-nowrap">
            Depo Sunter
          </div>
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    const depoMarker = L.marker(trip.originDepo.coordinates, { icon: depoIcon }).addTo(map);
    depoMarker.bindPopup(`
      <div style="font-family: inherit; font-size: 13px; line-height: 1.4; padding: 4px;">
        <p style="font-weight: 700; color: #0F172A; margin: 0 0 4px 0;">🏢 ${trip.originDepo.name}</p>
        <p style="color: #64748B; font-size: 11px; margin: 0 0 6px 0;">${trip.originDepo.address}</p>
        <div style="background: #F1F5F9; padding: 6px 8px; border-radius: 4px; font-size: 11px;">
          <span>Waktu Berangkat: <strong>${trip.originDepo.departureTime}</strong></span>
        </div>
      </div>
    `);

    // 2. Dealer Markers with dynamic colors based on confirmed status
    trip.stops.forEach((stop, idx) => {
      let markerBg = 'bg-slate-400';
      let iconSymbol = `${idx + 1}`;
      let statusLabel = 'Menunggu';

      if (stop.status === 'completed') {
        markerBg = 'bg-emerald-600';
        iconSymbol = '✓';
        statusLabel = 'Selesai';
      } else if (stop.status === 'arrived' || stop.status === 'in_transit') {
        markerBg = 'bg-blue-600 ring-4 ring-blue-300 animate-pulse';
        iconSymbol = `${idx + 1}`;
        statusLabel = 'Intransit';
      }

      const isLastStop = idx === trip.stops.length - 1;

      const dealerIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: `
          <div class="relative flex items-center justify-center cursor-pointer">
            <div class="w-10 h-10 rounded-full ${markerBg} border-2 border-white shadow-xl flex items-center justify-center text-white font-bold text-sm transition-transform hover:scale-110">
              ${iconSymbol}
            </div>
            <div class="absolute -bottom-6 bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow whitespace-nowrap">
              ${stop.dealerCode} ${isLastStop ? '🏁' : ''}
            </div>
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });

      const dealerMarker = L.marker(stop.coordinates, { icon: dealerIcon }).addTo(map);

      dealerMarker.on('click', () => {
        setSelectedStop(stop);
      });

      dealerMarker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; line-height: 1.4; padding: 4px; min-width: 180px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
            <span style="font-size: 11px; font-weight: 700; color: #2563EB;">Titik ${idx + 1} ${isLastStop ? '(Titik Terakhir)' : ''}</span>
            <span style="font-size: 10px; color: ${stop.status === 'completed' ? '#16A34A' : '#D97706'}; font-weight: 600;">${statusLabel}</span>
          </div>
          <p style="font-weight: 700; color: #0F172A; margin: 0 0 2px 0;">${stop.dealerName}</p>
          <p style="color: #64748B; font-size: 11px; margin: 0 0 6px 0;">${stop.dealerAddress}</p>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; padding: 6px 8px; border-radius: 4px; font-size: 11px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
              <span style="color: #64748B;">Surat Jalan:</span>
              <span style="font-family: monospace; font-weight: 600;">${stop.suratJalanNo}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
              <span style="color: #64748B;">Muatan:</span>
              <span style="font-weight: 700; color: #0F172A;">${stop.qtyUnit} Unit Motor</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748B;">Waktu Tempuh:</span>
              <span style="font-weight: 600;">${computeDurationFromDepo(trip.originDepo.departureTime, stop.actionTime, stop.travelDurationFromDepo)}</span>
            </div>
          </div>
        </div>
      `);
    });

    // 3. Live Truck Position Marker (between Dealer 1 and Dealer 2, or at current location)
    const truckCoords: [number, number] = [-6.295, 107.11]; // Near Cikarang exit
    const truckIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div class="relative flex items-center justify-center">
          <div class="w-12 h-12 rounded-full bg-red-600 border-3 border-white shadow-2xl flex items-center justify-center text-white animate-bounce">
            <span style="font-size: 18px;">🚚</span>
          </div>
          <div class="absolute -top-7 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap">
            ${trip.vehiclePlate} (Live GPS)
          </div>
        </div>
      `,
      iconSize: [48, 48],
      iconAnchor: [24, 24],
    });

    const truckMarker = L.marker(truckCoords, { icon: truckIcon }).addTo(map);
    truckMarker.bindPopup(`
      <div style="font-family: inherit; font-size: 13px; line-height: 1.4; padding: 4px;">
        <p style="font-weight: 700; color: #DC2626; margin: 0 0 2px 0;">Posisi Armada Truk Saat Ini</p>
        <p style="font-size: 12px; font-weight: 600; margin: 0 0 4px 0;">${trip.vehiclePlate} · ${trip.driverName}</p>
        <div style="font-size: 11px; color: #475569; background: #FEF2F2; padding: 6px 8px; border-radius: 4px;">
          <span>Kecepatan: <strong>44 km/jam</strong></span><br/>
          <span>Lokasi: Tol Jakarta-Cikampek KM 34</span><br/>
          <span>Tujuan Berikutnya: <strong>${trip.stops[1]?.dealerName || 'Dealer'}</strong></span>
        </div>
      </div>
    `);

    // Fit bounds so entire corridor is visible
    map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [trip, isTrafficSimulated]);

  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      const allCoords: [number, number][] = [
        trip.originDepo.coordinates,
        ...trip.stops.map((s) => s.coordinates),
      ];
      const bounds = L.latLngBounds(allCoords);
      mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-4.5rem)] flex flex-col md:flex-row overflow-hidden bg-slate-900">
      {/* Top Floating Control Bar */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3.5 py-2 bg-white/95 backdrop-blur shadow-md rounded-lg text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 bg-slate-900/90 text-white rounded-lg text-xs font-medium shadow-md border border-slate-700">
            <Truck className="w-3.5 h-3.5 text-red-400" />
            <span className="font-mono font-bold text-red-300">{trip.vehiclePlate}</span>
            <span className="text-slate-400">·</span>
            <span>{trip.driverName}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={() => setIsTrafficSimulated((prev) => !prev)}
            className={`px-3 py-2 rounded-lg text-xs font-medium shadow-md transition-colors cursor-pointer border ${
              isTrafficSimulated
                ? 'bg-amber-500 text-slate-950 font-semibold border-amber-600'
                : 'bg-white/95 text-slate-700 hover:bg-slate-100 border-slate-200'
            }`}
          >
            {isTrafficSimulated ? '🚦 Layer Arus Padat Aktif' : '🚦 Simulasi Kepadatan Tol'}
          </button>
          <button
            onClick={handleRecenter}
            className="flex items-center gap-1.5 px-3 py-2 bg-white/95 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-medium shadow-md border border-slate-200 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-red-600" />
            <span className="hidden sm:inline">Pusatkan Rute</span>
          </button>
        </div>
      </div>

      {/* Main Leaflet Map Viewport */}
      <div className="relative flex-1 w-full h-full">
        <div ref={mapContainerRef} className="w-full h-full z-0" />
      </div>

      {/* Side Legend & Route Timeline Panel */}
      <div className="w-full md:w-96 bg-white border-t md:border-t-0 md:border-l border-slate-200 z-[1000] flex flex-col max-h-[45vh] md:max-h-full overflow-y-auto shadow-xl">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Rute & Titik Serah Terima</h2>
            <span className="text-xs font-mono font-semibold text-slate-600">
              Total {trip.stops.length} Dealer
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Warna penanda di peta otomatis terbarukan sesuai konfirmasi serah terima.
          </p>

          {/* Color Legend */}
          <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-200 text-[11px] text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-slate-900 inline-block" />
              <span>Depo Asal</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" />
              <span>Selesai</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" />
              <span>Intransit</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-slate-400 inline-block" />
              <span>Menunggu</span>
            </div>
          </div>
        </div>

        {/* List of Stops with Quick Click to inspect and jump */}
        <div className="p-3 space-y-2.5 flex-1">
          {/* Origin Depo Item */}
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  🏢
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">{trip.originDepo.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{trip.originDepo.address}</p>
                  <p className="text-[11px] font-mono text-slate-600 mt-1">
                    Berangkat: <span className="font-semibold text-slate-900">{trip.originDepo.departureTime}</span>
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-700 bg-slate-200/80 px-2 py-0.5 rounded">
                Berangkat
              </span>
            </div>
          </div>

          {/* Dealer Stops */}
          {trip.stops.map((stop, index) => {
            const isCompleted = stop.status === 'completed';
            const isArrived = stop.status === 'arrived';
            const isLast = index === trip.stops.length - 1;

            return (
              <div
                key={stop.id}
                onClick={() => setSelectedStop(stop)}
                className={`p-3 rounded-lg border transition-all cursor-pointer ${
                  selectedStop?.id === stop.id
                    ? 'border-red-500 ring-2 ring-red-100 bg-red-50/40'
                    : isCompleted
                    ? 'border-emerald-200 bg-emerald-50/20 hover:border-emerald-300'
                    : isArrived
                    ? 'border-blue-300 bg-blue-50/30 hover:border-blue-400'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center text-white shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-600'
                          : isArrived
                          ? 'bg-blue-600'
                          : 'bg-slate-400'
                      }`}
                    >
                      {isCompleted ? '✓' : index + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-900">{stop.dealerName}</p>
                        {isLast && (
                          <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                            Titik Akhir
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{stop.dealerAddress}</p>
                      
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] text-slate-600">
                        <span className="font-mono">
                          DO: <strong className="text-slate-800">{stop.suratJalanNo}</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Muatan: <strong className="text-slate-900">{stop.qtyUnit} Unit</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>Waktu Tempuh: {computeDurationFromDepo(trip.originDepo.departureTime, stop.actionTime, stop.travelDurationFromDepo)}</span>
                        {stop.actionTime && (
                          <>
                            <span>·</span>
                            <span className="text-slate-700 font-medium">Jam: {stop.actionTime}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-100 text-emerald-800'
                        : isArrived
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isCompleted ? 'Selesai' : isArrived ? 'Intransit' : 'Menunggu'}
                  </span>
                </div>

                {/* Action button to open full dealer detail */}
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    {isCompleted ? 'Selesai' : 'Buka detail unit'}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDealer(stop);
                    }}
                    className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Buka Detail Unit</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
