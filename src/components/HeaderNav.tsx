import React from 'react';
import { UserRole, RouteAlert } from '../types/logistics';
import { Truck, LogOut, FileSpreadsheet, Search } from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';

interface HeaderNavProps {
  currentTab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public';
  onChangeTab: (tab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public') => void;
  userRole: UserRole;
  currentUser: string;
  googlePhotoUrl?: string | null;
  onLogout: () => void;
  alerts: RouteAlert[];
  onAcknowledgeAlert: (id: string) => void;
  onOpenSheetsSync: () => void;
  isSheetConnected: boolean;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  currentTab,
  onChangeTab,
  userRole,
  currentUser,
  googlePhotoUrl,
  onLogout,
  alerts,
  onAcknowledgeAlert,
  onOpenSheetsSync,
  isSheetConnected,
}) => {
  return (
    <header className="shrink-0 z-[1100] bg-red-600 text-white shadow-xs">
      <div className="w-full max-w-[1600px] mx-auto flex items-center justify-between gap-3 sm:gap-6 px-3 sm:px-5 lg:px-6 h-13 sm:h-14">
        {/* Zone 1: Inverted Brand Lockup (White logo mark & white wordmark on red) */}
        <div
          onClick={() => onChangeTab(userRole === 'public' ? 'public' : 'dashboard')}
          className="flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 select-none"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white text-red-600 flex items-center justify-center font-bold shadow-xs">
            <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="text-[15px] sm:text-lg font-extrabold tracking-tight text-white">
            DAMTrack Express
          </span>
        </div>

        {/* Zone 2: Role-based single-line navigation links on desktop */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-xs sm:text-sm font-semibold text-red-100">
          {userRole !== 'public' && (
            <>
              <button
                onClick={() => onChangeTab('dashboard')}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  currentTab === 'dashboard'
                    ? 'text-white border-b-2 border-white font-bold'
                    : 'hover:text-white'
                }`}
              >
                Dashboard
              </button>

              <button
                onClick={() => onChangeTab('detail')}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  currentTab === 'detail'
                    ? 'text-white border-b-2 border-white font-bold'
                    : 'hover:text-white'
                }`}
              >
                Detail Pengiriman
              </button>
            </>
          )}

          <button
            onClick={() => onChangeTab('map')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'map'
                ? 'text-white border-b-2 border-white font-bold'
                : 'hover:text-white'
            }`}
          >
            Peta Rute
          </button>

          {userRole === 'admin' && (
            <button
              onClick={() => onChangeTab('fleet')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                currentTab === 'fleet'
                  ? 'text-white border-b-2 border-white font-bold'
                  : 'hover:text-white'
              }`}
            >
              Armada Truk
            </button>
          )}

          {userRole !== 'public' && (
            <button
              onClick={() => onChangeTab('profile')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                currentTab === 'profile'
                  ? 'text-white border-b-2 border-white font-bold'
                  : 'hover:text-white'
              }`}
            >
              Profil Driver
            </button>
          )}

          <button
            onClick={() => onChangeTab('public')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'public'
                ? 'text-white border-b-2 border-white font-bold'
                : 'hover:text-white'
            }`}
          >
            Lacak Publik
          </button>
        </nav>

        {/* Zone 3: High-contrast actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {userRole !== 'public' && (
            <button
              type="button"
              onClick={() => onChangeTab('public')}
              className={`md:hidden p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
                currentTab === 'public'
                  ? 'bg-white text-red-600'
                  : 'text-white hover:bg-red-700/80'
              }`}
              title="Lacak Pengiriman"
              aria-label="Lacak Pengiriman"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSheetsSync}
            className={`relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSheetConnected
                ? 'bg-white text-red-700 border-white hover:bg-red-50'
                : 'bg-red-700/70 text-white border-red-400/50 hover:bg-red-700'
            }`}
            title="Sinkronisasi Google Sheet & Google Drive"
          >
            <FileSpreadsheet
              className={`w-4 h-4 ${isSheetConnected ? 'text-emerald-600' : 'text-white'}`}
            />
            <span className="hidden sm:inline">Google Sheet</span>
            {isSheetConnected && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            )}
          </button>

          {userRole !== 'public' && (
            <NotificationCenter
              alerts={alerts}
              onAcknowledge={onAcknowledgeAlert}
              inverted
            />
          )}

          <div className="hidden sm:flex items-center gap-2">
            <div className="flex flex-col text-right">
              <span className="text-[13px] font-bold text-white leading-none">
                {currentUser}
              </span>
              <span className="text-[11px] text-red-100 capitalize mt-0.5">
                {userRole === 'driver' ? 'Driver' : userRole === 'admin' ? 'Dispatcher Admin' : 'Lacak Publik'}
              </span>
            </div>
            <div
              onClick={() => {
                if (userRole !== 'public') {
                  onChangeTab('profile');
                }
              }}
              className={`w-8 h-8 rounded-full overflow-hidden shrink-0 bg-white text-red-600 font-bold text-xs flex items-center justify-center aspect-square ring-2 ring-white/40 shadow-xs ${
                userRole !== 'public' ? 'cursor-pointer' : 'cursor-default'
              }`}
              title={userRole !== 'public' ? 'Lihat Profil Pengemudi' : 'Lacak Publik'}
            >
              {googlePhotoUrl ? (
                <img
                  src={googlePhotoUrl}
                  alt={currentUser}
                  className="w-full h-full rounded-full object-cover aspect-square block"
                />
              ) : (
                <span>{(currentUser || 'U').slice(0, 2).toUpperCase()}</span>
              )}
            </div>
          </div>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-semibold text-white bg-red-700/70 hover:bg-red-700 border border-red-400/40 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Keluar / Ganti Akun"
          >
            <LogOut className="w-3.5 h-3.5 text-white" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
