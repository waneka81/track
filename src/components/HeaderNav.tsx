import React from 'react';
import { UserRole, RouteAlert } from '../types/logistics';
import { Truck, LogOut, LogIn, FileSpreadsheet } from 'lucide-react';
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
  onLogout,
  alerts,
  onAcknowledgeAlert,
  onOpenSheetsSync,
  isSheetConnected,
}) => {
  return (
    <header className="shrink-0 z-[1100] bg-gradient-to-r from-[#B91C24] via-[#AC1820] to-[#98131A] text-white">
      <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 h-14">
        {/* Zone 1: Brand Logo & Title */}
        <button
          type="button"
          onClick={() => onChangeTab(userRole === 'public' ? 'public' : 'dashboard')}
          className="flex items-center gap-2 sm:gap-2.5 cursor-pointer whitespace-nowrap shrink-0 select-none text-left min-w-0"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white text-[#B91C24] flex items-center justify-center shadow-xs shrink-0">
            <Truck className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.2} />
          </div>
          <span className="font-display text-[15px] sm:text-lg font-bold tracking-tight text-white truncate">
            DAMTrack Express
          </span>
        </button>

        {/* Zone 2: Clean Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-white/80">
          {userRole !== 'public' && (
            <>
              <button
                type="button"
                onClick={() => onChangeTab('dashboard')}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  currentTab === 'dashboard'
                    ? 'text-white border-b-2 border-white font-bold'
                    : 'hover:text-white'
                }`}
              >
                Beranda
              </button>

              <button
                type="button"
                onClick={() => onChangeTab('detail')}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  currentTab === 'detail'
                    ? 'text-white border-b-2 border-white font-bold'
                    : 'hover:text-white'
                }`}
              >
                Detail
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onChangeTab('map')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'map'
                ? 'text-white border-b-2 border-white font-bold'
                : 'hover:text-white'
            }`}
          >
            Peta
          </button>

          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => onChangeTab('fleet')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                currentTab === 'fleet'
                  ? 'text-white border-b-2 border-white font-bold'
                  : 'hover:text-white'
              }`}
            >
              Truk
            </button>
          )}

          {userRole !== 'public' && (
            <button
              type="button"
              onClick={() => onChangeTab('profile')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                currentTab === 'profile'
                  ? 'text-white border-b-2 border-white font-bold'
                  : 'hover:text-white'
              }`}
            >
              Profil
            </button>
          )}

          <button
            type="button"
            onClick={() => onChangeTab('public')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'public'
                ? 'text-white border-b-2 border-white font-bold'
                : 'hover:text-white'
            }`}
          >
            Lacak
          </button>
        </nav>

        {/* Zone 3: Simplified Header Actions (No Profile Button, Visible Login/Logout in Portrait) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSheetsSync}
            className={`flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] sm:min-h-[38px] px-2 sm:px-3 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSheetConnected
                ? 'bg-white text-slate-900 hover:bg-red-50 shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/25 border border-white/25'
            }`}
            title="Sinkronisasi Google Sheet & Google Drive"
            aria-label="Sinkronisasi Google Sheet"
          >
            <FileSpreadsheet
              className={`w-4 h-4 ${isSheetConnected ? 'text-emerald-600' : 'text-white'}`}
            />
            <span className="hidden sm:inline">Sheet</span>
          </button>

          {userRole !== 'public' && (
            <NotificationCenter
              alerts={alerts}
              onAcknowledge={onAcknowledgeAlert}
              inverted
            />
          )}

          <button
            type="button"
            onClick={onLogout}
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-white bg-white/15 hover:bg-white/25 active:bg-white/30 border border-white/25 rounded-full transition-colors cursor-pointer shrink-0"
            title={userRole === 'public' ? 'Masuk ke Akun' : 'Keluar / Ganti Akun'}
            aria-label={userRole === 'public' ? 'Masuk' : 'Keluar'}
          >
            {userRole === 'public' ? (
              <LogIn className="w-4 h-4 text-white shrink-0" />
            ) : (
              <LogOut className="w-4 h-4 text-white shrink-0" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
