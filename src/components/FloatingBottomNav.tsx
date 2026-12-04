import React from 'react';
import { Home, FileText, Map as MapIcon, Truck, Shield, Search } from 'lucide-react';
import { UserRole } from '../types/logistics';

interface FloatingBottomNavProps {
  currentTab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public';
  userRole: UserRole;
  onNavigate: (tab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public') => void;
}

export const FloatingBottomNav: React.FC<FloatingBottomNavProps> = ({
  currentTab,
  userRole,
  onNavigate,
}) => {
  const navItems =
    userRole === 'public'
      ? [
          {
            id: 'public' as const,
            label: 'Lacak',
            icon: Search,
            isActive: currentTab === 'public',
          },
          {
            id: 'map' as const,
            label: 'Peta',
            icon: MapIcon,
            isActive: currentTab === 'map',
          },
        ]
      : [
          {
            id: 'dashboard' as const,
            label: 'Beranda',
            icon: Home,
            isActive: currentTab === 'dashboard',
          },
          {
            id: 'detail' as const,
            label: 'Detail',
            icon: FileText,
            isActive: currentTab === 'detail',
          },
          {
            id: 'map' as const,
            label: 'Peta',
            icon: MapIcon,
            isActive: currentTab === 'map',
          },
          ...(userRole === 'admin'
            ? [
                {
                  id: 'fleet' as const,
                  label: 'Truk',
                  icon: Truck,
                  isActive: currentTab === 'fleet',
                },
              ]
            : []),
          {
            id: 'profile' as const,
            label: 'Profil',
            icon: Shield,
            isActive: currentTab === 'profile',
          },
          {
            id: 'public' as const,
            label: 'Lacak',
            icon: Search,
            isActive: currentTab === 'public',
          },
        ];

  const gridColsClass =
    navItems.length === 2
      ? 'grid-cols-2'
      : navItems.length === 5
      ? 'grid-cols-5'
      : 'grid-cols-6';

  return (
    <nav
      role="navigation"
      aria-label="Navigasi Menu Bawah"
      className="shrink-0 w-full bg-white border-t border-slate-200 z-[1000] select-none shadow-[0_-2px_10px_rgba(15,23,42,0.05)]"
    >
      <div className={`w-full max-w-[1600px] mx-auto grid ${gridColsClass} h-14 px-1 sm:px-4`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors hover:bg-slate-50 active:bg-slate-100"
              title={`Buka Menu ${item.label}`}
            >
              {/* Indikator aktif menempel di tepi atas bar ala Tokopedia */}
              <span
                className={`absolute top-0 h-[3px] w-7 sm:w-8 rounded-b-full transition-opacity duration-150 ${
                  active ? 'bg-red-600 opacity-100' : 'opacity-0'
                }`}
              />
              <Icon
                className={`w-[19px] h-[19px] sm:w-[20px] sm:h-[20px] transition-colors ${
                  active ? 'text-red-600' : 'text-slate-500'
                }`}
                strokeWidth={active ? 2.4 : 1.9}
              />
              <span
                className={`text-[10px] sm:text-[11px] leading-none tracking-tight whitespace-nowrap transition-colors ${
                  active ? 'font-bold text-red-600' : 'font-medium text-slate-600'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
