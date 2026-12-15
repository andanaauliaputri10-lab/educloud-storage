import { ChevronRight, LogIn, Menu, Search, Upload } from 'lucide-react';
import type { FormEvent } from 'react';
import { getBucketDefinition } from '../lib/constants';
import type { ViewMode } from '../types/storage';

interface HeaderProps {
  view: ViewMode;
  globalSearchInput: string;
  isConfigured: boolean;
  isAdmin: boolean;
  isAuthenticated: boolean;
  onSearchInputChange: (val: string) => void;
  onSearchSubmit: () => void;
  onNavigate: (nextView: ViewMode) => void;
  onOpenMobileMenu: () => void;
  onOpenUpload: () => void;
  onOpenLogin: () => void;
}

export function Header({
  view,
  globalSearchInput,
  isConfigured,
  isAdmin,
  isAuthenticated,
  onSearchInputChange,
  onSearchSubmit,
  onNavigate,
  onOpenMobileMenu,
  onOpenUpload,
  onOpenLogin,
}: HeaderProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  const renderBreadcrumb = () => {
    if (view.type === 'dashboard') {
      return <span className="font-semibold text-slate-900 whitespace-nowrap">Dashboard</span>;
    }
    if (view.type === 'search') {
      return <span className="font-semibold text-slate-900 whitespace-nowrap">Pencarian Global</span>;
    }
    if (view.type === 'setup') {
      return <span className="font-semibold text-slate-900 whitespace-nowrap">Panduan &amp; SQL</span>;
    }

    const bucketDef = getBucketDefinition(view.bucketName);
    const segments = view.folderPath ? view.folderPath.split('/').filter(Boolean) : [];

    return (
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        <button
          type="button"
          onClick={() => onNavigate({ type: 'dashboard' })}
          className="text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          Bucket
        </button>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <button
          type="button"
          onClick={() => onNavigate({ type: 'bucket', bucketName: view.bucketName, folderPath: '' })}
          className={`truncate transition-colors hover:text-slate-900 ${
            segments.length === 0 ? 'font-semibold text-slate-900' : 'text-slate-500'
          }`}
          title={bucketDef.displayName}
        >
          {view.bucketName}
        </button>
        {segments.map((segment, index) => {
          const targetPath = segments.slice(0, index + 1).join('/');
          const isLast = index === segments.length - 1;
          return (
            <div key={targetPath} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    type: 'bucket',
                    bucketName: view.bucketName,
                    folderPath: targetPath,
                  })
                }
                className={`truncate transition-colors hover:text-slate-900 ${
                  isLast ? 'font-semibold text-slate-900' : 'text-slate-500'
                }`}
                title={segment}
              >
                {segment}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
          aria-label="Buka navigasi"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 overflow-hidden">{renderBreadcrumb()}</div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <form onSubmit={handleSubmit} className="relative hidden md:block">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={globalSearchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Cari file di semua bucket..."
            aria-label="Cari file di semua bucket"
            className="w-60 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 lg:w-72"
          />
        </form>

        {isConfigured && isAdmin ? (
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" />
            <span>Upload File</span>
          </button>
        ) : !isAuthenticated ? (
          <button
            type="button"
            onClick={onOpenLogin}
            disabled={!isConfigured}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
          >
            <LogIn className="h-4 w-4" />
            <span>Login Admin</span>
          </button>
        ) : null}
      </div>
    </header>
  );
}
