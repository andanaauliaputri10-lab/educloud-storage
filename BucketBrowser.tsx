import {
  ArrowLeft,
  Download,
  Eye,
  Folder,
  FolderPlus,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState, type DragEvent } from 'react';
import {
  SUPPORTED_FILE_TYPES,
  formatBytes,
  formatDateID,
  getBucketDefinition,
  getParentPath,
} from '../lib/constants';
import type {
  BucketName,
  FileRecord,
  FolderRecord,
  SupportedFileType,
} from '../types/storage';
import { FileTypeIcon } from './FileTypeIcon';

interface BucketBrowserProps {
  bucketName: BucketName;
  folderPath: string;
  folders: FolderRecord[];
  files: FileRecord[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  isAdmin: boolean;
  onRefresh: () => void;
  onOpenFolder: (nextFolderPath: string) => void;
  onCreateFolder: () => void;
  onRenameFolder: (folder: FolderRecord) => void;
  onDeleteFolder: (folder: FolderRecord) => void;
  onOpenUpload: (droppedFiles?: File[]) => void;
  onPreviewFile: (file: FileRecord) => void;
  onDownloadFile: (file: FileRecord) => void;
  onRenameFile: (file: FileRecord) => void;
  onDeleteFile: (file: FileRecord) => void;
  onOpenSetup: () => void;
}

export function BucketBrowser({
  bucketName,
  folderPath,
  folders,
  files,
  loading,
  error,
  isConfigured,
  isAdmin,
  onRefresh,
  onOpenFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenUpload,
  onPreviewFile,
  onDownloadFile,
  onRenameFile,
  onDeleteFile,
  onOpenSetup,
}: BucketBrowserProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<SupportedFileType | 'ALL'>('ALL');
  const [isDragging, setIsDragging] = useState(false);

  const bucketDef = getBucketDefinition(bucketName);
  const parentPath = folderPath ? getParentPath(folderPath) : '';

  const filteredFolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return folders;
    return folders.filter((f) => f.folder_name.toLowerCase().includes(q));
  }, [folders, searchQuery]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((file) => {
      if (typeFilter !== 'ALL' && file.file_type !== typeFilter) return false;
      if (q && !file.file_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, searchQuery, typeFilter]);

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!isAdmin || !isConfigured) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!isAdmin || !isConfigured) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (!isAdmin || !isConfigured) return;

    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length > 0) {
      onOpenUpload(dropped);
    }
  };

  return (
    <div
      className="relative mx-auto max-w-6xl space-y-6"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag & drop overlay */}
      {isDragging ? (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-emerald-950/25 p-6 backdrop-blur-[1px]">
          <div className="flex max-w-md flex-col items-center rounded-2xl border-2 border-dashed border-emerald-500 bg-white px-10 py-10 text-center shadow-xl">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Upload className="h-6 w-6" />
            </span>
            <p className="mt-4 text-base font-semibold text-slate-900">
              Lepaskan file untuk mengunggah
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Target: {bucketName}/{folderPath || 'root'} (PDF, DOCX, XLSX, JPG)
            </p>
          </div>
        </div>
      ) : null}

      {/* Bucket Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {folderPath ? (
              <button
                type="button"
                onClick={() => onOpenFolder(parentPath)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                title="Kembali ke folder induk"
                aria-label="Kembali ke folder induk"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : null}
            <h1 className="truncate font-mono text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {folderPath ? folderPath.split('/').pop() : bucketName}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {bucketDef.displayName} — {bucketDef.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isConfigured ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          ) : null}

          {isConfigured && isAdmin ? (
            <>
              <button
                type="button"
                onClick={onCreateFolder}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <FolderPlus className="h-4 w-4" />
                Folder Baru
              </button>
              <button
                type="button"
                onClick={() => onOpenUpload()}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Upload File
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Not configured state */}
      {!isConfigured ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h2 className="text-base font-semibold text-slate-900">
            Struktur Folder Awal untuk <span className="font-mono">{bucketName}</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Hubungkan Supabase untuk membaca dan mengelola folder serta file secara nyata dari database PostgreSQL dan Supabase Storage.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {bucketDef.initialFolders.map((name) => (
              <div
                key={name}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700"
              >
                <Folder className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="truncate font-medium">{name}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={onOpenSetup}
            className="mt-6 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Buka Panduan Setup Supabase
          </button>
        </div>
      ) : (
        <>
          {/* Filter Toolbar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter nama folder atau file..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTypeFilter('ALL')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
              {SUPPORTED_FILE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === type
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              {error}
            </div>
          ) : null}

          {/* Folders Grid */}
          <section aria-label="Daftar folder">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">
                Folder <span className="font-normal text-slate-400 tabular-nums">({filteredFolders.length})</span>
              </h2>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white"
                  />
                ))}
              </div>
            ) : filteredFolders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 px-5 py-6 text-center text-sm text-slate-500">
                {searchQuery
                  ? 'Tidak ada folder yang cocok dengan pencarian.'
                  : 'Belum ada subfolder di lokasi ini.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {filteredFolders.map((folder) => (
                  <div
                    key={folder.id}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-emerald-300"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenFolder(folder.full_path)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <Folder className="h-5 w-5 shrink-0 fill-emerald-50 text-emerald-600" strokeWidth={1.75} />
                      <span className="truncate text-sm font-medium text-slate-800 group-hover:text-emerald-800">
                        {folder.folder_name}
                      </span>
                    </button>

                    {isAdmin ? (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRenameFolder(folder)}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          title="Ubah nama folder"
                          aria-label={`Ubah nama folder ${folder.folder_name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folder)}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus folder"
                          aria-label={`Hapus folder ${folder.folder_name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Files Table */}
          <section aria-label="Daftar file" className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-800">
                File <span className="font-normal text-slate-400 tabular-nums">({filteredFiles.length})</span>
              </h2>
              {isAdmin ? (
                <span className="hidden text-xs text-slate-400 sm:inline">
                  Seret dan lepas file ke area ini untuk mengunggah
                </span>
              ) : null}
            </div>

            {loading ? (
              <div className="divide-y divide-slate-100 px-5">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-4 py-3.5">
                    <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
                    <div className="h-3.5 flex-1 max-w-xs animate-pulse rounded bg-slate-100" />
                    <div className="h-3.5 w-16 animate-pulse rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : filteredFiles.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {searchQuery || typeFilter !== 'ALL'
                    ? 'Tidak ada file yang cocok dengan filter saat ini.'
                    : 'Folder ini belum berisi file.'}
                </p>
                {isAdmin && !searchQuery && typeFilter === 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => onOpenUpload()}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
                  >
                    <Upload className="h-4 w-4" />
                    Upload File Pertama
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                      <th className="px-5 py-3">Nama File</th>
                      <th className="px-4 py-3">Tipe</th>
                      <th className="px-4 py-3 text-right">Ukuran</th>
                      <th className="px-4 py-3">Tanggal Upload</th>
                      <th className="px-4 py-3">Folder Penyimpanan</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredFiles.map((file) => (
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
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {file.file_type}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatBytes(file.file_size)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateID(file.created_at)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {file.folder_path || 'root'}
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
                            {isAdmin ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onRenameFile(file)}
                                  className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  title="Ubah nama file"
                                  aria-label={`Ubah nama ${file.file_name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteFile(file)}
                                  className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                  title="Hapus file"
                                  aria-label={`Hapus ${file.file_name}`}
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
          </section>
        </>
      )}
    </div>
  );
}
