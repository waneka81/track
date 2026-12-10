import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import {
  FileSpreadsheet,
  X,
  RefreshCw,
  Download,
  Upload,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Search,
  UserCheck,
  ShieldAlert,
  Lock,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudUpload,
  RotateCcw,
} from 'lucide-react';
import { DeliveryTrip, UserRole } from '../types/logistics';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SheetConfirmDialog, SheetConfirmPayload } from './SheetConfirmDialog';
import {
  DriveSpreadsheetFile,
  SpreadsheetMetadata,
  SheetConnectionConfig,
  DetectedDriverPlate,
  DriverMappingRecord,
  MASTER_DRIVER_HEADERS,
  MASTER_DEALER_HEADERS,
  JADWAL_HEADERS,
  listDriveSpreadsheets,
  getSpreadsheetMetadata,
  readSheetValues,
  readTripSheetValues,
  extractVehiclePlatesFromRows,
  findDriverMappingByEmail,
  parseAllDriverMappings,
  parseSheetsToTrips,
  createLogisticsTemplateSpreadsheet,
  addMasterDriverTabToSpreadsheet,
  addMasterDealerTabToSpreadsheet,
  applyEtaFormulasToTripSheet,
  exportTripsToSheet,
  mergeLogSheetIntoTripSheet,
  resetTripStatusesInSheet,
  extractSpreadsheetId,
  GoogleAuthExpiredError,
} from '../services/googleSheetsApi';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole: UserRole;
  googleUser: User | null;
  accessToken: string | null;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onTokenExpired: () => void;
  connection: SheetConnectionConfig | null;
  onUpdateConnection: (config: SheetConnectionConfig | null) => void;
  allTrips: DeliveryTrip[];
  onApplyImportedTrips: (
    trips: DeliveryTrip[],
    importedCount: number,
    primaryTripId: string
  ) => void;
  onApplyDriverMapping?: (mapping: DriverMappingRecord) => void;
  isFirestoreAdmin?: boolean;
  cloudPrimarySheet?: SheetConnectionConfig | null;
  onSaveCloudPrimarySheet?: (config: SheetConnectionConfig) => Promise<void>;
  onClearCloudPrimarySheet?: () => Promise<void>;
  onNotify: (message: string) => void;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  isOpen,
  onClose,
  userRole,
  googleUser,
  accessToken,
  onGoogleLogin,
  onGoogleLogout,
  onTokenExpired,
  connection,
  onUpdateConnection,
  allTrips,
  onApplyImportedTrips,
  onApplyDriverMapping,
  isFirestoreAdmin = false,
  cloudPrimarySheet = null,
  onSaveCloudPrimarySheet,
  onClearCloudPrimarySheet,
  onNotify,
}) => {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [jadwalTab, setJadwalTab] = useState(connection?.jadwalSheet || '');
  const [suratJalanTab, setSuratJalanTab] = useState(connection?.suratJalanSheet || '');
  const [unitTab, setUnitTab] = useState(connection?.unitSheet || '');
  const [logTab, setLogTab] = useState(connection?.logSheet || '');
  const [driverTab, setDriverTab] = useState(connection?.driverSheet || '');
  const [dealerTab, setDealerTab] = useState(connection?.dealerSheet || '');
  const [availablePlates, setAvailablePlates] = useState<DetectedDriverPlate[]>([]);
  const [plateFilter, setPlateFilter] = useState(connection?.vehiclePlateFilter || '');
  const [driverMapping, setDriverMapping] = useState<DriverMappingRecord | null>(null);
  const [hasDriverMappings, setHasDriverMappings] = useState(false);
  const [driverMappingError, setDriverMappingError] = useState<string | null>(null);
  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [copiedTab, setCopiedTab] = useState<'master' | 'dealer' | 'jadwal' | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    payload: SheetConfirmPayload;
    action: () => Promise<void>;
  } | null>(null);

  const needsAuth = !accessToken;
  const isDriverLocked = driverMapping?.role === 'driver' && !!driverMapping.vehiclePlate;
  const effectiveRole: UserRole = driverMapping ? driverMapping.role : userRole;

  useEffect(() => {
    if (isOpen && accessToken) {
      handleLoadDriveFiles();
    }
  }, [isOpen, accessToken]);

  useEffect(() => {
    if (isOpen && accessToken && connection?.spreadsheetId && !selectedMeta) {
      handleInspectSpreadsheet(connection.spreadsheetId, true);
    }
  }, [isOpen, accessToken, connection?.spreadsheetId]);

  if (!isOpen) return null;

  const handleApiError = (err: unknown) => {
    if (err instanceof GoogleAuthExpiredError) {
      onTokenExpired();
      setErrorMsg('Sesi login Google berakhir. Silakan Sign in with Google kembali.');
      return;
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi Google API.';
    setErrorMsg(msg);
  };

  const handleCopyHeaders = async (type: 'master' | 'dealer' | 'jadwal') => {
    const text =
      type === 'master'
        ? MASTER_DRIVER_HEADERS.join('\t')
        : type === 'dealer'
        ? MASTER_DEALER_HEADERS.join('\t')
        : JADWAL_HEADERS.join('\t');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTab(type);
      setTimeout(() => setCopiedTab(null), 2500);
    } catch {
      setErrorMsg('Gagal menyalin header kolom ke clipboard browser.');
    }
  };

  const handleLoginClick = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      await onGoogleLogin();
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLoadDriveFiles = async () => {
    if (!accessToken) return;
    setIsLoadingFiles(true);
    setErrorMsg(null);
    try {
      const files = await listDriveSpreadsheets(accessToken);
      setDriveFiles(files);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsLoadingFiles(false);
    }
  };

  const inspectDriverMappingTab = async (
    spreadsheetId: string,
    dTab: string
  ): Promise<{ matched: DriverMappingRecord | null; hasAnyMappings: boolean }> => {
    setDriverMappingError(null);
    if (!accessToken || !dTab || !googleUser?.email) {
      setDriverMapping(null);
      setHasDriverMappings(false);
      return { matched: null, hasAnyMappings: false };
    }
    try {
      const rows = await readSheetValues(accessToken, spreadsheetId, dTab);
      const res = findDriverMappingByEmail(rows, googleUser.email);
      setDriverMapping(res.matched);
      setHasDriverMappings(res.hasAnyMappings);
      if (res.matched) {
        onApplyDriverMapping?.(res.matched);
        if (res.matched.role === 'driver' && res.matched.vehiclePlate) {
          setPlateFilter(res.matched.vehiclePlate);
        }
      } else if (res.hasAnyMappings) {
        setDriverMappingError(
          `Email ${googleUser.email} belum terdaftar pada tab "${dTab}". Hubungi Admin untuk mendaftarkan email & No. Pol truk Anda.`
        );
      }
      return res;
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) throw err;
      const msg = err instanceof Error ? err.message : 'Gagal membaca tab Master_Driver.';
      setDriverMapping(null);
      setHasDriverMappings(false);
      setDriverMappingError(msg);
      return { matched: null, hasAnyMappings: false };
    }
  };

  const loadPlatesPreview = async (
    spreadsheetId: string,
    tabTitle: string,
    currentFilter?: string
  ): Promise<string> => {
    if (!accessToken || !tabTitle) {
      setAvailablePlates([]);
      return currentFilter || '';
    }
    try {
      const rows = await readSheetValues(accessToken, spreadsheetId, tabTitle);
      const plates = extractVehiclePlatesFromRows(rows);
      setAvailablePlates(plates);

      if (currentFilter && plates.some((p) => p.plate.toLowerCase() === currentFilter.toLowerCase())) {
        return currentFilter;
      }
      if (googleUser?.email) {
        const matchedByEmail = plates.find(
          (p) => p.driverEmail && p.driverEmail.toLowerCase() === googleUser.email?.toLowerCase()
        );
        if (matchedByEmail) {
          setPlateFilter(matchedByEmail.plate);
          return matchedByEmail.plate;
        }
      }
      return currentFilter || '';
    } catch {
      setAvailablePlates([]);
      return currentFilter || '';
    }
  };

  const handleInspectSpreadsheet = async (idOrUrl: string, preserveTabs = false) => {
    if (!accessToken) return;
    const cleanId = extractSpreadsheetId(idOrUrl);
    if (!cleanId) {
      setErrorMsg('Masukkan Spreadsheet ID atau tautan Google Sheets yang valid.');
      return;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, cleanId);
      setSelectedMeta(meta);

      const titles = meta.sheets.map((s) => s.title);
      const findTab = (keywords: string[], excludeTitles: string[] = []) =>
        titles.find(
          (t) =>
            !excludeTitles.includes(t) &&
            keywords.some((k) => t.toLowerCase().includes(k))
        ) || '';

      const detectedJadwal =
        preserveTabs && connection?.jadwalSheet && titles.includes(connection.jadwalSheet)
          ? connection.jadwalSheet
          : findTab(['jadwal', 'pengiriman', 'trip', 'route', 'rute']) || titles[0] || '';

      const detectedSuratJalan =
        preserveTabs &&
        connection?.suratJalanSheet &&
        titles.includes(connection.suratJalanSheet)
          ? connection.suratJalanSheet
          : findTab(['surat_jalan', 'surat jalan', 'suratjalan'], [detectedJadwal]);

      const detectedUnit =
        preserveTabs && connection?.unitSheet && titles.includes(connection.unitSheet)
          ? connection.unitSheet
          : findTab(['unit', 'motor'], [detectedJadwal, detectedSuratJalan]);

      const detectedLog =
        preserveTabs &&
        connection?.logSheet &&
        titles.includes(connection.logSheet) &&
        connection.logSheet !== detectedJadwal &&
        connection.logSheet !== detectedSuratJalan
          ? connection.logSheet
          : findTab(['log', 'serah', 'terima', 'riwayat'], [detectedJadwal, detectedSuratJalan]);

      const detectedDriver =
        preserveTabs && connection?.driverSheet && titles.includes(connection.driverSheet)
          ? connection.driverSheet
          : findTab(
              ['master_driver', 'master driver', 'mapping_driver', 'driver_mapping', 'akun'],
              [detectedJadwal, detectedSuratJalan]
            );

      const detectedDealer =
        preserveTabs && connection?.dealerSheet && titles.includes(connection.dealerSheet)
          ? connection.dealerSheet
          : findTab(
              ['master_dealer', 'master dealer', 'daftar_dealer', 'dealer_master'],
              [detectedJadwal, detectedSuratJalan, detectedDriver]
            );

      setJadwalTab(detectedJadwal);
      setSuratJalanTab(detectedSuratJalan);
      setUnitTab(detectedUnit);
      setLogTab(detectedLog);
      setDriverTab(detectedDriver);
      setDealerTab(detectedDealer);

      const mappingRes = await inspectDriverMappingTab(meta.spreadsheetId, detectedDriver);

      let detectedFilter = await loadPlatesPreview(
        meta.spreadsheetId,
        detectedJadwal,
        preserveTabs ? connection?.vehiclePlateFilter : ''
      );

      if (mappingRes.matched?.role === 'driver' && mappingRes.matched.vehiclePlate) {
        detectedFilter = mappingRes.matched.vehiclePlate;
        setPlateFilter(detectedFilter);
      }

      const driveMatch = driveFiles.find((f) => f.id === meta.spreadsheetId);
      onUpdateConnection({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        webViewLink:
          driveMatch?.webViewLink ||
          `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`,
        jadwalSheet: detectedJadwal,
        suratJalanSheet: detectedSuratJalan || undefined,
        unitSheet: detectedUnit,
        logSheet: detectedLog,
        driverSheet: detectedDriver || undefined,
        dealerSheet: detectedDealer || undefined,
        vehiclePlateFilter: detectedFilter || undefined,
        lastSyncedAt: connection?.lastSyncedAt,
      });

      setStatusMsg(`Terhubung ke "${meta.title}" (${titles.length} tab ditemukan).`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsBusy(false);
    }
  };

  const handleTabSelectionChange = async (
    nextJadwal: string,
    nextSuratJalan: string,
    nextUnit: string,
    nextLog: string,
    nextDriver: string = driverTab,
    nextPlateFilter: string = plateFilter,
    nextDealer: string = dealerTab
  ) => {
    const jadwalChanged = nextJadwal !== jadwalTab;
    const driverChanged = nextDriver !== driverTab;
    setJadwalTab(nextJadwal);
    setSuratJalanTab(nextSuratJalan);
    setUnitTab(nextUnit);
    setLogTab(nextLog);
    setDriverTab(nextDriver);
    setDealerTab(nextDealer);
    setPlateFilter(nextPlateFilter);

    if (selectedMeta) {
      let resolvedFilter = nextPlateFilter;
      if (jadwalChanged) {
        resolvedFilter = await loadPlatesPreview(
          selectedMeta.spreadsheetId,
          nextJadwal,
          nextPlateFilter
        );
      }
      if (driverChanged) {
        const res = await inspectDriverMappingTab(selectedMeta.spreadsheetId, nextDriver);
        if (res.matched?.role === 'driver' && res.matched.vehiclePlate) {
          resolvedFilter = res.matched.vehiclePlate;
          setPlateFilter(resolvedFilter);
        }
      }
      onUpdateConnection({
        spreadsheetId: selectedMeta.spreadsheetId,
        spreadsheetTitle: selectedMeta.title,
        webViewLink:
          connection?.webViewLink ||
          `https://docs.google.com/spreadsheets/d/${selectedMeta.spreadsheetId}/edit`,
        jadwalSheet: nextJadwal,
        suratJalanSheet: nextSuratJalan,
        unitSheet: nextUnit,
        logSheet: nextLog,
        driverSheet: nextDriver || undefined,
        dealerSheet: nextDealer || undefined,
        vehiclePlateFilter: resolvedFilter || undefined,
        lastSyncedAt: connection?.lastSyncedAt,
      });
    }
  };

  const handleImportFromSheet = async () => {
    if (!accessToken || !selectedMeta || !jadwalTab) {
      setErrorMsg('Pilih file Spreadsheet dan Tab Jadwal terlebih dahulu.');
      return;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      let activeMapping: DriverMappingRecord | null = driverMapping;
      let allMappings: DriverMappingRecord[] = [];
      let effectivePlateFilter = plateFilter;

      if (driverTab && googleUser?.email) {
        const driverRows = await readSheetValues(
          accessToken,
          selectedMeta.spreadsheetId,
          driverTab
        );
        const mappingRes = findDriverMappingByEmail(driverRows, googleUser.email);
        setDriverMapping(mappingRes.matched);
        setHasDriverMappings(mappingRes.hasAnyMappings);
        activeMapping = mappingRes.matched;

        if (mappingRes.hasAnyMappings && !mappingRes.matched) {
          const msg = `Akses ditolak: Email ${googleUser.email} belum terdaftar di tab "${driverTab}". Hubungi Admin untuk mendaftarkan email & No. Pol truk Anda.`;
          setDriverMappingError(msg);
          setErrorMsg(msg);
          return;
        }

        if (mappingRes.matched) {
          setDriverMappingError(null);
          onApplyDriverMapping?.(mappingRes.matched);
          if (mappingRes.matched.role === 'driver' && mappingRes.matched.vehiclePlate) {
            effectivePlateFilter = mappingRes.matched.vehiclePlate;
            setPlateFilter(effectivePlateFilter);
          } else if (mappingRes.matched.role === 'admin') {
            allMappings = parseAllDriverMappings(driverRows);
          }
        }
      }

      const jadwalRows = await readTripSheetValues(
        accessToken,
        selectedMeta.spreadsheetId,
        jadwalTab
      );
      const suratJalanRows = suratJalanTab
        ? await readSheetValues(accessToken, selectedMeta.spreadsheetId, suratJalanTab)
        : [];
      const unitRows = unitTab
        ? await readSheetValues(accessToken, selectedMeta.spreadsheetId, unitTab)
        : [];
      const dealerRows = dealerTab
        ? await readSheetValues(accessToken, selectedMeta.spreadsheetId, dealerTab)
        : [];

      const { truckTrips, importedCount, primaryTripId } = parseSheetsToTrips(
        jadwalRows,
        unitRows,
        allTrips,
        {
          vehiclePlateFilter: effectivePlateFilter || undefined,
          driverMapping: activeMapping,
          allDriverMappings: allMappings,
          userEmailFilter: googleUser?.email || undefined,
          suratJalanRows,
          dealerRows,
        }
      );

      const nowTime =
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

      onApplyImportedTrips(truckTrips, importedCount, primaryTripId);
      onUpdateConnection({
        spreadsheetId: selectedMeta.spreadsheetId,
        spreadsheetTitle: selectedMeta.title,
        webViewLink:
          connection?.webViewLink ||
          `https://docs.google.com/spreadsheets/d/${selectedMeta.spreadsheetId}/edit`,
        jadwalSheet: jadwalTab,
        suratJalanSheet: suratJalanTab,
        unitSheet: unitTab,
        logSheet: logTab,
        driverSheet: driverTab || undefined,
        dealerSheet: dealerTab || undefined,
        vehiclePlateFilter: effectivePlateFilter || undefined,
        lastSyncedAt: nowTime,
      });

      const filterText = effectivePlateFilter ? ` (Nopol ${effectivePlateFilter})` : '';
      setStatusMsg(
        `Berhasil memuat ${importedCount} baris pengiriman (${truckTrips.length} trip)${filterText} dari Google Sheet.`
      );
      onNotify(
        `✓ ${importedCount} jadwal dealer (${truckTrips.length} trip)${filterText} dimuat dari "${selectedMeta.title}".`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsBusy(false);
    }
  };

  const requestAddMasterDriverTab = () => {
    if (!accessToken || !selectedMeta) return;
    setConfirmState({
      payload: {
        title: 'Konfirmasi Tambah Tab Master_Driver',
        description:
          'Aplikasi akan menambahkan tab baru bernama "Master_Driver" ke Google Sheet ini untuk pemetaan Email Google driver ke No. Pol truk.',
        targetName: selectedMeta.title,
        details: [
          'Membuat tab baru: Master_Driver',
          'Mengisi 8 kolom header standar (Email_Google, Nama_Driver, No_Telp, No_Pol, Ekspedisi, Gudang_Asal, Role, Status_Akun)',
          googleUser?.email
            ? `Menambahkan email Anda (${googleUser.email}) otomatis sebagai admin`
            : 'Siap diisi daftar email Google masing-masing driver',
        ],
        confirmLabel: 'Tambah Tab Master_Driver',
      },
      action: async () => {
        await addMasterDriverTabToSpreadsheet(
          accessToken,
          selectedMeta.spreadsheetId,
          googleUser?.email,
          googleUser?.displayName
        );
        await handleInspectSpreadsheet(selectedMeta.spreadsheetId, true);
        setDriverTab('Master_Driver');
        setStatusMsg('Tab "Master_Driver" berhasil ditambahkan ke Spreadsheet.');
        onNotify('✓ Tab Master_Driver berhasil ditambahkan ke Google Sheet.');
      },
    });
  };

  const requestAddMasterDealerTab = () => {
    if (!accessToken || !selectedMeta) return;
    setConfirmState({
      payload: {
        title: 'Konfirmasi Tambah Tab Master_Dealer',
        description:
          'Aplikasi akan menambahkan tab "Master_Dealer" sebagai database koordinat dealer & waktu tempuh standar, lalu menghubungkannya ke kolom ETA pada tab Trip.',
        targetName: selectedMeta.title,
        details: [
          'Membuat tab Master_Dealer (Kode_Dealer, Nama_Dealer, Kota, Alamat_Dealer, Gudang, Koordinat, Waktu_Tempuh_Standar)',
          jadwalTab
            ? `Menarik daftar dealer unik dari tab "${jadwalTab}" ke Master_Dealer & mengisi rumus ETA`
            : 'Mengisi header kolom Master_Dealer siap pakai',
          'Rumus ETA = Waktu_Berangkat + Waktu_Tempuh_Standar (dari Master_Dealer)',
        ],
        confirmLabel: 'Tambah Tab Master_Dealer',
      },
      action: async () => {
        const res = await addMasterDealerTabToSpreadsheet(
          accessToken,
          selectedMeta.spreadsheetId,
          allTrips,
          jadwalTab || undefined
        );
        await handleInspectSpreadsheet(selectedMeta.spreadsheetId, true);
        setDealerTab(res.tabTitle);
        const msg = `Tab "${res.tabTitle}" siap (${res.dealerCount} dealer disalin${
          res.etaAppliedRows > 0 ? `, rumus ETA diterapkan pada ${res.etaAppliedRows} baris` : ''
        }).`;
        setStatusMsg(msg);
        onNotify(`✓ ${msg}`);
      },
    });
  };

  const requestApplyEtaFormulas = () => {
    if (!accessToken || !selectedMeta || !jadwalTab || !dealerTab) return;
    setConfirmState({
      payload: {
        title: 'Terapkan Rumus ETA ke Tab Trip',
        description: `Mengisi kolom ETA pada tab "${jadwalTab}" dengan rumus otomatis (Waktu_Berangkat + Waktu_Tempuh_Standar) dari tab "${dealerTab}".`,
        targetName: selectedMeta.title,
        details: [
          `Mengacu pada Kode_Dealer / Nama_Dealer di tab "${dealerTab}"`,
          'Menghitung ETA otomatis setiap kali driver melakukan Check Out Gudang',
        ],
        confirmLabel: 'Terapkan Rumus ETA',
      },
      action: async () => {
        const res = await applyEtaFormulasToTripSheet(accessToken, {
          spreadsheetId: selectedMeta.spreadsheetId,
          spreadsheetTitle: selectedMeta.title,
          jadwalSheet: jadwalTab,
          suratJalanSheet: suratJalanTab,
          unitSheet: unitTab,
          logSheet: logTab,
          driverSheet: driverTab || undefined,
          dealerSheet: dealerTab,
        });
        const msg = `✓ Rumus ETA diterapkan pada ${res.updatedRows} baris di kolom ${res.etaColumnLetter} tab "${jadwalTab}".`;
        setStatusMsg(msg);
        onNotify(msg);
      },
    });
  };

  const requestCreateTemplate = () => {
    if (!accessToken) return;
    const hasLoadedStops = allTrips.some((t) => t.stops.length > 0);

    setConfirmState({
      payload: {
        title: 'Konfirmasi Buat Google Sheet Baru',
        description: hasLoadedStops
          ? 'Aplikasi akan membuat file Google Spreadsheet baru di Google Drive Anda beserta data jadwal pengiriman yang sedang dimuat.'
          : 'Aplikasi akan membuat file Google Spreadsheet template baru di Google Drive Anda dengan format terpadu (Trip + Surat Jalan + Master Dealer + Master Driver).',
        targetName: 'DAMTrack_Logistik_Motor_Honda',
        details: [
          'Membuat 4 tab terpadu: Trip (termasuk Serah Terima, Foto & rumus ETA), Surat_Jalan, Master_Dealer (Koordinat & Waktu Tempuh Standar), dan Master_Driver',
          googleUser?.email
            ? `Mendaftarkan ${googleUser.email} sebagai admin di tab Master_Driver`
            : 'Mengisi header mapping email driver pada tab Master_Driver',
          hasLoadedStops
            ? 'Menyalin baris pengiriman aktif, master dealer & tautan foto ke template baru'
            : 'Mengisi baris header kolom siap pakai (tanpa data bawaan)',
        ],
        confirmLabel: 'Buat Template Sheet',
      },
      action: async () => {
        const createdConfig = await createLogisticsTemplateSpreadsheet(
          accessToken,
          allTrips,
          'DAMTrack_Logistik_Motor_Honda',
          googleUser?.email,
          googleUser?.displayName
        );
        onUpdateConnection(createdConfig);
        setSelectedMeta({
          spreadsheetId: createdConfig.spreadsheetId,
          title: createdConfig.spreadsheetTitle,
          sheets: [
            { sheetId: 0, title: 'Trip' },
            { sheetId: 1, title: 'Surat_Jalan' },
            { sheetId: 2, title: 'Master_Dealer' },
            { sheetId: 3, title: 'Master_Driver' },
          ],
        });
        setJadwalTab(createdConfig.jadwalSheet);
        setSuratJalanTab(createdConfig.suratJalanSheet || 'Surat_Jalan');
        setUnitTab(createdConfig.unitSheet);
        setLogTab(createdConfig.logSheet);
        setDriverTab(createdConfig.driverSheet || 'Master_Driver');
        setDealerTab(createdConfig.dealerSheet || 'Master_Dealer');
        await inspectDriverMappingTab(
          createdConfig.spreadsheetId,
          createdConfig.driverSheet || 'Master_Driver'
        );
        await handleLoadDriveFiles();
        setStatusMsg(
          `Spreadsheet baru "${createdConfig.spreadsheetTitle}" (Trip, Surat_Jalan, Master_Dealer & Master_Driver) berhasil dibuat!`
        );
        onNotify(`✓ Template "${createdConfig.spreadsheetTitle}" berhasil dibuat di Google Drive.`);
      },
    });
  };

  const requestExportToSheet = () => {
    if (!accessToken || !selectedMeta || !jadwalTab) {
      setErrorMsg('Pilih file Spreadsheet dan Tab Trip terlebih dahulu.');
      return;
    }

    const totalStops = allTrips.reduce((sum, t) => sum + t.stops.length, 0);

    setConfirmState({
      payload: {
        title: 'Konfirmasi Perbarui Google Sheet',
        description:
          'Data jadwal yang sudah ada pada tab target di Google Sheet akan diperbarui sesuai kondisi trip saat ini.',
        targetName: selectedMeta.title,
        details: [
          `Memperbarui tab "${jadwalTab}" dengan ${totalStops} baris terpadu (${allTrips.length} trip · termasuk Penerima, Catatan & tautan Foto)`,
          suratJalanTab
            ? `Memperbarui tab "${suratJalanTab}" (Tgl Surat Jalan, Check Out, Terima, Lead Time)`
            : 'Tab Surat Jalan tidak dipilih',
          dealerTab
            ? `Menggunakan rumus ETA dari tab "${dealerTab}" (Waktu_Berangkat + Waktu_Tempuh_Standar)`
            : 'Tab Master Dealer belum dipilih (ETA ditulis nilai statis)',
        ],
        confirmLabel: 'Konfirmasi & Kirim Data',
      },
      action: async () => {
        const activeConfig: SheetConnectionConfig = {
          spreadsheetId: selectedMeta.spreadsheetId,
          spreadsheetTitle: selectedMeta.title,
          webViewLink:
            connection?.webViewLink ||
            `https://docs.google.com/spreadsheets/d/${selectedMeta.spreadsheetId}/edit`,
          jadwalSheet: jadwalTab,
          suratJalanSheet: suratJalanTab,
          unitSheet: unitTab,
          logSheet: logTab,
          driverSheet: driverTab || undefined,
          dealerSheet: dealerTab || undefined,
          vehiclePlateFilter: plateFilter || undefined,
        };
        await exportTripsToSheet(accessToken, activeConfig, allTrips);
        const nowTime =
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
        onUpdateConnection({ ...activeConfig, lastSyncedAt: nowTime });
        setStatusMsg(`Data jadwal berhasil dikirim ke "${selectedMeta.title}".`);
        onNotify(`✓ Data berhasil diperbarui di Google Sheet "${selectedMeta.title}".`);
      },
    });
  };

  const requestMergeLegacyLogTab = (legacyTabName: string) => {
    if (!accessToken || !selectedMeta || !jadwalTab || !legacyTabName) return;
    setConfirmState({
      payload: {
        title: 'Gabung Data Tab Serah Terima ke Tab Trip',
        description: `Menambahkan kolom Foto_CheckOut, Tgl_Serah_Terima, Nama_Penerima, Jabatan_Penerima, Catatan, dan Foto_Serah_Terima ke tab "${jadwalTab}" lalu menyalin riwayat dari tab "${legacyTabName}" yang belum terisi.`,
        targetName: selectedMeta.title,
        details: [
          `Menyelaraskan kolom terpadu pada tab "${jadwalTab}" tanpa menimpa data yang sudah ada`,
          `Menyalin data dari "${legacyTabName}" berdasarkan No_Surat_Jalan`,
          `Tab "${legacyTabName}" lama tetap disimpan utuh (tidak dihapus) agar mudah ditinjau/dikembalikan`,
        ],
        confirmLabel: 'Gabungkan ke Tab Trip',
      },
      action: async () => {
        const activeConfig: SheetConnectionConfig = {
          spreadsheetId: selectedMeta.spreadsheetId,
          spreadsheetTitle: selectedMeta.title,
          webViewLink:
            connection?.webViewLink ||
            `https://docs.google.com/spreadsheets/d/${selectedMeta.spreadsheetId}/edit`,
          jadwalSheet: jadwalTab,
          suratJalanSheet: suratJalanTab,
          unitSheet: unitTab,
          logSheet: legacyTabName,
          driverSheet: driverTab || undefined,
          vehiclePlateFilter: plateFilter || undefined,
        };
        const res = await mergeLogSheetIntoTripSheet(accessToken, activeConfig, legacyTabName);
        const addedNote =
          res.columnsAdded.length > 0
            ? `${res.columnsAdded.length} kolom disiapkan`
            : 'kolom sudah lengkap';
        const msg = `✓ Penggabungan selesai (${addedNote}, ${res.backfilledRows} baris disalin dari "${legacyTabName}").`;
        setStatusMsg(msg);
        onNotify(msg);
      },
    });
  };

  const requestResetTripStatuses = () => {
    if (!accessToken || !selectedMeta || !jadwalTab) {
      setErrorMsg('Pilih file Spreadsheet dan Tab Jadwal terlebih dahulu.');
      return;
    }

    const activePlate = isDriverLocked
      ? driverMapping?.vehiclePlate
      : plateFilter || undefined;

    setConfirmState({
      payload: {
        title: 'Reset Status Perjalanan & Check Out',
        description:
          'Mengosongkan riwayat check out gudang (Tgl/Waktu Berangkat, Koordinat/Foto CheckOut), data serah terima (Tanggal, Waktu, Koordinat, Penerima, Catatan, Foto), lead time, dan mengembalikan semua status dealer ke "Menunggu".',
        targetName: selectedMeta.title,
        details: [
          activePlate
            ? `Khusus armada Nopol: ${activePlate}`
            : 'Semua armada pada tab ' + jadwalTab,
          'Mengosongkan kolom check out, serah terima, foto & lead time pada tab Trip & Surat Jalan',
          'Mengubah Status stop kembali menjadi "Menunggu" dan menarik ulang data bersih ke aplikasi',
        ],
        confirmLabel: 'Reset & Muat Ulang',
      },
      action: async () => {
        const activeConfig: SheetConnectionConfig = {
          spreadsheetId: selectedMeta.spreadsheetId,
          spreadsheetTitle: selectedMeta.title,
          webViewLink:
            connection?.webViewLink ||
            `https://docs.google.com/spreadsheets/d/${selectedMeta.spreadsheetId}/edit`,
          jadwalSheet: jadwalTab,
          suratJalanSheet: suratJalanTab,
          unitSheet: unitTab,
          logSheet: logTab,
          driverSheet: driverTab || undefined,
          dealerSheet: dealerTab || undefined,
          vehiclePlateFilter: activePlate,
        };
        const res = await resetTripStatusesInSheet(accessToken, activeConfig, activePlate);
        onApplyImportedTrips([], 0, '');
        const jadwalRows = await readTripSheetValues(
          accessToken,
          selectedMeta.spreadsheetId,
          jadwalTab
        );
        const suratJalanRows = suratJalanTab
          ? await readSheetValues(accessToken, selectedMeta.spreadsheetId, suratJalanTab)
          : [];
        const unitRows = unitTab
          ? await readSheetValues(accessToken, selectedMeta.spreadsheetId, unitTab)
          : [];
        const dealerRows = dealerTab
          ? await readSheetValues(accessToken, selectedMeta.spreadsheetId, dealerTab)
          : [];
        const allMappings =
          driverTab && effectiveRole === 'admin'
            ? parseAllDriverMappings(
                await readSheetValues(accessToken, selectedMeta.spreadsheetId, driverTab)
              )
            : [];
        const { truckTrips, importedCount, primaryTripId } = parseSheetsToTrips(
          jadwalRows,
          unitRows,
          [],
          {
            vehiclePlateFilter: activePlate,
            driverMapping,
            allDriverMappings: allMappings,
            userEmailFilter: googleUser?.email || undefined,
            suratJalanRows,
            dealerRows,
          }
        );
        onApplyImportedTrips(truckTrips, importedCount, primaryTripId);
        setStatusMsg(
          `✓ ${res.resetRows} baris direset ke "Menunggu". Silakan lakukan Check Out Gudang dari Dashboard.`
        );
        onNotify('✓ Riwayat & status direset. Siap melakukan Check Out Gudang.');
      },
    });
  };

  const requestSaveCloudPrimarySheet = () => {
    if (!selectedMeta || !jadwalTab || !onSaveCloudPrimarySheet) return;

    const targetConfig: SheetConnectionConfig = {
      spreadsheetId: selectedMeta.spreadsheetId,
      spreadsheetTitle: selectedMeta.title,
      webViewLink:
        connection?.webViewLink ||
        `https://docs.google.com/spreadsheets/d/${selectedMeta.spreadsheetId}/edit`,
      jadwalSheet: jadwalTab,
      suratJalanSheet: suratJalanTab,
      unitSheet: unitTab,
      logSheet: logTab,
      driverSheet: driverTab || undefined,
      dealerSheet: dealerTab || undefined,
    };

    setConfirmState({
      payload: {
        title: 'Jadikan Sheet Utama Semua Driver',
        description:
          'Google Sheet ini akan disimpan di database pusat agar setiap driver yang login dengan Google otomatis terhubung tanpa perlu menempelkan link lagi.',
        targetName: selectedMeta.title,
        details: [
          `Tab Jadwal: ${jadwalTab} · Mapping Driver: ${driverTab || 'Belum dipilih'}`,
          'Driver cukup Sign in with Google di perangkat mana pun dan data langsung tersaring sesuai Master_Driver',
          'Admin dapat mengganti ke Google Sheet lain kapan saja lewat menu ini',
        ],
        confirmLabel: 'Simpan sebagai Sheet Utama',
      },
      action: async () => {
        await onSaveCloudPrimarySheet(targetConfig);
        setStatusMsg(
          `✓ "${selectedMeta.title}" disimpan di Cloud sebagai Google Sheet utama semua driver!`
        );
        onNotify(`✓ Sheet utama terpusat diperbarui ke "${selectedMeta.title}".`);
      },
    });
  };

  const requestClearCloudPrimarySheet = () => {
    if (!cloudPrimarySheet || !onClearCloudPrimarySheet) return;
    setConfirmState({
      payload: {
        title: 'Lepas Sheet Utama Terpusat',
        description:
          'Pengaturan Google Sheet terpusat akan dihapus dari database. Driver perlu memilih atau menempelkan link sheet secara manual hingga Admin mengatur ulang.',
        targetName: cloudPrimarySheet.spreadsheetTitle,
        details: [
          'Menghapus pointer Sheet utama di Cloud (data di Google Sheet Anda tidak ikut terhapus)',
        ],
        confirmLabel: 'Lepas Pengaturan Pusat',
      },
      action: async () => {
        await onClearCloudPrimarySheet();
        setStatusMsg('Pengaturan Google Sheet terpusat berhasil dilepas.');
        onNotify('Pengaturan Sheet utama terpusat telah dihapus.');
      },
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmState((prev) =>
      prev ? { ...prev, payload: { ...prev.payload, isLoading: true } } : null
    );
    setErrorMsg(null);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      setConfirmState(null);
      handleApiError(err);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[2200] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
        <div className="fixed inset-0" onClick={onClose} />

        <div className="relative z-10 w-full max-w-xl max-h-[88vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-xs sm:text-sm truncate">
                  Sinkronisasi Google Sheets & Drive
                </h2>
                <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                  {connection
                    ? `Terhubung: ${connection.spreadsheetTitle}`
                    : 'Hubungkan jadwal & log serah terima dengan Google Sheet'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
            {/* Step 1: Google Sign-In Status */}
            {needsAuth ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-3">
                <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-slate-900 text-sm">
                    Masuk dengan Akun Google Anda
                  </h3>
                  <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                    Masuk menggunakan Google agar aplikasi dapat melihat daftar Google Sheet di Google Drive Anda, memuat jadwal pengiriman, dan memperbarui log serah terima.
                  </p>
                </div>
                <div className="pt-1 flex justify-center">
                  <GoogleSignInButton
                    onClick={handleLoginClick}
                    disabled={isLoggingIn}
                    label={isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'}
                  />
                </div>
              </div>
            ) : (
              <>
                {/* Signed-in Banner */}
                <div className="flex items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 py-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {googleUser?.photoURL ? (
                      <img
                        src={googleUser.photoURL}
                        alt={googleUser.displayName || 'Google User'}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                        {(googleUser?.displayName || 'G')[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-xs truncate">
                        {googleUser?.displayName || 'Akun Google Terhubung'}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">
                        {googleUser?.email || 'Sesi Google Drive & Sheets Aktif'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGoogleLogout}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Putuskan</span>
                  </button>
                </div>

                {/* Centralized Cloud Sheet Banner */}
                <div className="p-2.5 bg-indigo-50/80 border border-indigo-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-indigo-950 font-bold text-[11px] min-w-0">
                      <Cloud className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">
                        {cloudPrimarySheet
                          ? `Sheet Utama Pusat: ${cloudPrimarySheet.spreadsheetTitle}`
                          : 'Sheet Utama Pusat (Cloud): Belum Diatur'}
                      </span>
                    </div>
                    {cloudPrimarySheet &&
                      selectedMeta?.spreadsheetId !== cloudPrimarySheet.spreadsheetId && (
                        <button
                          type="button"
                          onClick={() => handleInspectSpreadsheet(cloudPrimarySheet.spreadsheetId, false)}
                          disabled={isBusy}
                          className="px-2 py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded text-[10px] cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Pakai Sheet Pusat
                        </button>
                      )}
                  </div>
                  <p className="text-[10px] text-indigo-900/80 leading-relaxed">
                    {cloudPrimarySheet
                      ? 'Semua driver yang Sign in with Google otomatis menarik jadwal dari sheet ini tanpa menempelkan link.'
                      : isFirestoreAdmin
                      ? 'Pilih atau buat Google Sheet di bawah lalu klik "Jadikan Sheet Utama Semua Driver" agar driver tinggal login saja.'
                      : 'Admin belum menetapkan Google Sheet terpusat. Anda dapat memilih atau menempelkan link Google Sheet di bawah.'}
                  </p>
                  {cloudPrimarySheet && isFirestoreAdmin && onClearCloudPrimarySheet && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={requestClearCloudPrimarySheet}
                        disabled={isBusy}
                        className="text-[10px] font-semibold text-indigo-700 hover:text-red-600 cursor-pointer disabled:opacity-50"
                      >
                        Lepas Pengaturan Pusat
                      </button>
                    </div>
                  )}
                </div>

                {/* Error & Status Feedback */}
                {errorMsg && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-red-800 text-[11px]">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {statusMsg && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2 text-emerald-900 text-[11px]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{statusMsg}</span>
                  </div>
                )}

                {/* Step 2: Pilih Spreadsheet dari Google Drive atau ID / Buat Baru */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-xs">
                      1. Pilih File Google Sheet di Google Drive
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={requestCreateTemplate}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-[11px] cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Buat Template Baru</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadDriveFiles}
                        disabled={isLoadingFiles}
                        className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                        title="Segarkan daftar Google Drive"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Manual URL / ID input */}
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={manualInput}
                        onChange={(e) => setManualInput(e.target.value)}
                        placeholder="Tempel Link Google Sheet atau Spreadsheet ID..."
                        className="w-full pl-8 pr-2.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleInspectSpreadsheet(manualInput)}
                      disabled={isBusy || !manualInput.trim()}
                      className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      Buka ID
                    </button>
                  </div>

                  {/* Drive Spreadsheet List */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-36 overflow-y-auto divide-y divide-slate-100 bg-slate-50/40">
                    {isLoadingFiles ? (
                      <div className="p-3 text-center text-slate-500 text-[11px]">
                        Memuat daftar Google Sheet dari Drive...
                      </div>
                    ) : driveFiles.length === 0 ? (
                      <div className="p-3 text-center text-slate-500 text-[11px]">
                        Belum ada file Google Sheet ditemukan. Anda bisa klik <strong>Buat Template Baru</strong> atau tempel ID Sheet di atas.
                      </div>
                    ) : (
                      driveFiles.map((file) => {
                        const isSelected = selectedMeta?.spreadsheetId === file.id;
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => handleInspectSpreadsheet(file.id)}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-50 text-emerald-950'
                                : 'bg-white hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FileSpreadsheet
                                className={`w-4 h-4 shrink-0 ${
                                  isSelected ? 'text-emerald-600' : 'text-slate-400'
                                }`}
                              />
                              <span className="font-semibold text-xs truncate">
                                {file.name}
                              </span>
                              {file.shared && (
                                <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-semibold shrink-0">
                                  Dibagikan
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {isSelected ? 'Dipilih ✓' : 'Pilih'}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Step 3: Mapping Tab Sheet & Aksi Sinkronisasi */}
                {selectedMeta && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 block">
                          Spreadsheet Terpilih
                        </span>
                        <h4 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                          {selectedMeta.title}
                        </h4>
                      </div>
                      {connection?.webViewLink && (
                        <a
                          href={connection.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 shrink-0"
                        >
                          <span>Buka Sheet</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                          Tab Trip / Jadwal Pengiriman
                        </label>
                        <select
                          value={jadwalTab}
                          onChange={(e) =>
                            handleTabSelectionChange(
                              e.target.value,
                              suratJalanTab,
                              unitTab,
                              logTab,
                              driverTab
                            )
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {selectedMeta.sheets.map((s) => (
                            <option key={s.sheetId} value={s.title}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                          Tab Surat Jalan (Opsional)
                        </label>
                        <select
                          value={suratJalanTab}
                          onChange={(e) =>
                            handleTabSelectionChange(
                              jadwalTab,
                              e.target.value,
                              unitTab,
                              logTab,
                              driverTab
                            )
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          <option value="">-- Tidak Dipakai --</option>
                          {selectedMeta.sheets.map((s) => (
                            <option key={s.sheetId} value={s.title}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </div>



                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="block text-[10px] font-semibold text-slate-600">
                            Tab Master Dealer (Koordinat &amp; ETA)
                          </label>
                          {!dealerTab && (
                            <button
                              type="button"
                              onClick={requestAddMasterDealerTab}
                              disabled={isBusy}
                              className="text-[10px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer disabled:opacity-50"
                            >
                              + Buat Tab
                            </button>
                          )}
                        </div>
                        <select
                          value={dealerTab}
                          onChange={(e) =>
                            handleTabSelectionChange(
                              jadwalTab,
                              suratJalanTab,
                              unitTab,
                              logTab,
                              driverTab,
                              plateFilter,
                              e.target.value
                            )
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          <option value="">-- Tidak Dipakai --</option>
                          {selectedMeta.sheets.map((s) => (
                            <option key={s.sheetId} value={s.title}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                        {dealerTab && jadwalTab && (
                          <button
                            type="button"
                            onClick={requestApplyEtaFormulas}
                            disabled={isBusy}
                            className="mt-1.5 w-full px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded text-[10px] font-semibold cursor-pointer disabled:opacity-50 text-center"
                          >
                            Terapkan Rumus ETA ke Tab {jadwalTab}
                          </button>
                        )}
                      </div>

                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg p-2 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="block text-[10px] font-bold text-emerald-900">
                            Serah Terima &amp; Foto (Terpadu)
                          </span>
                          <p className="text-[10px] text-emerald-800/90 leading-snug">
                            Penerima, Catatan &amp; Foto Drive langsung disimpan ke tab{' '}
                            <strong>{jadwalTab || 'Trip'}</strong>.
                          </p>
                        </div>
                        {logTab && logTab !== jadwalTab && logTab !== suratJalanTab && (
                          <button
                            type="button"
                            onClick={() => requestMergeLegacyLogTab(logTab)}
                            disabled={isBusy}
                            className="w-full px-2 py-1 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[10px] font-semibold cursor-pointer disabled:opacity-50 text-center"
                          >
                            Gabung Data &ldquo;{logTab}&rdquo; → {jadwalTab}
                          </button>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="block text-[10px] font-semibold text-slate-600">
                            Tab Master Driver (Mapping Email)
                          </label>
                          {!driverTab && (
                            <button
                              type="button"
                              onClick={requestAddMasterDriverTab}
                              disabled={isBusy}
                              className="text-[10px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer disabled:opacity-50"
                            >
                              + Buat Tab
                            </button>
                          )}
                        </div>
                        <select
                          value={driverTab}
                          onChange={(e) =>
                            handleTabSelectionChange(
                              jadwalTab,
                              suratJalanTab,
                              unitTab,
                              logTab,
                              e.target.value
                            )
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          <option value="">-- Tidak Dipakai --</option>
                          {selectedMeta.sheets.map((s) => (
                            <option key={s.sheetId} value={s.title}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Status Validasi Master_Driver */}
                    {driverMapping && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2 text-emerald-950 text-[11px]">
                        <UserCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-bold">
                            Akun Terverifikasi: {driverMapping.driverName}{' '}
                            <span className="uppercase text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 ml-1">
                              {driverMapping.role}
                            </span>
                          </p>
                          <p className="text-[10px] text-emerald-800 mt-0.5">
                            {driverMapping.role === 'admin'
                              ? 'Akses penuh seluruh jadwal pengiriman & Nopol.'
                              : `Dedicated Nopol: ${driverMapping.vehiclePlate || '-'} · Gudang: ${
                                  driverMapping.warehouseName || 'Sesuai Jadwal'
                                }`}
                          </p>
                        </div>
                      </div>
                    )}

                    {driverMappingError && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-amber-900 text-[11px]">
                        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>{driverMappingError}</span>
                      </div>
                    )}

                    {/* Filter Khusus Driver (1 Nopol) */}
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Filter No. Pol Truk (Dedicated 1 Nopol)
                      </label>
                      {isDriverLocked ? (
                        <div className="w-full px-2.5 py-2 text-xs bg-slate-100 border border-slate-300 rounded-lg text-slate-800 font-semibold flex items-center justify-between gap-2">
                          <span>{driverMapping?.vehiclePlate}</span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                            <Lock className="w-3 h-3" />
                            <span>Terkunci sesuai Master_Driver</span>
                          </span>
                        </div>
                      ) : availablePlates.length > 0 ? (
                        <select
                          value={plateFilter}
                          onChange={(e) =>
                            handleTabSelectionChange(
                              jadwalTab,
                              suratJalanTab,
                              unitTab,
                              logTab,
                              driverTab,
                              e.target.value
                            )
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
                        >
                          <option value="">Semua Nopol (Seluruh Isi Sheet)</option>
                          {availablePlates.map((item) => (
                            <option key={item.plate} value={item.plate}>
                              {item.plate}
                              {item.driverName ? ` — ${item.driverName}` : ''}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={plateFilter}
                          onChange={(e) =>
                            handleTabSelectionChange(
                              jadwalTab,
                              suratJalanTab,
                              unitTab,
                              logTab,
                              driverTab,
                              e.target.value
                            )
                          }
                          placeholder="Kosongkan untuk semua Nopol, atau ketik No. Pol truk Anda..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      )}
                    </div>

                    <div
                      className={`grid grid-cols-1 ${
                        effectiveRole === 'admin' ? 'sm:grid-cols-2' : ''
                      } gap-2 pt-1`}
                    >
                      <button
                        type="button"
                        onClick={handleImportFromSheet}
                        disabled={isBusy || !jadwalTab || (hasDriverMappings && !driverMapping)}
                        className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Tarik Data ke Dashboard</span>
                      </button>

                      {effectiveRole === 'admin' && (
                        <button
                          type="button"
                          onClick={requestExportToSheet}
                          disabled={isBusy || !jadwalTab}
                          className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Kirim Jadwal ke Sheet</span>
                        </button>
                      )}
                    </div>

                    {isFirestoreAdmin && onSaveCloudPrimarySheet && (
                      <button
                        type="button"
                        onClick={requestSaveCloudPrimarySheet}
                        disabled={isBusy || !jadwalTab}
                        className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        <span>
                          {cloudPrimarySheet?.spreadsheetId === selectedMeta.spreadsheetId
                            ? 'Perbarui Pengaturan Sheet Utama Pusat (Cloud)'
                            : 'Jadikan Sheet Utama Semua Driver (Cloud)'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={requestResetTripStatuses}
                      disabled={isBusy || !jadwalTab}
                      className="w-full py-2 px-3 bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-semibold rounded-xl text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                      <span>Reset Riwayat Check Out &amp; Status ke Menunggu</span>
                    </button>

                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      Saat driver menekan <strong>Konfirmasi Check Out</strong>, aplikasi otomatis mengunggah foto ke Google Drive dan mencatat <em>Tgl_Berangkat</em>, <em>Waktu_Berangkat</em>, <em>Koordinat_CheckOut</em>, &amp; <em>Foto_CheckOut</em> di tab <strong>{jadwalTab || 'Trip'}</strong>{suratJalanTab ? <> serta memperbarui <strong>{suratJalanTab}</strong></> : ''}. Saat serah terima dealer, aplikasi mengunggah foto bukti ke Drive dan mencatat <em>Tgl_Serah_Terima</em>, <em>Waktu_Serah_Terima</em>, <em>Koordinat_Serah_Terima</em>, <em>Waktu_Tempuh</em>, <em>Nama_Penerima</em>, <em>Jabatan_Penerima</em>, <em>Catatan</em>, &amp; <em>Foto_Serah_Terima</em> langsung di tab <strong>{jadwalTab || 'Trip'}</strong>.
                    </p>

                    {connection?.lastSyncedAt && (
                      <p className="text-[10px] text-slate-500 text-right font-mono">
                        Terakhir sinkronisasi: {connection.lastSyncedAt}
                      </p>
                    )}
                  </div>
                )}

                {/* Collapsible Format Sheet Guide for Master_Driver & Master_Dealer */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <button
                    type="button"
                    onClick={() => setShowFormatGuide((prev) => !prev)}
                    className="w-full px-3 py-2.5 flex items-center justify-between text-left bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-slate-800 text-[11px]">
                      Format Kolom Master_Driver, Master_Dealer &amp; Rumus ETA
                    </span>
                    {showFormatGuide ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>

                  {showFormatGuide && (
                    <div className="p-3 space-y-3 border-t border-slate-200 text-[11px] text-slate-700">
                      <div className="space-y-1.5">
                        <p className="text-[10px] text-slate-600 leading-relaxed">
                          1. Tab <strong>Master_Dealer</strong> menyimpan lokasi koordinat &amp; waktu tempuh standar (format <code className="font-mono bg-slate-100 px-1 rounded">J:MM</code>, mis. <code className="font-mono bg-slate-100 px-1 rounded">1:30</code>) untuk menghitung kolom <strong>ETA</strong> di tab Trip (<code className="font-mono bg-slate-100 px-1 rounded">Waktu_Berangkat + Waktu_Tempuh_Standar</code>):
                        </p>

                        <div className="overflow-x-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-left text-[10px] border-collapse">
                            <thead className="bg-slate-100 text-slate-700 font-bold">
                              <tr>
                                {MASTER_DEALER_HEADERS.map((h) => (
                                  <th key={h} className="px-2 py-1.5 border-b border-slate-200 whitespace-nowrap">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-600 font-mono">
                              <tr>
                                <td className="px-2 py-1.5 whitespace-nowrap">DLR-001</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Honda Karawang Motor</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Karawang</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Jl. Tuparev No. 12</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Karawang</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">-6.3065, 107.3025</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">1:30</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[10px] text-slate-600 leading-relaxed">
                          2. Tab <strong>Master_Driver</strong> memetakan Email Google setiap driver ke No. Pol truk masing-masing:
                        </p>

                        <div className="overflow-x-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-left text-[10px] border-collapse">
                            <thead className="bg-slate-100 text-slate-700 font-bold">
                              <tr>
                                {MASTER_DRIVER_HEADERS.map((h) => (
                                  <th key={h} className="px-2 py-1.5 border-b border-slate-200 whitespace-nowrap">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-600 font-mono">
                              <tr>
                                <td className="px-2 py-1.5 whitespace-nowrap">driver1@gmail.com</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Budi Santoso</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">08123456789</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">B 9102 KXR</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">DAM Express</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Karawang</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">driver</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Aktif</td>
                              </tr>
                              <tr>
                                <td className="px-2 py-1.5 whitespace-nowrap">dispatcher@gmail.com</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Admin Logistik</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">08129876543</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">-</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">DAM</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Karawang</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">admin</td>
                                <td className="px-2 py-1.5 whitespace-nowrap">Aktif</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleCopyHeaders('dealer')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[10px] font-semibold cursor-pointer"
                        >
                          {copiedTab === 'dealer' ? (
                            <Check className="w-3 h-3 text-emerald-200" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedTab === 'dealer'
                              ? 'Header Master_Dealer Disalin!'
                              : 'Salin Header Master_Dealer'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyHeaders('master')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[10px] font-semibold cursor-pointer"
                        >
                          {copiedTab === 'master' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedTab === 'master'
                              ? 'Header Master_Driver Disalin!'
                              : 'Salin Header Master_Driver'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyHeaders('jadwal')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-[10px] font-semibold cursor-pointer"
                        >
                          {copiedTab === 'jadwal' ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedTab === 'jadwal'
                              ? 'Header Trip Disalin!'
                              : 'Salin Header Trip'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal for Write Operations */}
      <SheetConfirmDialog
        payload={confirmState?.payload || null}
        onConfirm={executeConfirmedAction}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
};
