import {
  Archive,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Database,
  Download,
  Eye,
  GraduationCap,
  RefreshCw,
  Settings2,
  Users,
} from 'lucide-react';
import { formatBytes, formatDateID } from '../lib/constants';
import type { BucketName, DashboardSummary, FileRecord } from '../types/storage';
import { FileTypeIcon } from './FileTypeIcon';
import { StatCards } from './StatCards';

interface DashboardViewProps {
  summary: DashboardSummary | null;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  onRefresh: () => void;
  onOpenBucket: (bucketName: BucketName) => void;
  onOpenSetup: () => void;
  onPreviewFile: (file: FileRecord) => void;
  onDownloadFile: (file: FileRecord) => void;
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

export function DashboardView({
  summary,
  loading,
  error,
  isConfigured,
  onRefresh,
  onOpenBucket,
  onOpenSetup,
  onPreviewFile,
  onDownloadFile,
}: DashboardViewProps) {
  const maxBytes = Math.max(
    1,
    ...(summary?.buckets.map((bucket) => bucket.totalBytes) ?? [1]),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Intro heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            Ringkasan Penyimpanan Cloud
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola lima bucket dokumen institusi dengan metadata PostgreSQL dan objek Supabase Storage.
          </p>
        </div>
        {isConfigured ? (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap sm:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSetup}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap sm:self-auto"
          >
            <Settings2 className="h-4 w-4" />
            Buka Panduan Setup
          </button>
        )}
      </div>

      {/* Configuration Notice when env vars missing */}
      {!isConfigured ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <h2 className="text-sm font-semibold text-amber-950">
                  Koneksi Supabase Belum Dikonfigurasi
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-amber-900/90">
                  Isi <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">VITE_SUPABASE_URL</code> dan{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">VITE_SUPABASE_ANON_KEY</code>{' '}
                  pada file <code className="font-mono text-xs">.env</code> atau Environment Variables Vercel, lalu jalankan script SQL di folder{' '}
                  <code className="font-mono text-xs">supabase/</code>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSetup}
              className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-100/60 whitespace-nowrap shrink-0"
            >
              Lihat Script SQL
            </button>
          </div>
        </div>
      ) : null}

      {/* Error banner */}
      {isConfigured && error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p className="font-medium">Gagal memuat data dari Supabase</p>
          <p className="mt-1 text-rose-700">{error}</p>
        </div>
      ) : null}

      {/* Stat Cards */}
      <StatCards
        totalBuckets={summary?.totalBuckets ?? 5}
        totalFolders={summary?.totalFolders ?? 0}
        totalFiles={summary?.totalFiles ?? 0}
        totalBytes={summary?.totalBytes ?? 0}
        loading={loading}
        isConfigured={isConfigured}
      />

      {/* Five Mandatory Buckets */}
      <section aria-labelledby="buckets-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="buckets-heading" className="text-base font-semibold text-slate-900">
            Lima Bucket Institusi
          </h2>
          <span className="text-xs text-slate-500">Klik bucket untuk menelusuri folder</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(summary?.buckets ?? []).map((bucket) => {
            const Icon = getBucketIcon(bucket.name);
            const sharePercent =
              summary && summary.totalBytes > 0
                ? Math.round((bucket.totalBytes / summary.totalBytes) * 100)
                : 0;

            return (
              <button
                key={bucket.name}
                type="button"
                onClick={() => onOpenBucket(bucket.name)}
                className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 text-left transition-all duration-150 hover:border-emerald-300 hover:shadow-sm"
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-emerald-600" />
                </div>

                <h3 className="mt-4 font-mono text-sm font-semibold text-slate-900">
                  {bucket.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {bucket.description}
                </p>

                <div className="mt-auto pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      {isConfigured
                        ? `${bucket.folderCount} folder · ${bucket.fileCount} file`
                        : 'Struktur siap di SQL'}
                    </span>
                    <span className="font-mono font-medium text-slate-700">
                      {isConfigured ? formatBytes(bucket.totalBytes) : '—'}
                    </span>
                  </div>
                  {isConfigured ? (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${bucket.totalBytes > 0 ? Math.max(4, Math.round((bucket.totalBytes / maxBytes) * 100)) : 0}%` }}
                        title={`${sharePercent}% dari total penyimpanan`}
                      />
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Uploads Table */}
      <section aria-labelledby="recent-heading" className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="recent-heading" className="text-base font-semibold text-slate-900">
              File Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Delapan dokumen terakhir yang diunggah ke seluruh bucket.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100 px-5">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-4 py-3.5">
                <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-52 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-36 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-3.5 w-16 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : !isConfigured ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Hubungkan Supabase untuk menampilkan file terbaru secara langsung.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Aplikasi tidak menggunakan data dummy sebagai pengganti database.
            </p>
          </div>
        ) : !summary || summary.recentFiles.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">Belum ada file yang diunggah.</p>
            <p className="mt-1 text-xs text-slate-500">
              Login sebagai administrator lalu pilih bucket atau tekan Upload File untuk mulai menyimpan dokumen.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Nama File</th>
                  <th className="px-4 py-3">Bucket / Folder</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3 text-right">Ukuran</th>
                  <th className="px-4 py-3">Tanggal Upload</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.recentFiles.map((file) => (
                  <tr key={file.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon fileType={file.file_type} size="sm" />
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          className="max-w-[260px] truncate text-left font-medium text-slate-900 hover:text-emerald-700"
                          title={file.file_name}
                        >
                          {file.file_name}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="font-mono text-slate-800">{file.bucket_name}</span>
                      <span className="mx-1 text-slate-300">/</span>
                      <span>{file.folder_path || 'root'}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{file.file_type}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {formatBytes(file.file_size)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateID(file.created_at)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          title="Preview file"
                          aria-label={`Preview ${file.file_name}`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadFile(file)}
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-emerald-700"
                          title="Unduh file"
                          aria-label={`Unduh ${file.file_name}`}
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
