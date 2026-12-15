import { Download, Eye, Pencil, Search, Trash2 } from 'lucide-react';
import {
  MANDATORY_BUCKETS,
  SUPPORTED_FILE_TYPES,
  formatBytes,
  formatDateID,
} from '../lib/constants';
import type {
  BucketName,
  FileRecord,
  SearchFilters,
  SupportedFileType,
} from '../types/storage';
import { FileTypeIcon } from './FileTypeIcon';

interface GlobalSearchViewProps {
  filters: SearchFilters;
  results: FileRecord[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  isAdmin: boolean;
  onFiltersChange: (next: SearchFilters) => void;
  onOpenFolder: (bucketName: BucketName, folderPath: string) => void;
  onPreviewFile: (file: FileRecord) => void;
  onDownloadFile: (file: FileRecord) => void;
  onRenameFile: (file: FileRecord) => void;
  onDeleteFile: (file: FileRecord) => void;
}

export function GlobalSearchView({
  filters,
  results,
  loading,
  error,
  isConfigured,
  isAdmin,
  onFiltersChange,
  onOpenFolder,
  onPreviewFile,
  onDownloadFile,
  onRenameFile,
  onDeleteFile,
}: GlobalSearchViewProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Pencarian Global
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cari dokumen berdasarkan nama di seluruh bucket dan folder EduCloud Storage.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
              placeholder="Ketik nama file yang dicari..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={filters.bucketName}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  bucketName: e.target.value as BucketName | 'ALL',
                })
              }
              aria-label="Filter bucket"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="ALL">Semua bucket</option>
              {MANDATORY_BUCKETS.map((bucket) => (
                <option key={bucket.name} value={bucket.name}>
                  {bucket.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={filters.fileType}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  fileType: e.target.value as SupportedFileType | 'ALL',
                })
              }
              aria-label="Filter jenis file"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="ALL">Semua format</option>
              {SUPPORTED_FILE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {/* Results Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-800">
            Hasil Pencarian{' '}
            {isConfigured ? (
              <span className="font-normal text-slate-400 tabular-nums">({results.length})</span>
            ) : null}
          </h2>
          {filters.query || filters.bucketName !== 'ALL' || filters.fileType !== 'ALL' ? (
            <button
              type="button"
              onClick={() =>
                onFiltersChange({ query: '', bucketName: 'ALL', fileType: 'ALL' })
              }
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Reset filter
            </button>
          ) : null}
        </div>

        {!isConfigured ? (
          <div className="px-5 py-12 text-center text-sm text-slate-500">
            Hubungkan Supabase terlebih dahulu untuk mencari file di seluruh bucket.
          </div>
        ) : loading ? (
          <div className="divide-y divide-slate-100 px-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 py-3.5">
                <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-3.5 flex-1 max-w-sm animate-pulse rounded bg-slate-100" />
                <div className="h-3.5 w-20 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">Tidak ditemukan file yang sesuai.</p>
            <p className="mt-1 text-xs text-slate-500">
              Coba kata kunci lain atau ubah filter bucket maupun format file.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Nama File</th>
                  <th className="px-4 py-3">Bucket</th>
                  <th className="px-4 py-3">Folder</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3 text-right">Ukuran</th>
                  <th className="px-4 py-3">Tanggal Upload</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((file) => (
                  <tr key={file.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon fileType={file.file_type} size="sm" />
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          className="max-w-[240px] truncate text-left font-medium text-slate-900 hover:text-emerald-700"
                          title={file.file_name}
                        >
                          {file.file_name}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenFolder(file.bucket_name, '')}
                        className="font-mono text-xs text-emerald-700 hover:underline"
                      >
                        {file.bucket_name}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenFolder(file.bucket_name, file.folder_path)}
                        className="font-mono text-xs text-slate-600 hover:text-emerald-700 hover:underline"
                      >
                        {file.folder_path || 'root'}
                      </button>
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
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadFile(file)}
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-emerald-700"
                          title="Unduh file"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {isAdmin ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onRenameFile(file)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                              title="Ubah nama file"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteFile(file)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus file"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
