import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DeliveryTrip, DealerStop } from '../types/logistics';
import { Navigation, ArrowLeft, Eye, Truck, Layers } from 'lucide-react';
import { computeDurationFromDepo } from '../utils/formatDuration';
import { extractCityFromAddress } from '../data/warehouses';

interface MapViewProps {
  trip: DeliveryTrip;
  isPublicMode?: boolean;
  onBack: () => void;
  onSelectDealer: (dealer: DealerStop) => void;
}

type TileMode = 'osm' | 'satellite';

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function computeTruckTransform(from: [number, number], to: [number, number]): string {
  const dLng = to[1] - from[1];
  return dLng < 0 ? 'scaleX(-1)' : 'scaleX(1)';
}

function buildFlatTruckIcon(plate: string, from: [number, number], to: [number, number]): L.DivIcon {
  const transformCss = computeTruckTransform(from, to);
  return L.divIcon({
    className: 'custom-leaflet-marker',
    iconSize: [120, 56],
    iconAnchor: [60, 38],
    popupAnchor: [0, -30],
    html: `
      <div class="flex flex-col items-center cursor-pointer pointer-events-auto">
        <div class="bg-slate-900/95 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-md shadow-md border border-white/60 whitespace-nowrap mb-0.5">
          ${escapeHtml(plate)}
        </div>
        <svg width="38" height="24" viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="transform: ${transformCss}; filter: drop-shadow(0 0 1.5px rgba(255,255,255,0.95)) drop-shadow(0 2px 4px rgba(15,23,42,0.35));">
          <path fill-rule="evenodd" clip-rule="evenodd" d="M2 4C2 2.89543 2.89543 2 4 2H22C23.1046 2 24 2.89543 24 4V17H2V4ZM25.5 6.5H30.6C31.5 6.5 32.3 7.0 32.7 7.8L35.6 13.0C35.9 13.5 36 14.1 36 14.7V17H25.5V6.5ZM27.5 8.5V12.5H33.1L31.1 8.9C30.9 8.6 30.6 8.5 30.2 8.5H27.5Z" fill="#B91C24"/>
          <rect x="2" y="17.5" width="34" height="2" rx="1" fill="#B91C24"/>
          <circle cx="9" cy="20" r="3.2" fill="#B91C24"/>
          <circle cx="29.5" cy="20" r="3.2" fill="#B91C24"/>
        </svg>
      </div>
    `,
  });
}

