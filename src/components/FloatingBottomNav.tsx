import React from 'react';
import { Home, FileText, Map as MapIcon, Truck, User, Search } from 'lucide-react';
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
            icon: User,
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
      : navItems.length === 4
      ? 'grid-cols-4'
      : navItems.length === 5
      ? 'grid-cols-5'
      : 'grid-cols-6';

  return (
    <nav
      role="navigation"
      aria-label="Navigasi Menu Bawah"
      className="shrink-0 w-full bg-white rounded-t-2xl sm:rounded-none border-t border-slate-200/80 z-[1000] select-none shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
    >
      <div className={`w-full max-w-6xl mx-auto grid ${gridColsClass} h-16 px-1.5 sm:px-6`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] my-1 rounded-2xl cursor-pointer transition-colors ${
                active
                  ? 'bg-red-50/75 text-[#B91C24]'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
              title={`Buka Menu ${item.label}`}
            >
              <span
                className={`absolute top-0 h-[3px] w-10 rounded-b-full transition-opacity duration-150 ${
                  active ? 'bg-[#B91C24] opacity-100' : 'opacity-0'
                }`}
              />
              <Icon
                className={`w-[22px] h-[22px] transition-colors ${
                  active ? 'text-[#B91C24]' : 'text-slate-500'
                }`}
                strokeWidth={active ? 2.2 : 1.8}
              />
              <span
                className={`text-[11px] leading-none tracking-tight whitespace-nowrap transition-colors ${
                  active ? 'font-bold text-[#B91C24]' : 'font-medium text-slate-600'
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
