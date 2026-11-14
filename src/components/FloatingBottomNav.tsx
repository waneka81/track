import React from 'react';
import { FileText, Map as MapIcon, Truck, Shield } from 'lucide-react';

interface FloatingBottomNavProps {
  currentTab: 'dashboard' | 'detail' | 'map' | 'fleet' | 'profile' | 'public';
  onNavigate: (tab: 'detail' | 'map' | 'fleet' | 'profile') => void;
}

export const FloatingBottomNav: React.FC<FloatingBottomNavProps> = ({
  currentTab,
  onNavigate,
}) => {
  const navItems = [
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
    {
      id: 'fleet' as const,
      label: 'Truk',
      icon: Truck,
      isActive: currentTab === 'fleet',
    },
    {
      id: 'profile' as const,
      label: 'Profil',
      icon: Shield,
      isActive: currentTab === 'profile',
    },
  ];

  return (
    <div
      role="navigation"
      aria-label="Navigasi Menu Cepat"
      className="fixed bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-1.25rem)] max-w-lg z-[1000] pointer-events-auto select-none"
    >
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-[0_8px_30px_rgb(0,0,0,0.14)] p-1.5 sm:p-2">
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.isActive;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1.5 sm:py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center gap-1 group cursor-pointer border ${
                  active
                    ? 'bg-red-50/90 border-red-300 ring-2 ring-red-500/20 shadow-xs'
                    : 'bg-slate-50/90 hover:bg-red-50/70 active:bg-red-100/60 border-slate-200/80 hover:border-red-200'
                }`}
                title={`Buka Menu ${item.label}`}
              >
                {/* Icon box merah */}
                <div
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs group-hover:scale-105 transition-transform ${
                    active ? 'ring-2 ring-red-400 ring-offset-1' : ''
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>

                {/* Tulisan nama menu dibawah icon */}
                <span
                  className={`text-[11px] sm:text-xs text-center leading-tight transition-colors ${
                    active
                      ? 'font-extrabold text-red-600'
                      : 'font-bold text-slate-800 group-hover:text-red-600'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
