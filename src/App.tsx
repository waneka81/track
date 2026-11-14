/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  DeliveryTrip,
  DealerStop,
  HandoverConfirmation,
  UserRole,
  RouteAlert,
  FleetTruck,
} from './types/logistics';
import {
  INITIAL_TRIP_DATA,
  FLEET_MONITORING_DATA,
  INITIAL_ALERTS,
  DRIVER_PERFORMANCE_DATA,
} from './data/mockData';
import { HeaderNav } from './components/HeaderNav';
import { LoginModal } from './components/LoginModal';
import { DashboardView } from './components/DashboardView';
import { DealerDetailView } from './components/DealerDetailView';
import { MapView } from './components/MapView';
import { FleetMonitorView } from './components/FleetMonitorView';
import { DriverProfileView } from './components/DriverProfileView';
import { PublicTrackingView } from './components/PublicTrackingView';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { playNotificationChime } from './utils/audio';
import { formatDurationHHMM } from './utils/formatDuration';

type ActiveTab = 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public';

const STORAGE_KEY_TRIP = 'mototrack_delivery_trip_v3';
const STORAGE_KEY_AUTH = 'mototrack_auth_v1';
const STORAGE_KEY_ALERTS = 'mototrack_alerts_v1';

export default function App() {
  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    return saved ? JSON.parse(saved).isLoggedIn : false;
  });

  const [userRole, setUserRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    return saved ? JSON.parse(saved).userRole : 'driver';
  });

  const [currentUser, setCurrentUser] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    return saved ? JSON.parse(saved).currentUser : 'Agus Santoso';
  });

  // Trip Data State
  const [trip, setTrip] = useState<DeliveryTrip>(() => {
    try {
      localStorage.removeItem('mototrack_delivery_trip_v1');
      localStorage.removeItem('mototrack_delivery_trip_v2');
    } catch {}

    const saved = localStorage.getItem(STORAGE_KEY_TRIP);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.stops)) {
          parsed.stops = parsed.stops.map((s: DealerStop) => {
            if (s.id === 'stop-02') {
              return {
                ...s,
                actionTime: '15:43 WIB',
                travelDurationFromDepo: '9:13',
              };
            }
            return {
              ...s,
              travelDurationFromDepo: formatDurationHHMM(s.travelDurationFromDepo),
            };
          });
        }
        return parsed;
      } catch {
        return INITIAL_TRIP_DATA;
      }
    }
    return INITIAL_TRIP_DATA;
  });

  // Fleet and Alerts State
  const [fleet] = useState<FleetTruck[]>(FLEET_MONITORING_DATA);
  const [alerts, setAlerts] = useState<RouteAlert[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ALERTS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return INITIAL_ALERTS;
      }
    }
    return INITIAL_ALERTS;
  });

  // Navigation State
  const [currentTab, setCurrentTab] = useState<ActiveTab>('dashboard');
  const [selectedDealerId, setSelectedDealerId] = useState<string>(trip.stops[1]?.id || trip.stops[0]?.id);

  // Success Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync to LocalStorage
  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY_AUTH,
      JSON.stringify({ isLoggedIn, userRole, currentUser })
    );
  }, [isLoggedIn, userRole, currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_TRIP, JSON.stringify(trip));
  }, [trip]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_ALERTS, JSON.stringify(alerts));
  }, [alerts]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleLogin = (role: UserRole, username: string) => {
    setIsLoggedIn(true);
    setUserRole(role);
    setCurrentUser(role === 'driver' ? 'Agus Santoso' : role === 'admin' ? 'Dispatcher Logistik' : username);
    if (role === 'public') {
      setCurrentTab('public');
    } else {
      setCurrentTab('dashboard');
    }
    showToast(`Selamat datang, ${role === 'driver' ? 'Agus Santoso (Driver)' : 'Dispatcher Logistik'}!`);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUserRole('driver');
    setCurrentTab('dashboard');
    localStorage.removeItem(STORAGE_KEY_AUTH);
  };

  const handleSelectDealer = (dealer: DealerStop) => {
    setSelectedDealerId(dealer.id);
    setCurrentTab('detail');
  };

  const handleConfirmHandover = (dealerId: string, confirmationData: HandoverConfirmation) => {
    setTrip((prevTrip) => {
      const stopIndex = prevTrip.stops.findIndex((s) => s.id === dealerId);
      if (stopIndex === -1) return prevTrip;

      const isLastStop = stopIndex === prevTrip.stops.length - 1;
      const updatedStops = [...prevTrip.stops];

      // Mark this stop as completed
      const currentStop = updatedStops[stopIndex];
      let calculatedDuration = currentStop.travelDurationFromDepo;
      try {
        const depMatch = prevTrip.originDepo.departureTime.match(/(\d{1,2}):(\d{2})/);
        const confMatch = confirmationData.confirmedTime.match(/(\d{1,2}):(\d{2})/);
        if (depMatch && confMatch) {
          const depMinutes = parseInt(depMatch[1], 10) * 60 + parseInt(depMatch[2], 10);
          const confMinutes = parseInt(confMatch[1], 10) * 60 + parseInt(confMatch[2], 10);
          let diff = confMinutes - depMinutes;
          if (diff < 0) diff += 24 * 60;
          const diffH = Math.floor(diff / 60);
          const diffM = diff % 60;
          calculatedDuration = `${diffH}:${diffM.toString().padStart(2, '0')}`;
        }
      } catch {}

      updatedStops[stopIndex] = {
        ...currentStop,
        status: 'completed',
        actionTime: confirmationData.confirmedTime,
        travelDurationFromDepo: calculatedDuration,
        confirmation: confirmationData,
        units: currentStop.units.map((u) => ({ ...u, status: 'received' })),
      };

      // If next stop exists, update its status to arrived or in_transit
      if (stopIndex + 1 < updatedStops.length) {
        if (updatedStops[stopIndex + 1].status === 'pending') {
          updatedStops[stopIndex + 1] = {
            ...updatedStops[stopIndex + 1],
            status: 'arrived',
            actionTime: confirmationData.confirmedTime,
          };
        }
      }

      const allCompleted = updatedStops.every((s) => s.status === 'completed');

      return {
        ...prevTrip,
        stops: updatedStops,
        overallStatus: isLastStop || allCompleted ? 'completed' : 'in_progress',
        completedTime: isLastStop || allCompleted ? confirmationData.confirmedTime : undefined,
        currentStopIndex: isLastStop ? stopIndex : stopIndex + 1,
      };
    });

    const isLast = trip.stops.findIndex((s) => s.id === dealerId) === trip.stops.length - 1;
    if (isLast) {
      showToast('🎉 Seluruh pengiriman unit sepeda motor hari ini telah SELESAI!');
    } else {
      showToast('✓ Konfirmasi serah terima dealer berhasil dicatat.');
    }
  };

  const handleAcknowledgeAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
    );
  };

  const handleSimulateNewAlert = (newAlert: RouteAlert) => {
    setAlerts((prev) => [newAlert, ...prev]);
    showToast(`⚠️ Peringatan Otomatis: ${newAlert.title}`);
  };

  const handleBottomNavigation = (tab: 'detail' | 'map' | 'fleet' | 'profile') => {
    if (tab === 'detail') {
      if (currentTab === 'detail') {
        setCurrentTab('dashboard');
      } else {
        const nextStop = trip.stops.find((s) => s.status !== 'completed') || trip.stops[0];
        if (!selectedDealerId) setSelectedDealerId(nextStop.id);
        setCurrentTab('detail');
      }
    } else {
      if (currentTab === tab) {
        setCurrentTab('dashboard');
      } else {
        setCurrentTab(tab);
      }
    }
  };

  const currentSelectedDealer =
    trip.stops.find((s) => s.id === selectedDealerId) || trip.stops[0];
  const isSelectedLastStop =
    trip.stops.findIndex((s) => s.id === currentSelectedDealer.id) === trip.stops.length - 1;

  // View Routing: If not logged in, render Halaman Depan Menu Login
  if (!isLoggedIn) {
    return <LoginModal onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      {/* Top Bar following Top Bar Contract */}
      <HeaderNav
        currentTab={currentTab}
        onChangeTab={(tab) => setCurrentTab(tab)}
        userRole={userRole}
        currentUser={currentUser}
        onLogout={handleLogout}
        alerts={alerts}
        onAcknowledgeAlert={handleAcknowledgeAlert}
        onSimulateNewAlert={handleSimulateNewAlert}
      />

      {/* Main View Container */}
      <main className={`flex-1 flex flex-col ${currentTab === 'dashboard' ? 'pb-2' : 'pb-6'}`}>
        {currentTab === 'dashboard' && (
          <DashboardView
            trip={trip}
            onSelectDealer={handleSelectDealer}
            onOpenMap={() => setCurrentTab('map')}
            onOpenDetailShortcut={() => {
              const nextStop = trip.stops.find((s) => s.status !== 'completed') || trip.stops[0];
              setSelectedDealerId(nextStop.id);
              setCurrentTab('detail');
            }}
            onOpenFleetMonitor={() => setCurrentTab('fleet')}
            onOpenDriverProfile={() => setCurrentTab('profile')}
          />
        )}

        {currentTab === 'detail' && (
          <DealerDetailView
            dealer={currentSelectedDealer}
            isLastStop={isSelectedLastStop}
            originDepoName={trip.originDepo.name}
            onBack={() => setCurrentTab('dashboard')}
            onConfirmHandover={handleConfirmHandover}
          />
        )}

        {currentTab === 'map' && (
          <MapView
            trip={trip}
            onBack={() => setCurrentTab('dashboard')}
            onSelectDealer={handleSelectDealer}
          />
        )}

        {currentTab === 'fleet' && (
          <FleetMonitorView
            trucks={fleet}
            onSelectTruckTrip={(plate) => {
              if (plate === trip.vehiclePlate) {
                setCurrentTab('dashboard');
              } else {
                showToast(`Memuat tracking aktif armada ${plate}`);
                setCurrentTab('dashboard');
              }
            }}
            onBack={() => setCurrentTab('dashboard')}
          />
        )}

        {currentTab === 'profile' && (
          <DriverProfileView
            performance={DRIVER_PERFORMANCE_DATA}
            onBack={() => setCurrentTab('dashboard')}
          />
        )}

        {currentTab === 'public' && (
          <PublicTrackingView
            trip={trip}
            onSelectDealer={handleSelectDealer}
            onBack={() => setCurrentTab('dashboard')}
          />
        )}
      </main>

      {/* Floating Success / Warning Toast */}
      {toastMessage && (
        <div className="fixed bottom-22 sm:bottom-24 right-5 z-[3000] bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-3 text-xs animate-in slide-in-from-bottom duration-200">
          <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-ping" />
          <p className="font-semibold">{toastMessage}</p>
        </div>
      )}

      {/* Minimal Footer with bottom padding so floating nav never obscures text when scrolled to end */}
      <footer className="border-t border-slate-200 bg-white pt-2 pb-20 sm:pb-22 px-4 sm:px-6 text-center text-xs text-slate-500 shrink-0">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1 text-[11px] sm:text-xs">
          <p>
            Sistem Logistik & Distribusi Sepeda Motor Honda
          </p>
          <p className="font-mono text-[10px] sm:text-[11px] text-slate-400">
            Muatan: {trip.actualLoad} Unit · Status GPS: Aktif
          </p>
        </div>
      </footer>

      {/* Floating 4 Tombol Bawah (Detail, Peta, Truk, Profil) di Semua Menu */}
      <FloatingBottomNav
        currentTab={currentTab}
        onNavigate={handleBottomNavigation}
      />
    </div>
  );
}
