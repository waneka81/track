/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  DeliveryTrip,
  DealerStop,
  HandoverConfirmation,
  GeotagInfo,
  UserRole,
  RouteAlert,
  FleetTruck,
} from './types/logistics';
import {
  WAREHOUSE_LIST,
  createEmptyTripForWarehouse,
  formatCleanWarehouseName,
} from './data/warehouses';
import { HeaderNav } from './components/HeaderNav';
import { LoginModal } from './components/LoginModal';
import { DashboardView } from './components/DashboardView';
import { DealerDetailView } from './components/DealerDetailView';
import { MapView } from './components/MapView';
import { FleetMonitorView } from './components/FleetMonitorView';
import { DriverProfileView } from './components/DriverProfileView';
import { PublicTrackingView } from './components/PublicTrackingView';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { SheetConfirmDialog, SheetConfirmPayload } from './components/SheetConfirmDialog';
import { WarehouseCheckoutModal } from './components/WarehouseCheckoutModal';
import {
  initGoogleAuth,
  googleSignIn,
  googleLogout,
  clearCachedGoogleToken,
} from './services/googleAuth';
import {
  SheetConnectionConfig,
  DriverMappingRecord,
  getSpreadsheetMetadata,
  readSheetValues,
  readTripSheetValues,
  findDriverMappingByEmail,
  parseAllDriverMappings,
  parseSheetsToTrips,
  updateStopStatusAndLogInSheet,
  updateWarehouseCheckoutInSheet,
  resetTripStatusesInSheet,
  GoogleAuthExpiredError,
} from './services/googleSheetsApi';
import {
  checkIsFirestoreAdmin,
  fetchPrimarySheetConfig,
  subscribePrimarySheetConfig,
  savePrimarySheetConfig,
  clearPrimarySheetConfig,
} from './services/firestoreSettings';
import {
  formatDurationHHMM,
  computeLeadTimeFromCheckout,
  computeEtaTime,
} from './utils/formatDuration';

type ActiveTab = 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public';

const STORAGE_KEY_TRUCK_TRIPS = 'mototrack_sheet_truck_trips_v7';
const STORAGE_KEY_ACTIVE_TRIP = 'mototrack_active_trip_v1';
const STORAGE_KEY_AUTH = 'mototrack_auth_v2';
const STORAGE_KEY_SHEET_CONFIG = 'mototrack_sheet_config_v1';