export const MapView: React.FC<MapViewProps> = ({
  trip,
  isPublicMode = false,
  onBack,
  onSelectDealer,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const satLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const stopMarkersMapRef = useRef<Record<string, L.Marker>>({});
  const routeBoundsRef = useRef<L.LatLngBounds | null>(null);

  const [selectedStop, setSelectedStop] = useState<DealerStop | null>(null);
  const [tileMode, setTileMode] = useState<TileMode>('osm');

  const activeStop = useMemo(
    () =>
      trip.stops.find((s) => s.status === 'arrived' || s.status === 'in_transit') ||
      trip.stops[0],
    [trip.stops]
  );

  // Initialize Leaflet Map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: trip.originDepo.coordinates,
      zoom: 10,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    const satLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{x}/{y}',
      {
        attribution: '&copy; Esri, Maxar, Earthstar Geographics',
        maxZoom: 19,
      }
    );

    osmLayer.addTo(map);

    const routeGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    osmLayerRef.current = osmLayer;
    satLayerRef.current = satLayer;
    routeLayerRef.current = routeGroup;
    markersLayerRef.current = markersGroup;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      osmLayerRef.current = null;
      satLayerRef.current = null;
      routeLayerRef.current = null;
      markersLayerRef.current = null;
      stopMarkersMapRef.current = {};
      routeBoundsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between OpenStreetMap standard and free Satellite imagery
  useEffect(() => {
    const map = mapInstanceRef.current;
    const osm = osmLayerRef.current;
    const sat = satLayerRef.current;
    if (!map || !osm || !sat) return;

    if (tileMode === 'satellite') {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(osm)) osm.addTo(map);
    }
  }, [tileMode]);

  // Reset selected stop when switching trips
  useEffect(() => {
    setSelectedStop(null);
  }, [trip.id]);

  // Render markers and OSRM road route whenever trip changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeGroup = routeLayerRef.current;
    const markersGroup = markersLayerRef.current;
    if (!map || !routeGroup || !markersGroup) return;

    routeGroup.clearLayers();
    markersGroup.clearLayers();
    stopMarkersMapRef.current = {};

    const abortController = new AbortController();

    // 1. Depot Origin Marker (Flat single-color warehouse icon)
    const depoIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      iconSize: [140, 52],
      iconAnchor: [70, 16],
      popupAnchor: [0, -14],
      html: `
        <div class="flex flex-col items-center pointer-events-auto cursor-pointer">
          <svg width="30" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 0 1.5px rgba(255,255,255,0.95)) drop-shadow(0 2px 4px rgba(15,23,42,0.35));">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2L2 8.2V21C2 21.5523 2.44772 22 3 22H7V13H17V22H21C21.5523 22 22 21.5523 22 21V8.2L12 2ZM9 15V17H15V15H9ZM9 19V22H15V19H9Z" fill="#0F172A"/>
          </svg>
          <div class="mt-0.5 bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow whitespace-nowrap">
            ${escapeHtml(trip.originDepo.name)}
          </div>
        </div>
      `,
    });

    const depoMarker = L.marker(trip.originDepo.coordinates, {
      icon: depoIcon,
      zIndexOffset: 200,
    }).bindPopup(`
      <div class="text-xs leading-snug space-y-1.5 text-slate-900 min-w-[180px]">
        <p class="font-bold text-slate-900">${escapeHtml(trip.originDepo.name)}</p>
        <p class="text-slate-600 text-[11px]">${escapeHtml(trip.originDepo.address)}</p>
        <div class="bg-slate-100 px-2 py-1 rounded text-[11px]">
          Departed: <strong>${escapeHtml(trip.originDepo.departureTime)}</strong>
        </div>
      </div>
    `);
    depoMarker.addTo(markersGroup);

    // 2. Dealer Stop Markers (Original numbered/check circle markers)
    trip.stops.forEach((stop, index) => {
      const isLastStop = index === trip.stops.length - 1;
      let markerBg = 'bg-slate-500';
      let iconSymbol = `${index + 1}`;
      let statusLabel = 'Waiting';
      let statusClass = 'text-amber-700';

      if (stop.status === 'completed') {
        markerBg = 'bg-emerald-600';
        iconSymbol = '✓';
        statusLabel = 'Selesai';
        statusClass = 'text-emerald-700';
      } else if (stop.status === 'arrived' || stop.status === 'in_transit') {
        markerBg = 'bg-blue-600 ring-4 ring-blue-300 animate-pulse';
        iconSymbol = `${index + 1}`;
        statusLabel = 'Intransit';
      }

      const durationStr =
        stop.status === 'completed' || !!stop.confirmation
          ? computeDurationFromDepo(
              trip.originDepo.departureTime,
              stop.confirmation?.confirmedTime || stop.actionTime,
              stop.travelDurationFromDepo
            )
          : '-';

      const stopIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        iconSize: [110, 58],
        iconAnchor: [55, 18],
        popupAnchor: [0, -16],
        html: `
          <div class="flex flex-col items-center cursor-pointer pointer-events-auto">
            <div class="w-9 h-9 rounded-full ${markerBg} border-2 border-white shadow-xl flex items-center justify-center text-white font-bold text-xs">
              ${escapeHtml(iconSymbol)}
            </div>
            <div class="mt-1 bg-slate-900/90 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow whitespace-nowrap">
              ${escapeHtml(stop.dealerCode)} ${isLastStop ? '🏁' : ''}
            </div>
          </div>
        `,
      });

      const stopMarker = L.marker(stop.coordinates, {
        icon: stopIcon,
        zIndexOffset: 150,
      }).bindPopup(`
        <div class="text-xs leading-snug min-w-[175px] text-slate-900">
          <div class="flex items-center justify-between gap-2 mb-1">
            <span class="text-[11px] font-bold text-blue-600">
              Titik ${index + 1} ${isLastStop ? '(Akhir)' : ''}
            </span>
            <span class="text-[11px] font-semibold ${statusClass}">
              ${escapeHtml(statusLabel)}
            </span>
          </div>
          <p class="font-bold text-slate-900 mb-0.5">${escapeHtml(stop.dealerName)}</p>
          <p class="text-slate-500 text-[11px] mb-1.5">${escapeHtml(stop.dealerAddress)}</p>
          <div class="bg-slate-50 border border-slate-200 p-1.5 rounded text-[11px] space-y-0.5">
            <div class="flex justify-between gap-2">
              <span class="text-slate-500">SJ:</span>
              <span class="font-mono font-semibold">${escapeHtml(stop.suratJalanNo)}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-slate-500">Muatan:</span>
              <span class="font-bold text-slate-900">${escapeHtml(stop.qtyUnit)} Unit</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-slate-500">Waktu Tempuh:</span>
              <span class="font-semibold">${escapeHtml(durationStr)}</span>
            </div>
          </div>
        </div>
      `);

      stopMarker.on('click', () => {
        setSelectedStop(stop);
      });

      stopMarker.addTo(markersGroup);
      stopMarkersMapRef.current[stop.id] = stopMarker;
    });

    // 3. Initial Truck Marker (Flat single-color truck oriented away from warehouse toward dealer)
    const initialTruckPos: [number, number] = activeStop
      ? [
          Number(
            ((trip.originDepo.coordinates[0] + activeStop.coordinates[0]) / 2).toFixed(5)
          ),
          Number(
            ((trip.originDepo.coordinates[1] + activeStop.coordinates[1]) / 2).toFixed(5)
          ),
        ]
      : trip.originDepo.coordinates;

    let truckMarker: L.Marker | null = null;
    if (trip.stops.length > 0) {
      const targetCoords = activeStop?.coordinates || trip.stops[0].coordinates;
      const truckIcon = buildFlatTruckIcon(
        trip.vehiclePlate,
        trip.originDepo.coordinates,
        targetCoords
      );

      truckMarker = L.marker(initialTruckPos, {
        icon: truckIcon,
        zIndexOffset: 300,
      }).bindPopup(`
        <div class="text-xs leading-snug space-y-1.5 text-slate-900 min-w-[180px]">
          <p class="font-bold text-[#B91C24]">Armada Pengiriman</p>
          <p class="font-semibold text-slate-900">
            ${escapeHtml(trip.vehiclePlate)} · ${escapeHtml(trip.driverName)}
          </p>
          <div class="bg-red-50 text-slate-700 p-1.5 rounded text-[11px] space-y-0.5">
            <div>Asal: <strong>${escapeHtml(trip.originDepo.name)}</strong></div>
            <div>Tujuan Berikutnya: <strong>${escapeHtml(activeStop?.dealerName || 'Dealer')}</strong></div>
          </div>
        </div>
      `);
      truckMarker.addTo(markersGroup);
    }

    // 4. Route Polyline (fallback immediately + OSRM driving route)
    const rawWaypoints: [number, number][] = [
      trip.originDepo.coordinates,
      ...trip.stops.map((s) => s.coordinates),
    ];
    const dedupedWaypoints = rawWaypoints.filter((pt, idx) => {
      if (idx === 0) return true;
      const prev = rawWaypoints[idx - 1];
      return Math.abs(pt[0] - prev[0]) > 0.0001 || Math.abs(pt[1] - prev[1]) > 0.0001;
    });

    if (dedupedWaypoints.length < 2) {
      routeBoundsRef.current = null;
      map.setView(trip.originDepo.coordinates, 11);
      return () => abortController.abort();
    }

    const fallbackBounds = L.latLngBounds(dedupedWaypoints);
    routeBoundsRef.current = fallbackBounds;
    map.fitBounds(fallbackBounds, { padding: [48, 48] });

    const fallbackLine = L.polyline(dedupedWaypoints, {
      color: '#2563EB',
      weight: 4,
      opacity: 0.65,
      dashArray: '6, 8',
    });
    fallbackLine.addTo(routeGroup);

    const coordsParam = dedupedWaypoints.map(([lat, lng]) => `${lng},${lat}`).join(';');
    fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`,
      { signal: abortController.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (abortController.signal.aborted) return;
        const coords: [number, number][] | undefined = data?.routes?.[0]?.geometry?.coordinates;
        if (!coords || coords.length < 2) return;

        const latLngs: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
        routeGroup.clearLayers();

        // White casing for contrast on both OSM and Satellite
        L.polyline(latLngs, {
          color: '#FFFFFF',
          weight: 8,
          opacity: 0.9,
        }).addTo(routeGroup);

        const mainPolyline = L.polyline(latLngs, {
          color: '#2563EB',
          weight: 4.5,
          opacity: 0.95,
        }).addTo(routeGroup);

        // Snap truck marker to closest road point on OSRM path & orient toward next dealer
        if (truckMarker) {
          let bestIdx = Math.floor(latLngs.length / 2);
          let bestDist = Infinity;
          for (let i = 0; i < latLngs.length; i++) {
            const pt = latLngs[i];
            const d =
              Math.pow(pt[0] - initialTruckPos[0], 2) +
              Math.pow(pt[1] - initialTruckPos[1], 2);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          const bestPt = latLngs[bestIdx];
          const dealerTarget = activeStop?.coordinates || trip.stops[0]?.coordinates || bestPt;
          truckMarker.setLatLng(bestPt);
          truckMarker.setIcon(
            buildFlatTruckIcon(
              trip.vehiclePlate,
              trip.originDepo.coordinates,
              dealerTarget
            )
          );
        }

        const roadBounds = mainPolyline.getBounds();
        routeBoundsRef.current = roadBounds;
        map.fitBounds(roadBounds, { padding: [48, 48] });
      })
      .catch(() => {
        // Keep dashed fallback polyline if OSRM is unreachable
      });

    return () => {
      abortController.abort();
    };
  }, [trip, activeStop]);

  // Pan & open popup when a stop is chosen from the right-hand list
  const focusStop = (stop: DealerStop) => {
    setSelectedStop(stop);
    const map = mapInstanceRef.current;
    if (map) {
      map.panTo(stop.coordinates, { animate: true });
    }
    const marker = stopMarkersMapRef.current[stop.id];
    if (marker) {
      marker.openPopup();
    }
  };

  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (routeBoundsRef.current) {
      map.fitBounds(routeBoundsRef.current, { padding: [48, 48] });
    } else {
      map.setView(trip.originDepo.coordinates, 11);
    }
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto flex-1 min-h-0 h-full flex flex-col md:flex-row overflow-hidden bg-slate-900">
      {/* Top Floating Control Bar */}
      <div className="absolute top-3.5 left-3.5 right-3.5 md:right-[25rem] z-[500] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onBack}
            className="flex items-center gap-2 min-h-[40px] px-3.5 py-2 bg-white/95 backdrop-blur shadow-md rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
          >
            <ArrowLeft className="w-4 h-4 text-[#B91C24]" />
            <span>{isPublicMode ? 'Kembali ke Lacak' : 'Kembali'}</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 bg-slate-900/90 text-white rounded-xl text-xs font-semibold shadow-md border border-slate-700">
            <Truck className="w-3.5 h-3.5 text-red-400" />
            <span className="font-mono font-bold text-white">{trip.vehiclePlate}</span>
            <span className="text-slate-400">·</span>
            <span>{trip.driverName}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setTileMode((prev) => (prev === 'osm' ? 'satellite' : 'osm'))}
            className="flex items-center gap-1.5 min-h-[40px] px-3 py-2 bg-white/95 text-slate-800 hover:bg-slate-100 rounded-xl text-xs font-bold shadow-md border border-slate-200 cursor-pointer"
            title="Ganti Tampilan Peta"
          >
            <Layers className="w-3.5 h-3.5 text-slate-700" />
            <span>{tileMode === 'osm' ? 'Satelit' : 'Peta'}</span>
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 bg-white/95 text-slate-800 hover:bg-slate-100 rounded-xl text-xs font-bold shadow-md border border-slate-200 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-[#B91C24]" />
            <span className="hidden sm:inline">Pusatkan Rute</span>
          </button>
        </div>
      </div>

      {/* Main OpenStreetMap / Leaflet Viewport */}
      <div className="relative flex-1 w-full h-full min-h-[280px] z-0">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Side Legend & Route Timeline Panel */}
      <div className="w-full md:w-96 bg-white/95 backdrop-blur-md border-t md:border-t-0 md:border-l border-slate-200 z-20 flex flex-col max-h-[45vh] md:max-h-full overflow-hidden shadow-xl">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/90 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Rute &amp; Titik Serah Terima
            </h2>
            <span className="text-xs font-mono font-bold text-slate-600 shrink-0">
              {trip.stops.length} Dealer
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
              <span>Waiting</span>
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
                Departed: <strong className="text-slate-900">{trip.originDepo.departureTime}</strong>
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
                  onClick={() => focusStop(stop)}
                  className={`p-2 rounded-lg border transition-all cursor-pointer ${
                    selectedStop?.id === stop.id
                      ? 'border-[#B91C24] ring-1 ring-red-200 bg-red-50/40'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/20 hover:border-emerald-300'
                      : isArrived
                      ? 'border-blue-300 bg-blue-50/30 hover:border-blue-400'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {/* Baris 1: No Dealer + Nama Dealer + Nama Kota + Status/Detail */}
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
                        {isCompleted ? 'Selesai' : isArrived ? 'Intransit' : 'Waiting'}
                      </span>
                      {!isPublicMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDealer(stop);
                          }}
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#B91C24] hover:text-red-900 px-1 py-0.5 rounded hover:bg-red-50 cursor-pointer whitespace-nowrap"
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

                  {/* Baris paling bawah: Jam (kiri) dan Waktu Tempuh (kanan) */}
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
