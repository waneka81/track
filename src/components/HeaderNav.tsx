import React from 'react';
import { UserRole, RouteAlert } from '../types/logistics';
import { Truck, LogOut, Bell } from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';

interface HeaderNavProps {
  currentTab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public';
  onChangeTab: (tab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public') => void;
  userRole: UserRole;
  currentUser: string;
  onLogout: () => void;
  alerts: RouteAlert[];
  onAcknowledgeAlert: (id: string) => void;
  onSimulateNewAlert: (alert: RouteAlert) => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  currentTab,
  onChangeTab,
  userRole,
  currentUser,
  onLogout,
  alerts,
  onAcknowledgeAlert,
  onSimulateNewAlert,
}) => {
  return (
    <header className="sticky top-0 z-[1100] bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
        {/* Zone 1: Single text element wordmark */}
        <div
          onClick={() => onChangeTab('dashboard')}
          className="flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 select-none"
        >
          <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center font-bold shadow-sm">
            <Truck className="w-5 h-5" />
          </div>
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
            DAMTrack Express
          </span>
        </div>

        {/* Zone 2: 4-5 clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-semibold text-slate-600">
          <button
            onClick={() => onChangeTab('dashboard')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'dashboard'
                ? 'text-red-600 border-b-2 border-red-600 font-bold'
                : 'hover:text-slate-900'
            }`}
          >
            Dashboard
          </button>

          <button
            onClick={() => onChangeTab('detail')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'detail'
                ? 'text-red-600 border-b-2 border-red-600 font-bold'
                : 'hover:text-slate-900'
            }`}
          >
            Detail Pengiriman
          </button>

          <button
            onClick={() => onChangeTab('map')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'map'
                ? 'text-red-600 border-b-2 border-red-600 font-bold'
                : 'hover:text-slate-900'
            }`}
          >
            Peta Rute
          </button>

          <button
            onClick={() => onChangeTab('fleet')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'fleet'
                ? 'text-red-600 border-b-2 border-red-600 font-bold'
                : 'hover:text-slate-900'
            }`}
          >
            Armada Truk
          </button>

          <button
            onClick={() => onChangeTab('profile')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'profile'
                ? 'text-red-600 border-b-2 border-red-600 font-bold'
                : 'hover:text-slate-900'
            }`}
          >
            Profil Driver
          </button>

          <button
            onClick={() => onChangeTab('public')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
              currentTab === 'public'
                ? 'text-red-600 border-b-2 border-red-600 font-bold'
                : 'hover:text-slate-900'
            }`}
          >
            Lacak Publik
          </button>
        </nav>

        {/* Zone 3: 1 primary action or action cluster */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <NotificationCenter
            alerts={alerts}
            onAcknowledge={onAcknowledgeAlert}
            onSimulateNewAlert={onSimulateNewAlert}
          />

          <div className="hidden sm:flex items-center gap-2.5">
            <div className="flex flex-col text-right">
              <span className="text-xs font-bold text-slate-800 leading-none">
                {currentUser}
              </span>
              <span className="text-[10px] text-slate-500 capitalize">
                {userRole === 'driver' ? 'Driver Utama' : userRole === 'admin' ? 'Dispatcher Admin' : 'Public Visitor'}
              </span>
            </div>
            {userRole === 'driver' && (
              <div
                onClick={() => onChangeTab('profile')}
                className="w-8 h-8 rounded-full overflow-hidden shrink-0 cursor-pointer bg-slate-100 flex items-center justify-center aspect-square shadow-xs"
                title="Lihat Profil Pengemudi"
              >
                <img
                  src="/src/assets/images/driver_agus_santoso_1792571294637.jpg"
                  alt={currentUser}
                  className="w-full h-full rounded-full object-cover aspect-square block"
                />
              </div>
            )}
          </div>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Keluar / Ganti Akun"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>

      {/* Mobile Sub-Navigation Bar */}
      <div className="flex md:hidden overflow-x-auto px-4 py-2 bg-slate-50 border-t border-slate-200 gap-4 text-xs font-semibold text-slate-600 scrollbar-none">
        <button
          onClick={() => onChangeTab('dashboard')}
          className={`whitespace-nowrap shrink-0 ${
            currentTab === 'dashboard' ? 'text-red-600 font-bold' : ''
          }`}
        >
          Dashboard
        </button>
        <button
          onClick={() => onChangeTab('detail')}
          className={`whitespace-nowrap shrink-0 ${
            currentTab === 'detail' ? 'text-red-600 font-bold' : ''
          }`}
        >
          Detail
        </button>
        <button
          onClick={() => onChangeTab('map')}
          className={`whitespace-nowrap shrink-0 ${
            currentTab === 'map' ? 'text-red-600 font-bold' : ''
          }`}
        >
          Peta
        </button>
        <button
          onClick={() => onChangeTab('fleet')}
          className={`whitespace-nowrap shrink-0 ${
            currentTab === 'fleet' ? 'text-red-600 font-bold' : ''
          }`}
        >
          Truk
        </button>
        <button
          onClick={() => onChangeTab('profile')}
          className={`whitespace-nowrap shrink-0 ${
            currentTab === 'profile' ? 'text-red-600 font-bold' : ''
          }`}
        >
          Profil
        </button>
        <button
          onClick={() => onChangeTab('public')}
          className={`whitespace-nowrap shrink-0 ${
            currentTab === 'public' ? 'text-red-600 font-bold' : ''
          }`}
        >
          Lacak
        </button>
      </div>
    </header>
  );
};
