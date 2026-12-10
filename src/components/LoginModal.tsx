import React, { useState } from 'react';
import { UserRole } from '../types/logistics';
import { Truck, Lock, User, ArrowRight, Eye, EyeOff, Building2, Search } from 'lucide-react';
import { playNotificationChime } from '../utils/audio';
import { GoogleSignInButton } from './GoogleSignInButton';

interface LoginModalProps {
  onLogin: (role: UserRole, username: string) => void;
  onGoogleLogin: (role: UserRole) => Promise<void>;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onLogin, onGoogleLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('driver');
  const [errorMsg, setErrorMsg] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setErrorMsg('Silakan masukkan nama pengguna');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Silakan masukkan kata sandi');
      return;
    }
    playNotificationChime('info');
    onLogin(selectedRole, username.trim());
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col relative overflow-x-hidden">
      {/* Top Crimson Brand Header */}
      <div className="w-full bg-gradient-to-r from-[#DC1E28] via-[#CF1721] to-[#B5121B] pt-10 pb-20 px-4 text-center text-white">
        <div className="max-w-md mx-auto">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white text-[#DC1E28] shadow-md mb-3.5">
            <Truck className="w-8 h-8" strokeWidth={2.2} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            DAMTrack Express
          </h1>
          <p className="mt-1.5 text-sm text-red-100 max-w-sm mx-auto">
            Monitoring Distribusi Sepeda Motor Terintegrasi Google Sheets
          </p>
        </div>
      </div>

      {/* Overlapping Clean Login Card */}
      <div className="relative z-10 w-full max-w-md mx-auto px-4 -mt-12 pb-10">
        <div className="bg-white py-6 px-5 sm:px-7 shadow-[0_8px_30px_rgba(15,23,42,0.08)] rounded-3xl border border-slate-100 space-y-5">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-2">
              Pilih Peran Akses
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('driver');
                  setErrorMsg('');
                }}
                className={`min-h-[44px] py-2 px-2 text-xs sm:text-[13px] font-bold rounded-xl border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedRole === 'driver'
                    ? 'bg-[#DC1E28] text-white border-[#DC1E28] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Truck className="w-3.5 h-3.5 shrink-0" />
                <span>Driver</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('admin');
                  setErrorMsg('');
                }}
                className={`min-h-[44px] py-2 px-2 text-xs sm:text-[13px] font-bold rounded-xl border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedRole === 'admin'
                    ? 'bg-[#DC1E28] text-white border-[#DC1E28] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('public');
                  setErrorMsg('');
                }}
                className={`min-h-[44px] py-2 px-2 text-xs sm:text-[13px] font-bold rounded-xl border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedRole === 'public'
                    ? 'bg-[#DC1E28] text-white border-[#DC1E28] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Lacak</span>
              </button>
            </div>
          </div>

          {/* Primary Google Sign-In */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-center space-y-2.5">
            <p className="text-xs sm:text-[13px] font-bold text-slate-800">
              Masuk dengan Akun Google untuk Memuat Data Google Sheets
            </p>
            <div className="flex justify-center">
              <GoogleSignInButton
                onClick={async () => {
                  setIsGoogleLoading(true);
                  setErrorMsg('');
                  try {
                    playNotificationChime('info');
                    await onGoogleLogin(selectedRole);
                  } catch (err: any) {
                    setErrorMsg(
                      err?.message || 'Gagal masuk dengan Google. Silakan coba lagi.'
                    );
                  } finally {
                    setIsGoogleLoading(false);
                  }
                }}
                disabled={isGoogleLoading}
                label={isGoogleLoading ? 'Menghubungkan...' : 'Sign in with Google'}
              />
            </div>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-xs font-medium text-slate-400 whitespace-nowrap">
              atau masuk manual
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          <form className="space-y-3" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Pengguna
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan nama pengguna"
                  className="w-full pl-10 pr-3 py-2.5 text-sm font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#DC1E28] bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kata Sandi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-10 py-2.5 text-sm font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#DC1E28] bg-slate-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-[#DC1E28] font-bold">{errorMsg}</p>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm sm:text-[15px] rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Masuk ke Aplikasi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