export default function App() {
  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    try {
      localStorage.removeItem('mototrack_auth_v1');
    } catch {}
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    return saved ? JSON.parse(saved).isLoggedIn : false;
  });

  const [userRole, setUserRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    return saved ? JSON.parse(saved).userRole : 'driver';
  });

  const [currentUser, setCurrentUser] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTH);
    return saved ? JSON.parse(saved).currentUser : 'Pengguna';
  });

  // Trip Data State per Truk / No_Pol (hanya diisi dari integrasi Google Sheet)
  const [truckTrips, setTruckTrips] = useState<DeliveryTrip[]>(() => {
    try {
      localStorage.removeItem('mototrack_delivery_trip_v1');
      localStorage.removeItem('mototrack_delivery_trip_v2');
      localStorage.removeItem('mototrack_delivery_trip_v3');
      localStorage.removeItem('mototrack_delivery_trips_v4');
      localStorage.removeItem('mototrack_sheet_trips_v5');
      localStorage.removeItem('mototrack_sheet_truck_trips_v6');
      localStorage.removeItem('mototrack_active_warehouse_v1');
      localStorage.removeItem('mototrack_alerts_v1');
      localStorage.removeItem('mototrack_alerts_v2');
    } catch {}

    const saved = localStorage.getItem(STORAGE_KEY_TRUCK_TRIPS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((t: DeliveryTrip) => ({
            ...t,
            originDepo: t.originDepo
              ? {
                  ...t.originDepo,
                  name: formatCleanWarehouseName(t.originDepo.name),
                }
              : t.originDepo,
            stops: (t.stops || []).map((s) => ({
              ...s,
              travelDurationFromDepo: s.travelDurationFromDepo
                ? formatDurationHHMM(s.travelDurationFromDepo)
                : '',
            })),
          }));
        }
      } catch {}
    }
    return [];
  });

  const [activeTripId, setActiveTripId] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY_ACTIVE_TRIP) || '';
  });

  const emptyFallbackTrip = useMemo(() => {
    const defaultWh = WAREHOUSE_LIST.find((w) => w.id === 'karawang') || WAREHOUSE_LIST[0];
    return createEmptyTripForWarehouse(defaultWh);
  }, []);
  const trip =
    truckTrips.find((t) => t.id === activeTripId) || truckTrips[0] || emptyFallbackTrip;

  const armadaTrips = useMemo<DeliveryTrip[]>(() => {
    const populated = truckTrips.filter((t) => t.stops.length > 0);
    if (populated.length === 0) {
      return [trip];
    }
    const targetPlate = (trip.vehiclePlate || '').trim().toLowerCase();
    if (targetPlate && targetPlate !== '-') {
      const byPlate = populated.filter(
        (t) => (t.vehiclePlate || '').trim().toLowerCase() === targetPlate
      );
      if (byPlate.length > 0) return byPlate;
    }
    const targetDriver = (trip.driverName || '').trim().toLowerCase();
    if (targetDriver && targetDriver !== '-') {
      const byDriver = populated.filter(
        (t) => (t.driverName || '').trim().toLowerCase() === targetDriver
      );
      if (byDriver.length > 0) return byDriver;
    }
    return [trip];
  }, [truckTrips, trip]);

  // Fleet derived per truck/No_Pol strictly from imported Google Sheet trips
  const fleet = useMemo<FleetTruck[]>(() => {
    return truckTrips
      .filter((t) => t.stops.length > 0)
      .map((t) => {
        const completedStops = t.stops.filter((s) => s.status === 'completed').length;
        const nextStop = t.stops.find((s) => s.status !== 'completed');
        const activeCoord = nextStop?.coordinates || t.originDepo.coordinates;
        return {
          id: t.id,
          tripCode: t.tripCode,
          warehouseId: t.originDepo.warehouseId,
          warehouseName: t.originDepo.name,
          areaCoverage: t.originDepo.areaDescription,
          plateNumber: t.vehiclePlate || '-',
          driverName: t.driverName || '-',
          driverPhone: t.driverPhone || '-',
          expedition: t.expeditionName || '-',
          capacity: t.actualLoad,
          currentLoad: t.actualLoad,
          currentRoute: `${t.originDepo.name} → ${t.stops.map((s) => s.dealerName).join(' → ')}`,
          currentSpeedKmH: 0,
          coordinates: activeCoord,
          status: completedStops === t.stops.length ? 'returning' : 'on_delivery',
          totalStops: t.stops.length,
          completedStops,
          etaNextStop: nextStop
            ? `${nextStop.dealerName} (ETA ${nextStop.eta})`
            : 'Semua titik selesai',
          lastUpdated: t.date || 'Sinkronisasi Google Sheet',
        };
      });
  }, [truckTrips]);

  const [alerts, setAlerts] = useState<RouteAlert[]>([]);

  // Navigation State
  const [currentTab, setCurrentTab] = useState<ActiveTab>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_AUTH);
      if (saved && JSON.parse(saved).userRole === 'public') {
        return 'public';
      }
    } catch {}
    return 'dashboard';
  });
  const [selectedDealerId, setSelectedDealerId] = useState<string>(
    trip.stops[0]?.id || ''
  );

  // Google Workspace Auth & Centralized Firestore Config
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [isFirestoreAdmin, setIsFirestoreAdmin] = useState(false);
  const [cloudPrimarySheet, setCloudPrimarySheet] = useState<SheetConnectionConfig | null>(null);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isSubmittingCheckout, setIsSubmittingCheckout] = useState(false);

  const [sheetConnection, setSheetConnection] = useState<SheetConnectionConfig | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_SHEET_CONFIG);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [handoverSheetConfirm, setHandoverSheetConfirm] = useState<{
    payload: SheetConfirmPayload;
    dealerStop: DealerStop;
    confirmationData: HandoverConfirmation;
    tripSnapshot: DeliveryTrip;
  } | null>(null);

  const [resetSimConfirm, setResetSimConfirm] = useState<{
    payload: SheetConfirmPayload;
    tripSnapshot: DeliveryTrip;
  } | null>(null);


  // Success Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Initialize Firebase Google Auth listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleAccessToken(token);
      },
      (user) => {
        setGoogleUser(user);
        setGoogleAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Subscribe to centralized Google Sheet config in Firestore once user is verified
  useEffect(() => {
    if (!googleUser || !googleUser.emailVerified) {
      setIsFirestoreAdmin(false);
      setCloudPrimarySheet(null);
      return;
    }

    let cancelled = false;
    checkIsFirestoreAdmin(googleUser)
      .then((adminFlag) => {
        if (!cancelled) setIsFirestoreAdmin(adminFlag);
      })
      .catch(() => {
        if (!cancelled) setIsFirestoreAdmin(false);
      });

    const unsub = subscribePrimarySheetConfig((cloudCfg) => {
      setCloudPrimarySheet(cloudCfg);
      if (cloudCfg) {
        setSheetConnection((prev) => ({
          ...cloudCfg,
          suratJalanSheet:
            cloudCfg.suratJalanSheet ||
            (prev?.spreadsheetId === cloudCfg.spreadsheetId ? prev.suratJalanSheet : undefined),
          dealerSheet:
            cloudCfg.dealerSheet ||
            (prev?.spreadsheetId === cloudCfg.spreadsheetId ? prev.dealerSheet : undefined),
          vehiclePlateFilter:
            prev?.spreadsheetId === cloudCfg.spreadsheetId ? prev.vehiclePlateFilter : undefined,
          lastSyncedAt:
            prev?.spreadsheetId === cloudCfg.spreadsheetId ? prev.lastSyncedAt : undefined,
        }));
      }
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [googleUser]);

  // Sync non-sensitive state to LocalStorage
  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY_AUTH,
      JSON.stringify({ isLoggedIn, userRole, currentUser })
    );
  }, [isLoggedIn, userRole, currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_TRUCK_TRIPS, JSON.stringify(truckTrips));
  }, [truckTrips]);

  useEffect(() => {
    if (activeTripId) {
      localStorage.setItem(STORAGE_KEY_ACTIVE_TRIP, activeTripId);
    } else {
      localStorage.removeItem(STORAGE_KEY_ACTIVE_TRIP);
    }
  }, [activeTripId]);

  useEffect(() => {
    if (sheetConnection) {
      localStorage.setItem(STORAGE_KEY_SHEET_CONFIG, JSON.stringify(sheetConnection));
    } else {
      localStorage.removeItem(STORAGE_KEY_SHEET_CONFIG);
    }
  }, [sheetConnection]);

  const handleSelectTrip = (tripId: string) => {
    setActiveTripId(tripId);
    const nextTrip = truckTrips.find((t) => t.id === tripId);
    if (nextTrip) {
      const nextStop = nextTrip.stops.find((s) => s.status !== 'completed') || nextTrip.stops[0];
      setSelectedDealerId(nextStop?.id || '');
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const applyDriverMappingToSession = (mapping: DriverMappingRecord) => {
    setUserRole(mapping.role);
    if (mapping.driverName) {
      setCurrentUser(mapping.driverName);
    }
    if (mapping.role === 'driver') {
      setCurrentTab((prev) => (prev === 'fleet' || prev === 'public' ? 'dashboard' : prev));
    }
  };

  const autoSyncSheetForUser = async (
    accessToken: string,
    user: User,
    config: SheetConnectionConfig | null
  ): Promise<boolean> => {
    if (!accessToken || !config?.spreadsheetId || !config?.jadwalSheet || !user.email) {
      return false;
    }

    try {
      let resolvedDriverTab = config.driverSheet || '';
      let resolvedSuratJalanTab = config.suratJalanSheet || '';
      let resolvedDealerTab = config.dealerSheet || '';
      const resolvedLogTab = config.logSheet || '';

      if (!resolvedDriverTab || !resolvedSuratJalanTab || !resolvedDealerTab) {
        const meta = await getSpreadsheetMetadata(accessToken, config.spreadsheetId);
        if (!resolvedDriverTab) {
          const foundDriver = meta.sheets.find((s) =>
            ['master_driver', 'master driver', 'mapping_driver', 'driver_mapping', 'akun'].some(
              (k) => s.title.toLowerCase().includes(k)
            )
          );
          if (foundDriver) {
            resolvedDriverTab = foundDriver.title;
          }
        }
        if (!resolvedSuratJalanTab) {
          const foundSJ = meta.sheets.find(
            (s) =>
              s.title !== config.jadwalSheet &&
              s.title !== config.logSheet &&
              ['surat_jalan', 'surat jalan', 'suratjalan'].some((k) =>
                s.title.toLowerCase().includes(k)
              )
          );
          resolvedSuratJalanTab = foundSJ ? foundSJ.title : '';
        }
        if (!resolvedDealerTab) {
          const foundDealer = meta.sheets.find(
            (s) =>
              s.title !== config.jadwalSheet &&
              s.title !== config.logSheet &&
              ['master_dealer', 'master dealer', 'daftar_dealer', 'dealer_master'].some((k) =>
                s.title.toLowerCase().includes(k)
              )
          );
          resolvedDealerTab = foundDealer ? foundDealer.title : '';
        }
      }

      let matchedMapping: DriverMappingRecord | null = null;
      let allMappings: DriverMappingRecord[] = [];
      let effectivePlateFilter = config.vehiclePlateFilter || '';

      if (resolvedDriverTab) {
        const driverRows = await readSheetValues(
          accessToken,
          config.spreadsheetId,
          resolvedDriverTab
        );
        const mappingRes = findDriverMappingByEmail(driverRows, user.email);
        if (mappingRes.hasAnyMappings && !mappingRes.matched) {
          setTruckTrips([]);
          setActiveTripId('');
          setSelectedDealerId('');
          setIsSheetsModalOpen(true);
          showToast(
            `⚠️ Email ${user.email} belum terdaftar di tab ${resolvedDriverTab}. Hubungi Admin.`
          );
          return true;
        }

        if (mappingRes.matched) {
          matchedMapping = mappingRes.matched;
          applyDriverMappingToSession(mappingRes.matched);
          if (mappingRes.matched.role === 'driver' && mappingRes.matched.vehiclePlate) {
            effectivePlateFilter = mappingRes.matched.vehiclePlate;
          } else if (mappingRes.matched.role === 'admin') {
            allMappings = parseAllDriverMappings(driverRows);
            effectivePlateFilter = '';
          }
        }
      }

      const jadwalRows = await readTripSheetValues(
        accessToken,
        config.spreadsheetId,
        config.jadwalSheet
      );
      const suratJalanRows = resolvedSuratJalanTab
        ? await readSheetValues(accessToken, config.spreadsheetId, resolvedSuratJalanTab)
        : [];
      const dealerRows = resolvedDealerTab
        ? await readSheetValues(accessToken, config.spreadsheetId, resolvedDealerTab).catch(
            () => [] as string[][]
          )
        : [];
      const unitRows = config.unitSheet
        ? await readSheetValues(accessToken, config.spreadsheetId, config.unitSheet)
        : [];

      const { truckTrips: parsedTrips, importedCount, primaryTripId } = parseSheetsToTrips(
        jadwalRows,
        unitRows,
        truckTrips,
        {
          vehiclePlateFilter: effectivePlateFilter || undefined,
          driverMapping: matchedMapping,
          allDriverMappings: allMappings,
          userEmailFilter: user.email,
          suratJalanRows,
          dealerRows,
        }
      );

      const nowTime =
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

      setTruckTrips(parsedTrips);
      setActiveTripId(primaryTripId);
      const primaryTrip =
        parsedTrips.find((t) => t.id === primaryTripId) || parsedTrips[0];
      const nextStop =
        primaryTrip?.stops.find((s) => s.status !== 'completed') || primaryTrip?.stops[0];
      setSelectedDealerId(nextStop?.id || '');
      setSheetConnection((prev) =>
        prev
          ? {
              ...prev,
              suratJalanSheet: resolvedSuratJalanTab || prev.suratJalanSheet,
              dealerSheet: resolvedDealerTab || prev.dealerSheet,
              logSheet: resolvedLogTab || prev.logSheet,
              driverSheet: resolvedDriverTab || undefined,
              vehiclePlateFilter: effectivePlateFilter || undefined,
              lastSyncedAt: nowTime,
            }
          : prev
      );

      const labelName = matchedMapping?.driverName || user.displayName || user.email;
      const plateText = primaryTrip?.vehiclePlate && primaryTrip.vehiclePlate !== '-'
        ? ` (${primaryTrip.vehiclePlate})`
        : '';
      const tripCountInfo = parsedTrips.length > 1 ? ` · ${parsedTrips.length} trip` : '';
      showToast(`✓ ${importedCount} jadwal dimuat untuk ${labelName}${plateText}${tripCountInfo}`);
      return true;
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        clearCachedGoogleToken();
        setGoogleAccessToken(null);
      }
      setTruckTrips([]);
      setActiveTripId('');
      setSelectedDealerId('');
      setIsSheetsModalOpen(true);
      const msg = err instanceof Error ? err.message : 'Gagal memuat jadwal dari Google Sheet.';
      showToast(`⚠️ ${msg}`);
      return true;
    }
  };

  const resolveSheetConfigForUser = async (): Promise<SheetConnectionConfig | null> => {
    try {
      const cloudCfg = await fetchPrimarySheetConfig();
      if (cloudCfg) {
        setCloudPrimarySheet(cloudCfg);
        const mergedCfg: SheetConnectionConfig = {
          ...cloudCfg,
          suratJalanSheet:
            cloudCfg.suratJalanSheet ||
            (sheetConnection?.spreadsheetId === cloudCfg.spreadsheetId
              ? sheetConnection.suratJalanSheet
              : undefined),
          dealerSheet:
            cloudCfg.dealerSheet ||
            (sheetConnection?.spreadsheetId === cloudCfg.spreadsheetId
              ? sheetConnection.dealerSheet
              : undefined),
          vehiclePlateFilter:
            sheetConnection?.spreadsheetId === cloudCfg.spreadsheetId
              ? sheetConnection.vehiclePlateFilter
              : undefined,
          lastSyncedAt:
            sheetConnection?.spreadsheetId === cloudCfg.spreadsheetId
              ? sheetConnection.lastSyncedAt
              : undefined,
        };
        setSheetConnection(mergedCfg);
        return mergedCfg;
      }
    } catch {
      // Fall back to local connection config if Firestore settings read is unavailable
    }
    return sheetConnection;
  };

  const handleGoogleSignIn = async () => {
    const result = await googleSignIn();
    if (result) {
      setGoogleUser(result.user);
      setGoogleAccessToken(result.accessToken);
      checkIsFirestoreAdmin(result.user)
        .then(setIsFirestoreAdmin)
        .catch(() => setIsFirestoreAdmin(false));

      const activeCfg = await resolveSheetConfigForUser();
      const synced = await autoSyncSheetForUser(
        result.accessToken,
        result.user,
        activeCfg
      );
      if (synced) {
        showToast(`✓ Jadwal berhasil dimuat otomatis untuk ${result.user.displayName || result.user.email}`);
      } else {
        showToast(`✓ Akun Google terhubung (${result.user.email || result.user.displayName})`);
      }
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGoogleUser(null);
    setGoogleAccessToken(null);
    setIsFirestoreAdmin(false);
    setCloudPrimarySheet(null);
    showToast('Sesi Google Drive & Sheets diputuskan.');
  };

  const handleLogin = (role: UserRole, username: string) => {
    setIsLoggedIn(true);
    setUserRole(role);
    setCurrentUser(username);
    setCurrentTab(role === 'public' ? 'public' : 'dashboard');
    showToast(`Selamat datang, ${username}!`);
  };

  const handleLoginWithGoogle = async (role: UserRole) => {
    const result = await googleSignIn();
    if (result) {
      setGoogleUser(result.user);
      setGoogleAccessToken(result.accessToken);
      setIsLoggedIn(true);
      setUserRole(role);
      setCurrentUser(result.user.displayName || result.user.email || 'Pengguna Google');
      setCurrentTab(role === 'public' ? 'public' : 'dashboard');

      checkIsFirestoreAdmin(result.user)
        .then(setIsFirestoreAdmin)
        .catch(() => setIsFirestoreAdmin(false));

      const activeCfg = await resolveSheetConfigForUser();
      const synced = await autoSyncSheetForUser(
        result.accessToken,
        result.user,
        activeCfg
      );
      if (synced) {
        showToast(`✓ Masuk berhasil & jadwal otomatis dimuat!`);
      } else {
        setIsSheetsModalOpen(true);
        showToast(`Selamat datang, ${result.user.displayName || result.user.email}!`);
      }
    }
  };

  const handleLogout = async () => {
    setIsLoggedIn(false);
    setUserRole('driver');
    setCurrentTab('dashboard');
    setTruckTrips([]);
    setActiveTripId('');
    setSelectedDealerId('');
    setIsFirestoreAdmin(false);
    setCloudPrimarySheet(null);
    setSheetConnection((prev) =>
      prev ? { ...prev, vehiclePlateFilter: undefined } : prev
    );
    localStorage.removeItem(STORAGE_KEY_AUTH);
    try {
      await googleLogout();
      setGoogleUser(null);
      setGoogleAccessToken(null);
    } catch {}
  };

  const handleSelectDealer = (dealer: DealerStop, tripId?: string) => {
    if (tripId) {
      setActiveTripId(tripId);
    }
    setSelectedDealerId(dealer.id);
    setCurrentTab('detail');
  };

  const handleConfirmHandover = (dealerId: string, confirmationData: HandoverConfirmation) => {
    if (trip.originDepo.status !== 'departed') {
      showToast('⚠️ Lakukan Check Out Gudang terlebih dahulu sebelum serah terima dealer!');
      return;
    }

    const targetTripId = trip.id;
    setTruckTrips((prevTrips) =>
      prevTrips.map((prevTrip) => {
        if (prevTrip.id !== targetTripId) return prevTrip;
        const stopIndex = prevTrip.stops.findIndex((s) => s.id === dealerId);
        if (stopIndex === -1) return prevTrip;

        const isLastStop = stopIndex === prevTrip.stops.length - 1;
        const updatedStops = [...prevTrip.stops];

        const currentStop = updatedStops[stopIndex];
        const calculatedDuration =
          computeLeadTimeFromCheckout(
            prevTrip.originDepo.departureDate,
            prevTrip.originDepo.departureTime,
            confirmationData.confirmedIsoDate,
            confirmationData.confirmedTime,
            currentStop.travelDurationFromDepo
          ) || currentStop.travelDurationFromDepo;

        updatedStops[stopIndex] = {
          ...currentStop,
          status: 'completed',
          actionTime: confirmationData.confirmedTime,
          travelDurationFromDepo: calculatedDuration,
          confirmation: confirmationData,
          units: currentStop.units.map((u) => ({ ...u, status: 'received' })),
        };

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
      })
    );

    const confirmedStop = trip.stops.find((s) => s.id === dealerId);
    const isLast = trip.stops.findIndex((s) => s.id === dealerId) === trip.stops.length - 1;
    if (isLast) {
      showToast('🎉 Seluruh pengiriman unit sepeda motor telah SELESAI!');
    } else {
      showToast('✓ Konfirmasi serah terima dealer berhasil dicatat.');
    }

    if (sheetConnection && confirmedStop) {
      const sheetDetails: string[] = [
        `Perbarui baris ${confirmedStop.suratJalanNo} (${confirmedStop.dealerName}) di tab "${sheetConnection.jadwalSheet}" (Status "Selesai", Tgl/Waktu Serah Terima, Koordinat, Waktu Tempuh, Penerima: ${confirmationData.recipientName})`,
        confirmationData.photoEvidenceUrl
          ? 'Unggah foto bukti serah terima ke Google Drive & tampilkan tautan/pratinjau di kolom Foto_Serah_Terima'
          : 'Tanpa lampiran foto bukti serah terima',
      ];
      if (sheetConnection.suratJalanSheet) {
        sheetDetails.push(
          `Perbarui tab "${sheetConnection.suratJalanSheet}" (Tgl Terima, Waktu Terima, Lead Time & Status)`
        );
      }

      setHandoverSheetConfirm({
        payload: {
          title: 'Konfirmasi Kirim ke Google Sheet',
          description: googleAccessToken
            ? 'Apakah Anda ingin memperbarui data serah terima & bukti foto ini ke Google Sheet sekarang?'
            : 'Sesi Google Anda belum aktif atau berakhir. Klik tombol di bawah untuk Sign in with Google lalu mengirim pembaruan ke Google Sheet.',
          targetName: sheetConnection.spreadsheetTitle,
          details: sheetDetails,
          confirmLabel: googleAccessToken
            ? 'Konfirmasi & Kirim ke Sheet'
            : 'Sign in Google & Kirim',
        },
        dealerStop: confirmedStop,
        confirmationData,
        tripSnapshot: trip,
      });
    }
  };

  const handleConfirmSheetHandoverSync = async () => {
    if (!handoverSheetConfirm || !sheetConnection) return;
    setHandoverSheetConfirm((prev) =>
      prev ? { ...prev, payload: { ...prev.payload, isLoading: true } } : null
    );
    try {
      let activeToken = googleAccessToken;
      if (!activeToken) {
        const signInRes = await googleSignIn();
        if (!signInRes?.accessToken) {
          setHandoverSheetConfirm(null);
          showToast('Login Google dibatalkan. Pembaruan belum dikirim ke Sheet.');
          return;
        }
        setGoogleUser(signInRes.user);
        setGoogleAccessToken(signInRes.accessToken);
        activeToken = signInRes.accessToken;
      }

      const res = await updateStopStatusAndLogInSheet(
        activeToken,
        sheetConnection,
        handoverSheetConfirm.tripSnapshot,
        handoverSheetConfirm.dealerStop,
        handoverSheetConfirm.confirmationData
      );
      if (res.uploadedPhotoUrl) {
        const targetTripId = handoverSheetConfirm.tripSnapshot.id;
        const targetStopId = handoverSheetConfirm.dealerStop.id;
        const driveImgUrl = res.uploadedPhotoUrl;
        setTruckTrips((prevTrips) =>
          prevTrips.map((prevTrip) => {
            if (prevTrip.id !== targetTripId) return prevTrip;
            return {
              ...prevTrip,
              stops: prevTrip.stops.map((s) =>
                s.id === targetStopId && s.confirmation
                  ? {
                      ...s,
                      confirmation: {
                        ...s.confirmation,
                        photoEvidenceUrl: driveImgUrl,
                      },
                    }
                  : s
              ),
            };
          })
        );
      }
      const nowTime =
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
      setSheetConnection((prev) =>
        prev
          ? {
              ...prev,
              suratJalanSheet: res.resolvedSuratJalanSheet || prev.suratJalanSheet,
              lastSyncedAt: nowTime,
            }
          : prev
      );
      setHandoverSheetConfirm(null);
      if (res.statusUpdated) {
        showToast(
          res.uploadedPhotoUrl
            ? `✓ Google Sheet "${sheetConnection.spreadsheetTitle}" & foto Drive diperbarui!`
            : `✓ Google Sheet "${sheetConnection.spreadsheetTitle}" berhasil diperbarui!`
        );
      } else {
        showToast('✓ Data lokal dicatat. Baris Surat Jalan tidak ditemukan pada tab Trip.');
      }
    } catch (err) {
      setHandoverSheetConfirm(null);
      if (err instanceof GoogleAuthExpiredError) {
        clearCachedGoogleToken();
        setGoogleAccessToken(null);
        setIsSheetsModalOpen(true);
        showToast('Sesi Google berakhir. Silakan Sign in with Google untuk mengirim ke Sheet.');
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal memperbarui Google Sheet.';
        showToast(`⚠️ ${msg}`);
      }
    }
  };

  const handleConfirmWarehouseCheckout = async (
    departureDate: string,
    departureTime: string,
    actualLocation: GeotagInfo,
    photoEvidenceUrl: string
  ) => {
    const targetTrip = trip;
    setIsSubmittingCheckout(true);

    setTruckTrips((prevTrips) =>
      prevTrips.map((prevTrip) => {
        if (prevTrip.id !== targetTrip.id) return prevTrip;
        const hasActiveOrDone = prevTrip.stops.some((s) => s.status !== 'pending');
        const updatedStops = prevTrip.stops.map((s, idx) => {
          const computedEta = computeEtaTime(departureTime, s.standardTravelDuration);
          const nextEta = computedEta || s.eta;
          if (!hasActiveOrDone && idx === 0) {
            return { ...s, status: 'in_transit' as const, eta: nextEta };
          }
          return computedEta ? { ...s, eta: nextEta } : s;
        });
        const allCompleted = updatedStops.every((s) => s.status === 'completed');

        return {
          ...prevTrip,
          departureTime,
          overallStatus: allCompleted ? 'completed' : 'in_progress',
          originDepo: {
            ...prevTrip.originDepo,
            departureDate,
            departureTime,
            status: 'departed',
            checkoutLocation: actualLocation,
            checkoutPhotoUrl: photoEvidenceUrl || prevTrip.originDepo.checkoutPhotoUrl,
          },
          stops: updatedStops,
        };
      })
    );

    let sheetUpdated = false;
    let addedColsNote = '';
    let photoWarningNote = '';
    let unmatchedWarning = false;
    if (sheetConnection) {
      try {
        let activeToken = googleAccessToken;
        if (!activeToken) {
          const signInRes = await googleSignIn().catch(() => null);
          if (!signInRes?.accessToken) {
            setIsSubmittingCheckout(false);
            setIsCheckoutModalOpen(false);
            showToast(
              `✓ Check out tercatat (${departureTime}), namun Google Sheet belum diperbarui. Silakan hubungkan Google lalu klik Check Out lagi.`
            );
            return;
          }
          setGoogleUser(signInRes.user);
          setGoogleAccessToken(signInRes.accessToken);
          activeToken = signInRes.accessToken;
        }

        let res;
        try {
          res = await updateWarehouseCheckoutInSheet(
            activeToken,
            sheetConnection,
            targetTrip,
            departureDate,
            departureTime,
            actualLocation,
            photoEvidenceUrl
          );
        } catch (err) {
          if (err instanceof GoogleAuthExpiredError) {
            clearCachedGoogleToken();
            setGoogleAccessToken(null);
            const signInRes = await googleSignIn().catch(() => null);
            if (!signInRes?.accessToken) {
              throw err;
            }
            setGoogleUser(signInRes.user);
            setGoogleAccessToken(signInRes.accessToken);
            res = await updateWarehouseCheckoutInSheet(
              signInRes.accessToken,
              sheetConnection,
              targetTrip,
              departureDate,
              departureTime,
              actualLocation,
              photoEvidenceUrl
            );
          } else {
            throw err;
          }
        }

        if (res.uploadedPhotoUrl) {
          const uploadedCheckoutUrl = res.uploadedPhotoUrl;
          setTruckTrips((prevTrips) =>
            prevTrips.map((prevTrip) =>
              prevTrip.id === targetTrip.id
                ? {
                    ...prevTrip,
                    originDepo: {
                      ...prevTrip.originDepo,
                      checkoutPhotoUrl: uploadedCheckoutUrl,
                    },
                  }
                : prevTrip
            )
          );
        }
        if (res.photoUploadWarning) {
          photoWarningNote = ` · Foto Drive gagal: ${res.photoUploadWarning}`;
        }
        if (res.updatedRows > 0) {
          sheetUpdated = true;
          if (res.columnsAdded.length > 0) {
            addedColsNote = ` (kolom baru: ${res.columnsAdded.join(', ')})`;
          }
          const nowTime =
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
            ' WIB';
          setSheetConnection((prev) =>
            prev
              ? {
                  ...prev,
                  suratJalanSheet: res.resolvedSuratJalanSheet || prev.suratJalanSheet,
                  dealerSheet: res.resolvedDealerSheet || prev.dealerSheet,
                  lastSyncedAt: nowTime,
                }
              : prev
          );
        } else {
          unmatchedWarning = true;
          if (res.resolvedSuratJalanSheet || res.resolvedDealerSheet) {
            setSheetConnection((prev) =>
              prev
                ? {
                    ...prev,
                    suratJalanSheet: res.resolvedSuratJalanSheet || prev.suratJalanSheet,
                    dealerSheet: res.resolvedDealerSheet || prev.dealerSheet,
                  }
                : prev
            );
          }
        }
      } catch (err) {
        if (err instanceof GoogleAuthExpiredError) {
          clearCachedGoogleToken();
          setGoogleAccessToken(null);
          showToast(
            `✓ Check out tercatat (${departureTime}), sesi Google berakhir untuk update Sheet.`
          );
        } else {
          const msg = err instanceof Error ? err.message : 'Gagal sinkron ke Sheet';
          showToast(`✓ Check out tercatat (${departureTime}). Sheet: ${msg}`);
        }
        setIsSubmittingCheckout(false);
        setIsCheckoutModalOpen(false);
        return;
      }
    }

    setIsSubmittingCheckout(false);
    setIsCheckoutModalOpen(false);
    if (unmatchedWarning) {
      showToast(
        `⚠️ Check out dicatat lokal, tetapi baris trip tidak ditemukan pada tab "${sheetConnection?.jadwalSheet}".`
      );
    } else {
      showToast(
        sheetUpdated
          ? `✓ Check out berhasil (${departureDate} ${departureTime}) & tersinkron ke Google Sheet${addedColsNote}${photoWarningNote}!`
          : `✓ Check out gudang berhasil! Waktu berangkat tercatat (${departureDate} ${departureTime}).`
      );
    }
  };

  const handleRequestResetSimulation = (tripId?: string) => {
    const targetTrip = (tripId ? truckTrips.find((t) => t.id === tripId) : undefined) || trip;
    if (targetTrip.stops.length === 0) return;
    const dealerNames = targetTrip.stops.map((s) => s.dealerName).join(', ');
    const tripLabel = targetTrip.tripCode ? ` · Trip ${targetTrip.tripCode}` : '';
    setResetSimConfirm({
      tripSnapshot: targetTrip,
      payload: {
        title: 'Reset Status & Simulasi Ulang',
        description:
          sheetConnection && googleAccessToken
            ? 'Mengembalikan status keberangkatan gudang dan seluruh dealer pada trip ini menjadi belum check out & belum serah terima (di aplikasi dan Google Sheet).'
            : 'Mengembalikan status keberangkatan gudang dan seluruh dealer pada trip ini menjadi belum check out & belum serah terima di aplikasi.',
        targetName: `${targetTrip.driverName} (${targetTrip.vehiclePlate})${tripLabel}`,
        details: [
          `Dealer: ${dealerNames}`,
          'Mengosongkan status Check Out Gudang (Tgl/Waktu Berangkat & Lokasi)',
          'Mengembalikan status dealer menjadi "Menunggu" agar bisa simulasi ulang',
        ],
        confirmLabel: 'Reset untuk Simulasi Ulang',
      },
    });
  };

  const handleConfirmResetSimulation = async () => {
    if (!resetSimConfirm) return;
    const targetTrip = resetSimConfirm.tripSnapshot;

    setResetSimConfirm((prev) =>
      prev ? { ...prev, payload: { ...prev.payload, isLoading: true } } : null
    );

    setTruckTrips((prevTrips) =>
      prevTrips.map((prevTrip) => {
        if (prevTrip.id !== targetTrip.id) return prevTrip;
        return {
          ...prevTrip,
          departureTime: '-',
          completedTime: undefined,
          overallStatus: 'ready',
          currentStopIndex: 0,
          originDepo: {
            ...prevTrip.originDepo,
            departureDate: '',
            departureTime: '-',
            status: 'pending',
            checkoutLocation: undefined,
            checkoutPhotoUrl: undefined,
          },
          stops: prevTrip.stops.map((s) => ({
            ...s,
            status: 'pending',
            actionTime: '',
            eta: '-',
            travelDurationFromDepo: '',
            confirmation: undefined,
            units: s.units.map((u) => ({ ...u, status: 'loaded' })),
          })),
        };
      })
    );

    let sheetSynced = false;
    if (sheetConnection && googleAccessToken) {
      try {
        const res = await resetTripStatusesInSheet(
          googleAccessToken,
          sheetConnection,
          targetTrip.vehiclePlate !== '-' ? targetTrip.vehiclePlate : undefined,
          targetTrip.driverName !== '-' ? targetTrip.driverName : undefined,
          targetTrip.stops.map((s) => s.suratJalanNo),
          targetTrip.tripCode
        );
        if (res.resetRows > 0) {
          sheetSynced = true;
          const nowTime =
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
            ' WIB';
          setSheetConnection((prev) => (prev ? { ...prev, lastSyncedAt: nowTime } : prev));
        }
      } catch (err) {
        if (err instanceof GoogleAuthExpiredError) {
          clearCachedGoogleToken();
          setGoogleAccessToken(null);
        }
        setResetSimConfirm(null);
        showToast(
          `✓ Status lokal ${targetTrip.driverName} direset. Hubungkan ulang Google untuk reset di Sheet.`
        );
        return;
      }
    }

    setResetSimConfirm(null);
    showToast(
      sheetSynced
        ? `✓ Status ${targetTrip.driverName} & dealer direset ke belum check out (tersinkron ke Sheet)!`
        : `✓ Status ${targetTrip.driverName} & dealer direset ke belum check out. Siap simulasi ulang!`
    );
  };

  const handleAcknowledgeAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
    );
  };

  const navigateToTab = (tab: ActiveTab) => {
    if (userRole === 'public') {
      setCurrentTab(tab === 'map' ? 'map' : 'public');
      return;
    }
    if (userRole === 'driver' && tab === 'fleet') {
      setCurrentTab('dashboard');
      return;
    }
    if (tab === 'detail') {
      const nextStop = trip.stops.find((s) => s.status !== 'completed') || trip.stops[0];
      if (!selectedDealerId && nextStop) setSelectedDealerId(nextStop.id);
    }
    setCurrentTab(tab);
  };

  useEffect(() => {
    if (userRole === 'public' && currentTab !== 'public' && currentTab !== 'map') {
      setCurrentTab('public');
    } else if (userRole === 'driver' && currentTab === 'fleet') {
      setCurrentTab('dashboard');
    }
  }, [userRole, currentTab]);

  const currentSelectedDealer =
    trip.stops.find((s) => s.id === selectedDealerId) || trip.stops[0];
  const isSelectedLastStop =
    !!currentSelectedDealer &&
    trip.stops.findIndex((s) => s.id === currentSelectedDealer.id) === trip.stops.length - 1;

  if (!isLoggedIn) {
    return <LoginModal onLogin={handleLogin} onGoogleLogin={handleLoginWithGoogle} />;
  }

  return (
    <div className="h-dvh overflow-hidden bg-[#F4F5F7] flex flex-col text-slate-900">
      <HeaderNav
        currentTab={currentTab}
        onChangeTab={navigateToTab}
        userRole={userRole}
        currentUser={currentUser}
        googlePhotoUrl={googleUser?.photoURL}
        onLogout={handleLogout}
        alerts={alerts}
        onAcknowledgeAlert={handleAcknowledgeAlert}
        onOpenSheetsSync={() => setIsSheetsModalOpen(true)}
        isSheetConnected={!!sheetConnection && !!googleAccessToken}
      />

      <main
        className={`flex-1 min-h-0 flex flex-col ${
          currentTab === 'dashboard' || currentTab === 'map'
            ? 'overflow-hidden'
            : 'overflow-y-auto'
        }`}
      >
        {currentTab === 'dashboard' && userRole !== 'public' && (
          <DashboardView
            trip={trip}
            armadaTrips={armadaTrips}
            userRole={userRole}
            onSelectDealer={handleSelectDealer}
            onOpenMap={(tripId) => {
              if (tripId) handleSelectTrip(tripId);
              navigateToTab('map');
            }}
            onOpenDriverProfile={() => navigateToTab('profile')}
            onOpenSheetsSync={() => setIsSheetsModalOpen(true)}
            onOpenWarehouseCheckout={(tripId) => {
              if (tripId) handleSelectTrip(tripId);
              setIsCheckoutModalOpen(true);
            }}
            onResetSimulation={
              userRole === 'admin'
                ? (tripId) => handleRequestResetSimulation(tripId)
                : undefined
            }
          />
        )}

        {currentTab === 'detail' && userRole !== 'public' && (
          <DealerDetailView
            dealer={currentSelectedDealer}
            stopNumber={
              currentSelectedDealer
                ? trip.stops.findIndex((s) => s.id === currentSelectedDealer.id) + 1
                : undefined
            }
            isLastStop={isSelectedLastStop}
            originDepoName={trip.originDepo.name}
            originDepartureTime={trip.originDepo.departureTime}
            isWarehouseDeparted={trip.originDepo.status === 'departed'}
            onOpenWarehouseCheckout={() => setIsCheckoutModalOpen(true)}
            onBack={() => navigateToTab('dashboard')}
            onConfirmHandover={handleConfirmHandover}
            onOpenSheetsSync={() => setIsSheetsModalOpen(true)}
          />
        )}

        {currentTab === 'map' && (
          <MapView
            trip={trip}
            isPublicMode={userRole === 'public'}
            onBack={() => navigateToTab(userRole === 'public' ? 'public' : 'dashboard')}
            onSelectDealer={handleSelectDealer}
          />
        )}

        {currentTab === 'fleet' && userRole === 'admin' && (
          <FleetMonitorView
            trucks={fleet}
            activeTripId={trip.id}
            onSelectTruckTrip={(plate, tripId) => {
              handleSelectTrip(tripId);
              showToast(`Memuat rute armada (${plate})`);
              navigateToTab('dashboard');
            }}
            onBack={() => navigateToTab('dashboard')}
            onOpenSheetsSync={() => setIsSheetsModalOpen(true)}
          />
        )}

        {currentTab === 'profile' && userRole !== 'public' && (
          <DriverProfileView
            activeTrip={trip}
            allTrips={truckTrips}
            googleUser={googleUser}
            onBack={() => navigateToTab('dashboard')}
            onOpenSheetsSync={() => setIsSheetsModalOpen(true)}
          />
        )}

        {currentTab === 'public' && (
          <PublicTrackingView
            allTrips={truckTrips}
            userRole={userRole}
            onSelectDealer={handleSelectDealer}
            onOpenMapForTrip={(tripId) => {
              handleSelectTrip(tripId);
              navigateToTab('map');
            }}
            onBack={() => navigateToTab('dashboard')}
            onOpenSheetsSync={() => setIsSheetsModalOpen(true)}
          />
        )}
      </main>

      <GoogleSheetsModal
        isOpen={isSheetsModalOpen}
        onClose={() => setIsSheetsModalOpen(false)}
        userRole={userRole}
        googleUser={googleUser}
        accessToken={googleAccessToken}
        onGoogleLogin={handleGoogleSignIn}
        onGoogleLogout={handleGoogleSignOut}
        onTokenExpired={() => {
          clearCachedGoogleToken();
          setGoogleAccessToken(null);
        }}
        connection={sheetConnection}
        onUpdateConnection={setSheetConnection}
        allTrips={truckTrips}
        onApplyImportedTrips={(importedTrips, _count, primaryTripId) => {
          setTruckTrips(importedTrips);
          setActiveTripId(primaryTripId);
          const primaryTrip =
            importedTrips.find((t) => t.id === primaryTripId) || importedTrips[0];
          const nextStop =
            primaryTrip?.stops.find((s) => s.status !== 'completed') || primaryTrip?.stops[0];
          setSelectedDealerId(nextStop?.id || '');
        }}
        onApplyDriverMapping={applyDriverMappingToSession}
        isFirestoreAdmin={isFirestoreAdmin}
        cloudPrimarySheet={cloudPrimarySheet}
        onSaveCloudPrimarySheet={async (cfg) => {
          if (!googleUser) {
            throw new Error('Silakan Sign in with Google terlebih dahulu.');
          }
          const saved = await savePrimarySheetConfig(cfg, googleUser);
          setCloudPrimarySheet(saved);
          setSheetConnection((prev) => ({
            ...saved,
            suratJalanSheet:
              saved.suratJalanSheet || cfg.suratJalanSheet || prev?.suratJalanSheet,
            dealerSheet: saved.dealerSheet || cfg.dealerSheet || prev?.dealerSheet,
            vehiclePlateFilter: prev?.vehiclePlateFilter,
            lastSyncedAt: prev?.lastSyncedAt,
          }));
        }}
        onClearCloudPrimarySheet={async () => {
          await clearPrimarySheetConfig();
          setCloudPrimarySheet(null);
        }}
        onNotify={showToast}
      />

      <SheetConfirmDialog
        payload={handoverSheetConfirm?.payload || null}
        onConfirm={handleConfirmSheetHandoverSync}
        onCancel={() => setHandoverSheetConfirm(null)}
      />

      <SheetConfirmDialog
        payload={resetSimConfirm?.payload || null}
        onConfirm={handleConfirmResetSimulation}
        onCancel={() => setResetSimConfirm(null)}
      />

      <WarehouseCheckoutModal
        isOpen={isCheckoutModalOpen}
        trip={trip}
        isSheetConnected={!!sheetConnection}
        needsGoogleAuth={!!sheetConnection && !googleAccessToken}
        isSubmitting={isSubmittingCheckout}
        onClose={() => setIsCheckoutModalOpen(false)}
        onConfirmCheckout={handleConfirmWarehouseCheckout}
      />

      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-20 right-4 left-4 sm:left-auto sm:max-w-md z-[3000] bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700/80 flex items-center gap-2.5 text-xs sm:text-sm animate-in slide-in-from-bottom duration-200">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
          <p className="font-semibold leading-snug">{toastMessage}</p>
        </div>
      )}

      <FloatingBottomNav
        currentTab={currentTab}
        userRole={userRole}
        onNavigate={navigateToTab}
      />
    </div>
  );
}
