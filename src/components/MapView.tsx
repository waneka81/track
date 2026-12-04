import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import { Navigation, ArrowLeft, Eye, Clock, Truck } from 'lucide-react';
import { computeDurationFromDepo } from '../utils/formatDuration';
import { extractCityFromAddress } from '../data/warehouses';

interface MapViewProps {
  trip: DeliveryTrip;
  isPublicMode?: boolean;
  onBack: () => void;
  onSelectDealer: (dealer: DealerStop) => void;
}

export const MapView: React.FC<MapViewProps> = ({
  trip,
  isPublicMode = false,
  onBack,
  onSelectDealer,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const routeCoordsRef = useRef<[number, number][]>([]);
  const [selectedStop, setSelectedStop] = useState<DealerStop | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const defaultCenter: [number, number] = trip.originDepo.coordinates;
    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 10,
      zoomControl: false,
    });

    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> kontributor',
      maxZoom: 18,
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    const routeGroup = L.layerGroup().addTo(map);
    routeLayerRef.current = routeGroup;

    const depoIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div class="relative flex items-center justify-center">
          <div class="w-10 h-10 rounded-full bg-slate-900 border-2 border-white shadow-lg flex items-center justify-center text-white font-bold text-xs">
            🏢
          </div>
          <div class="absolute -bottom-6 bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow whitespace-nowrap">
            ${trip.originDepo.name}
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

    const controller = new AbortController();

    if (trip.stops.length > 0) {
      const allCoords: [number, number][] = [
        trip.originDepo.coordinates,
        ...trip.stops.map((s) => s.coordinates),
      ];
      routeCoordsRef.current = allCoords;

      // Temporary lightweight dashed guide while road geometry loads
      const fallbackLine = L.polyline(allCoords, {
        color: '#2563EB',
        weight: 4,
        opacity: 0.45,
        dashArray: '6, 8',
      }).addTo(routeGroup);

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
          <div style="font-family: inherit; font-size: 12px; line-height: 1.35; padding: 3px; min-width: 175px;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 3px;">
              <span style="font-size: 10px; font-weight: 700; color: #2563EB;">Titik ${idx + 1} ${isLastStop ? '(Akhir)' : ''}</span>
              <span style="font-size: 10px; color: ${stop.status === 'completed' ? '#16A34A' : '#D97706'}; font-weight: 600;">${statusLabel}</span>
            </div>
            <p style="font-weight: 700; color: #0F172A; margin: 0 0 2px 0;">${stop.dealerName}</p>
            <p style="color: #64748B; font-size: 10px; margin: 0 0 5px 0;">${stop.dealerAddress}</p>
            <div style="background: #F8FAFC; border: 1px solid #E2E8F0; padding: 5px 7px; border-radius: 4px; font-size: 10px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
                <span style="color: #64748B;">SJ:</span>
                <span style="font-family: monospace; font-weight: 600;">${stop.suratJalanNo}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
                <span style="color: #64748B;">Muatan:</span>
                <span style="font-weight: 700; color: #0F172A;">${stop.qtyUnit} Unit</span>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span style="color: #64748B;">Waktu Tempuh:</span>
                <span style="font-weight: 600;">${
                  stop.status === 'completed' || !!stop.confirmation
                    ? computeDurationFromDepo(
                        trip.originDepo.departureTime,
                        stop.confirmation?.confirmedTime || stop.actionTime,
                        stop.travelDurationFromDepo
                      )
                    : '-'
                }</span>
              </div>
            </div>
          </div>
        `);
      });

      const activeStop =
        trip.stops.find((s) => s.status === 'arrived' || s.status === 'in_transit') ||
        trip.stops[0];
      const initialTruckCoords: [number, number] = [
        Number(((trip.originDepo.coordinates[0] + activeStop.coordinates[0]) / 2).toFixed(4)),
        Number(((trip.originDepo.coordinates[1] + activeStop.coordinates[1]) / 2).toFixed(4)),
      ];

      const truckIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: `
          <div class="relative flex items-center justify-center">
            <div class="w-12 h-12 rounded-full bg-red-600 border-3 border-white shadow-2xl flex items-center justify-center text-white">
              <span style="font-size: 18px;">🚚</span>
            </div>
            <div class="absolute -top-7 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap">
              ${trip.vehiclePlate}
            </div>
          </div>
        `,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
      });

      const truckMarker = L.marker(initialTruckCoords, { icon: truckIcon }).addTo(map);
      truckMarker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; line-height: 1.4; padding: 4px;">
          <p style="font-weight: 700; color: #DC2626; margin: 0 0 2px 0;">Armada Pengiriman</p>
          <p style="font-size: 12px; font-weight: 600; margin: 0 0 4px 0;">${trip.vehiclePlate} · ${trip.driverName}</p>
          <div style="font-size: 11px; color: #475569; background: #FEF2F2; padding: 6px 8px; border-radius: 4px;">
            <span>Asal: <strong>${trip.originDepo.name}</strong></span><br/>
            <span>Tujuan Berikutnya: <strong>${activeStop?.dealerName || 'Dealer'}</strong></span>
          </div>
        </div>
      `);

      map.fitBounds(fallbackLine.getBounds(), { padding: [50, 50] });

      // Fetch real road-following route geometry from OSRM
      const dedupedWaypoints = allCoords.filter((pt, i) => {
        if (i === 0) return true;
        const prev = allCoords[i - 1];
        return Math.abs(pt[0] - prev[0]) > 0.0001 || Math.abs(pt[1] - prev[1]) > 0.0001;
      });

      if (dedupedWaypoints.length >= 2) {
        const osrmCoordStr = dedupedWaypoints
          .map(([lat, lng]) => `${lng},${lat}`)
          .join(';');
        const timeoutId = window.setTimeout(() => controller.abort(), 7000);

        fetch(
          `https://router.project-osrm.org/route/v1/driving/${osrmCoordStr}?overview=full&geometries=geojson`,
          { signal: controller.signal }
        )
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            window.clearTimeout(timeoutId);
            if (controller.signal.aborted || !mapInstanceRef.current || !routeLayerRef.current) {
              return;
            }
            const rawCoords: [number, number][] | undefined =
              data?.routes?.[0]?.geometry?.coordinates;
            if (Array.isArray(rawCoords) && rawCoords.length >= 2) {
              const roadLatLngs: [number, number][] = rawCoords.map(([lng, lat]) => [lat, lng]);
              routeCoordsRef.current = roadLatLngs;
              routeLayerRef.current.clearLayers();

              // Subtle white casing underneath for crisp road contrast
              L.polyline(roadLatLngs, {
                color: '#FFFFFF',
                weight: 7,
                opacity: 0.85,
                lineCap: 'round',
                lineJoin: 'round',
              }).addTo(routeLayerRef.current);

              const roadLine = L.polyline(roadLatLngs, {
                color: '#2563EB',
                weight: 4.5,
                opacity: 0.92,
                lineCap: 'round',
                lineJoin: 'round',
              }).addTo(routeLayerRef.current);

              // Snap truck marker onto the nearest road coordinate along the active leg midpoint
              let bestPoint = roadLatLngs[Math.floor(roadLatLngs.length / 2)];
              let bestDist = Infinity;
              for (const pt of roadLatLngs) {
                const d =
                  Math.pow(pt[0] - initialTruckCoords[0], 2) +
                  Math.pow(pt[1] - initialTruckCoords[1], 2);
                if (d < bestDist) {
                  bestDist = d;
                  bestPoint = pt;
                }
              }
              truckMarker.setLatLng(bestPoint);
              mapInstanceRef.current.fitBounds(roadLine.getBounds(), { padding: [50, 50] });
            }
          })
          .catch(() => {
            window.clearTimeout(timeoutId);
          });
      }
    }

    return () => {
      controller.abort();
      map.remove();
      mapInstanceRef.current = null;
      routeLayerRef.current = null;
    };
  }, [trip]);

  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      const coords =
        routeCoordsRef.current.length > 1
          ? routeCoordsRef.current
          : [trip.originDepo.coordinates, ...trip.stops.map((s) => s.coordinates)];
      if (coords.length > 1) {
        const bounds = L.latLngBounds(coords);
        mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
      } else {
        mapInstanceRef.current.setView(trip.originDepo.coordinates, 11);
      }
    }
  };

  return (
    <div className="relative w-full max-w-[1600px] mx-auto flex-1 min-h-0 h-full flex flex-col md:flex-row overflow-hidden bg-slate-900">
      {/* Top Floating Control Bar */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3.5 py-2 bg-white/95 backdrop-blur shadow-md rounded-lg text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isPublicMode ? 'Kembali ke Lacak' : 'Kembali ke Dashboard'}</span>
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
      <div className="w-full md:w-96 bg-white/95 backdrop-blur-md border-t md:border-t-0 md:border-l border-slate-200 z-[1000] flex flex-col max-h-[45vh] md:max-h-full overflow-hidden shadow-xl">
        <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-slate-200 bg-slate-50/90 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900">Rute & Titik Serah Terima</h2>
            <span className="text-xs font-mono font-semibold text-slate-600 shrink-0">
              Total {trip.stops.length} Dealer
            </span>
          </div>

          {/* Color Legend — Single Compact Row */}
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-2 border-t border-slate-200/80 text-[10px] sm:text-[11px] text-slate-600 whitespace-nowrap overflow-x-auto scrollbar-none">
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-slate-900 inline-block shrink-0" />
              <span>Gudang Asal</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block shrink-0" />
              <span>Selesai</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-blue-600 inline-block shrink-0" />
              <span>Intransit</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-slate-400 inline-block shrink-0" />
              <span>Menunggu</span>
            </div>
          </div>
        </div>

        {/* List of Stops Compact */}
        <div className="p-2 pb-3 space-y-1.5 flex-1 min-h-0 overflow-y-auto">
          <div className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-4 h-4 rounded-full bg-slate-900 text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                  🏢
                </span>
                <p className="font-bold text-slate-900 truncate">{trip.originDepo.name}</p>
              </div>
              <span className="font-mono text-[10px] text-slate-600 shrink-0 whitespace-nowrap">
                Berangkat: <strong className="text-slate-900">{trip.originDepo.departureTime}</strong>
              </span>
            </div>
          </div>

          {trip.stops.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Belum ada titik dealer dari Google Sheet untuk gudang ini.
            </div>
          ) : (
            trip.stops.map((stop, index) => {
              const isCompleted = stop.status === 'completed';
              const isArrived = stop.status === 'arrived' || stop.status === 'in_transit';
              const isHandedOver = isCompleted || !!stop.confirmation;
              const cityName = extractCityFromAddress(stop.dealerAddress, stop.dealerCity);
              const jamText = isHandedOver
                ? (stop.confirmation?.confirmedTime || stop.actionTime || '').trim()
                : '';
              const durationText = isHandedOver
                ? computeDurationFromDepo(
                    trip.originDepo.departureTime,
                    stop.confirmation?.confirmedTime || stop.actionTime,
                    stop.travelDurationFromDepo
                  )
                : '';

              return (
                <div
                  key={stop.id}
                  onClick={() => setSelectedStop(stop)}
                  className={`p-2 rounded-lg border transition-all cursor-pointer ${
                    selectedStop?.id === stop.id
                      ? 'border-red-500 ring-1 ring-red-200 bg-red-50/40'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/20 hover:border-emerald-300'
                      : isArrived
                      ? 'border-blue-300 bg-blue-50/30 hover:border-blue-400'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {/* Baris 1: No Dealer (50% lebih kecil) + Nama Dealer + Nama Kota sejajar + Status/Detail */}
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <span
                        className={`w-3.5 h-3.5 rounded-full text-[9px] font-bold flex items-center justify-center text-white shrink-0 ${
                          isCompleted
                            ? 'bg-emerald-600'
                            : isArrived
                            ? 'bg-blue-600'
                            : 'bg-slate-400'
                        }`}
                      >
                        {isCompleted ? '✓' : index + 1}
                      </span>
                      <span className="text-[11px] font-bold text-slate-900 truncate">
                        {stop.dealerName}
                      </span>
                      {cityName && (
                        <span className="text-[10px] font-medium text-slate-500 shrink-0 whitespace-nowrap max-w-[85px] truncate">
                          · {cityName}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-800'
                            : isArrived
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isCompleted ? 'Selesai' : isArrived ? 'Intransit' : 'Menunggu'}
                      </span>
                      {!isPublicMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDealer(stop);
                          }}
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-red-600 hover:text-red-800 px-1 py-0.5 rounded hover:bg-red-50 cursor-pointer whitespace-nowrap"
                          title="Buka Detail Unit"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Detail</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Baris 2: SJ (kiri) dan Muatan (kanan) sejajar 1 baris */}
                  <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-slate-600 whitespace-nowrap">
                    <span className="font-mono truncate">
                      SJ: <strong className="text-slate-800">{stop.suratJalanNo}</strong>
                    </span>
                    <span className="shrink-0">
                      Muatan: <strong className="text-slate-900">{stop.qtyUnit} Unit</strong>
                    </span>
                  </div>

                  {/* Baris paling bawah: Jam (kiri) dan Waktu Tempuh (kanan) — terisi hanya jika sudah serah terima */}
                  <div className="flex items-center justify-between gap-2 mt-1 pt-1 border-t border-slate-100 text-[10px] text-slate-500 whitespace-nowrap">
                    <span className="font-mono truncate">
                      Jam: <strong className="text-slate-800">{jamText}</strong>
                    </span>
                    <span className="font-mono shrink-0">
                      Waktu Tempuh: <strong className="text-slate-800">{durationText}</strong>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
