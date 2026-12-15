import { AlertCircle, CheckCircle2, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  ACCEPT_FILE_ATTRIBUTE,
  MANDATORY_BUCKETS,
  MAX_FILE_SIZE_BYTES,
  detectFileType,
  formatBytes,
} from '../lib/constants';
import type { BucketName, FolderRecord } from '../types/storage';

interface QueuedFile {
  id: string;
  file: File;
  status: 'ready' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface UploadModalProps {
  open: boolean;
  defaultBucket: BucketName;
  defaultFolderPath: string;
  initialFiles?: File[];
  allFolders: FolderRecord[];
  onClose: () => void;
  onUploadOne: (bucketName: BucketName, folderPath: string, file: File) => Promise<void>;
  onAllComplete: (uploadedCount: number) => void;
}

export function UploadModal({
  open,
  defaultBucket,
  defaultFolderPath,
  initialFiles,
  allFolders,
  onClose,
  onUploadOne,
  onAllComplete,
}: UploadModalProps) {
  const [bucketName, setBucketName] = useState<BucketName>(defaultBucket);
  const [folderPath, setFolderPath] = useState<string>(defaultFolderPath);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setBucketName(defaultBucket);
      setFolderPath(defaultFolderPath);
      setUploading(false);
      setIsDragging(false);

      if (initialFiles && initialFiles.length > 0) {
        setQueue(initialFiles.map(buildQueueItem));
      } else {
        setQueue([]);
      }
    }
  }, [open, defaultBucket, defaultFolderPath, initialFiles]);

  if (!open) return null;

  const bucketFolders = allFolders.filter((f) => f.bucket_name === bucketName);

  function buildQueueItem(file: File): QueuedFile {
    const id = `${file.name}-${file.size}-${crypto.randomUUID()}`;
    const type = detectFileType(file);
    if (!type) {
      return {
        id,
        file,
        status: 'error',
        error: 'Format tidak didukung. Hanya PDF, DOCX, XLSX, dan JPG.',
      };
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        id,
        file,
        status: 'error',
        error: 'Ukuran file melebihi batas 25 MB.',
      };
    }
    return { id, file, status: 'ready' };
  }

  const addFiles = (files: FileList | File[]) => {
    const items = Array.from(files).map(buildQueueItem);
    setQueue((prev) => [...prev, ...items]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleRemove = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const readyCount = queue.filter((item) => item.status === 'ready').length;

  const handleStartUpload = async () => {
    if (readyCount === 0 || uploading) return;
    setUploading(true);
    let successCount = 0;

    for (const item of queue) {
      if (item.status !== 'ready') continue;

      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', error: undefined } : q)),
      );

      try {
        await onUploadOne(bucketName, folderPath, item.file);
        successCount += 1;
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'done' } : q)),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal mengunggah file.';
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'error', error: message } : q)),
        );
      }
    }

    setUploading(false);
    if (successCount > 0) {
      onAllComplete(successCount);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex shrink-0 items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Upload className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 id="upload-modal-title" className="text-base font-semibold text-slate-900">
                Upload File ke Cloud Storage
              </h2>
              <p className="text-xs text-slate-500">Mendukung PDF, DOCX, XLSX, JPG (maks. 25 MB)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup dialog"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Bucket & Folder Target */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="upload-bucket" className="mb-1.5 block text-xs font-medium text-slate-700">
                Bucket Tujuan
              </label>
              <select
                id="upload-bucket"
                value={bucketName}
                disabled={uploading}
                onChange={(e) => {
                  const next = e.target.value as BucketName;
                  setBucketName(next);
                  setFolderPath('');
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                {MANDATORY_BUCKETS.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="upload-folder" className="mb-1.5 block text-xs font-medium text-slate-700">
                Folder Penyimpanan
              </label>
              <select
                id="upload-folder"
                value={folderPath}
                disabled={uploading}
                onChange={(e) => setFolderPath(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="">/ (Root bucket)</option>
                {bucketFolders.map((folder) => (
                  <option key={folder.id} value={folder.full_path}>
                    {folder.full_path}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/70'
                : 'border-slate-200 bg-slate-50/70 hover:border-emerald-400 hover:bg-emerald-50/30'
            }`}
          >
            <Upload className="h-6 w-6 text-emerald-600" />
            <p className="mt-2.5 text-sm font-medium text-slate-800">
              Seret &amp; lepas file ke sini, atau klik untuk memilih
            </p>
            <p className="mt-1 text-xs text-slate-500">
              PDF, DOCX, XLSX, atau JPG · Maksimal 25 MB per file
            </p>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={ACCEPT_FILE_ATTRIBUTE}
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  addFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </div>

          {/* Queue */}
          {queue.length > 0 ? (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {queue.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{item.file.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatBytes(item.file.size)}
                      {item.error ? (
                        <span className="ml-2 text-rose-600">{item.error}</span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === 'uploading' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                    ) : item.status === 'done' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : item.status === 'error' ? (
                      <AlertCircle className="h-4 w-4 text-rose-600" />
                    ) : null}

                    {!uploading ? (
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label={`Hapus ${item.file.name} dari antrean`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
          <span className="text-xs text-slate-500 tabular-nums">
            {readyCount > 0 ? `${readyCount} file siap diunggah` : 'Pilih minimal satu file valid'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleStartUpload}
              disabled={uploading || readyCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? 'Mengunggah...' : 'Mulai Upload'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
