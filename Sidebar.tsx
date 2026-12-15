import {
  Archive,
  BookOpen,
  Briefcase,
  Cloud,
  Database,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { MANDATORY_BUCKETS, formatBytes } from '../lib/constants';
import type { BucketName, BucketStats, ViewMode } from '../types/storage';

interface SidebarProps {
  view: ViewMode;
  bucketStats: BucketStats[];
  totalBytes: number;
  userEmail: string | null;
  isAdmin: boolean;
  isConfigured: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (nextView: ViewMode) => void;
  onOpenLogin: () => void;
  onSignOut: () => void;
}

function getBucketIcon(name: BucketName) {
  switch (name) {
    case 'bucket-akademik':
      return GraduationCap;
    case 'bucket-dosen':
      return Users;
    case 'bucket-materi':
      return BookOpen;
    case 'bucket-administrasi':
      return Briefcase;
    case 'bucket-arsip':
      return Archive;
  }
}

export function Sidebar({
  view,
  bucketStats,
  totalBytes,
  userEmail,
  isAdmin,
  isConfigured,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onOpenLogin,
  onSignOut,
}: SidebarProps) {
  const statsMap = new Map<BucketName, BucketStats>(bucketStats.map((b) => [b.name, b]));

  const navigateAndClose = (nextView: ViewMode) => {
    onNavigate(nextView);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
        <button
          type="button"
          onClick={() => navigateAndClose({ type: 'dashboard' })}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-lg"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Cloud className="h-4.5 w-4.5" strokeWidth={2} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            EduCloud Storage
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Tutup navigasi"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-5">
        <nav aria-label="Menu utama" className="space-y-1">
          <button
            type="button"
            onClick={() => navigateAndClose({ type: 'dashboard' })}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              view.type === 'dashboard'
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose({ type: 'search' })}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              view.type === 'search'
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Search className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>Pencarian Global</span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose({ type: 'setup' })}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              view.type === 'setup'
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Settings2 className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>Panduan &amp; SQL</span>
          </button>
        </nav>

        <div className="mt-7">
          <p className="px-3 pb-2 text-xs font-medium text-slate-500">Cloud Buckets</p>
          <nav aria-label="Daftar bucket" className="space-y-1">
            {MANDATORY_BUCKETS.map((bucket) => {
              const Icon = getBucketIcon(bucket.name);
              const stats = statsMap.get(bucket.name);
              const isActive = view.type === 'bucket' && view.bucketName === bucket.name;

              return (
                <button
                  key={bucket.name}
                  type="button"
                  onClick={() =>
                    navigateAndClose({
                      type: 'bucket',
                      bucketName: bucket.name,
                      folderPath: '',
                    })
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? 'bg-emerald-50 font-medium text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{bucket.name}</span>
                  </span>
                  {isConfigured && stats ? (
                    <span
                      className={`text-xs tabular-nums shrink-0 ${
                        isActive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {stats.fileCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Storage summary */}
        <div className="mt-7 border-t border-slate-100 px-3 pt-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" />
              Total terpakai
            </span>
            <span className="font-mono font-medium text-slate-800 tabular-nums">
              {isConfigured ? formatBytes(totalBytes) : 'Belum terhubung'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
            Batas unggah 25 MB per file (PDF, DOCX, XLSX, JPG).
          </p>
        </div>
      </div>

      {/* Auth Footer */}
      <div className="shrink-0 border-t border-slate-200 p-4">
        {userEmail ? (
          <div className="space-y-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${isAdmin ? 'text-emerald-600' : 'text-amber-600'}`} />
                <span className="truncate">{isAdmin ? 'Administrator' : 'Akses Baca'}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-500" title={userEmail}>
                {userEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs leading-relaxed text-slate-500">
              Mode publik hanya baca. Masuk untuk mengelola folder dan file.
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              disabled={!isConfigured}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5" />
              Login Admin
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-slate-200 lg:block">
        {navContent}
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-slate-200 shadow-xl">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
