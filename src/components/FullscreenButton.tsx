import React, { useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Smartphone,
  Share,
  PlusSquare,
  MoreVertical,
  Download,
  X,
} from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface FullscreenButtonProps {
  variant?: 'header' | 'card';
}

export const FullscreenButton: React.FC<FullscreenButtonProps> = ({ variant = 'header' }) => {
  const { isFullscreen, isSupported, toggleFullscreen } = useFullscreen();
  const { isInstallable, isIOS, install } = usePWAInstall();
  const [showFallbackModal, setShowFallbackModal] = useState(false);

  if (!isSupported) {
    return null;
  }

  const handleClick = async () => {
    const ok = await toggleFullscreen();
    if (!ok) {
      setShowFallbackModal(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full py-2.5 px-3.5 glass-subsurface hover:bg-white/80 text-slate-800 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C24]"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 text-[#B91C24] shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 text-[#B91C24] shrink-0" />
          )}
          <span>
            {isFullscreen ? 'Keluar dari Mode Layar Penuh' : 'Buka Layar Penuh Sekarang'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-white bg-white/15 hover:bg-white/25 active:bg-white/30 backdrop-blur-md border border-white/30 rounded-full transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          title={isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh (Sembunyikan Kolom Alamat)'}
          aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 text-white shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 text-white shrink-0" />
          )}
        </button>
      )}

      {showFallbackModal && (
        <div className="fixed inset-0 z-[2600] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm text-slate-900">
          <div className="fixed inset-0" onClick={() => setShowFallbackModal(false)} />

          <div className="relative z-10 w-full max-w-sm glass-modal rounded-3xl overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-4 py-3.5 glass-header-bar text-white flex items-center justify-between border-b border-white/15">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 shrink-0" />
                <h3 className="font-bold text-sm">Mode Layar Penuh di HP</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFallbackModal(false)}
                className="p-1 text-white/80 hover:text-white rounded-lg cursor-pointer"
                aria-label="Tutup panduan layar penuh"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs text-slate-700 leading-relaxed">
              <p>
                Peramban atau jendela pratinjau ini membatasi mode layar penuh langsung. Gunakan cara berikut di HP:
              </p>

              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await install();
                    if (accepted) setShowFallbackModal(false);
                  }}
                  className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Pasang Aplikasi (Mode Standalone)</span>
                </button>
              )}

              {isIOS ? (
                <div className="glass-subsurface rounded-2xl p-3 space-y-2 text-slate-800">
                  <p className="font-bold text-slate-900">iPhone / iPad (Safari):</p>
                  <ol className="list-decimal pl-4 space-y-1.5">
                    <li>
                      Ketuk tombol <span className="inline-flex items-center gap-1 font-semibold"><Share className="w-3.5 h-3.5 text-sky-600" /> Bagikan</span> di Safari.
                    </li>
                    <li>
                      Pilih <span className="inline-flex items-center gap-1 font-semibold"><PlusSquare className="w-3.5 h-3.5 text-[#B91C24]" /> Tambah ke Layar Utama</span>.
                    </li>
                    <li>Buka aplikasi dari ikon di layar utama HP.</li>
                  </ol>
                </div>
              ) : (
                <div className="glass-subsurface rounded-2xl p-3 space-y-2 text-slate-800">
                  <p className="font-bold text-slate-900">Android (Google Chrome):</p>
                  <ol className="list-decimal pl-4 space-y-1.5">
                    <li>Buka link langsung di aplikasi <strong>Chrome</strong> (bukan jendela pratinjau).</li>
                    <li>
                      Ketuk ikon layar penuh di pojok kanan atas, atau ketuk menu <span className="inline-flex items-center gap-0.5 font-semibold"><MoreVertical className="w-3.5 h-3.5" /> ⋮</span> → <strong>Tambahkan ke layar utama → Instal</strong>.
                    </li>
                  </ol>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowFallbackModal(false)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
