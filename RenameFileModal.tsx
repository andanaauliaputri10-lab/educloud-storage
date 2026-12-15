import { Loader2, Pencil, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { getExtensionFromName, sanitizeFileName } from '../lib/constants';
import type { FileRecord } from '../types/storage';

interface RenameFileModalProps {
  file: FileRecord | null;
  onClose: () => void;
  onSubmit: (file: FileRecord, newName: string) => Promise<void>;
}

export function RenameFileModal({ file, onClose, onSubmit }: RenameFileModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (file) {
      setName(file.file_name);
      setError(null);
      setSubmitting(false);
    }
  }, [file]);

  if (!file) return null;

  const originalExt = getExtensionFromName(file.file_name);
  const previewCleaned = sanitizeFileName(name);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!previewCleaned) {
      setError('Nama file baru tidak boleh kosong.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(file, previewCleaned);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah nama file.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-file-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Pencil className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 id="rename-file-title" className="text-base font-semibold text-slate-900">
                Ubah Nama File
              </h2>
              <p className="truncate font-mono text-xs text-slate-500">
                {file.bucket_name}/{file.folder_path || 'root'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup dialog"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          ) : null}

          <div>
            <label htmlFor="rename-file-input" className="mb-1.5 block text-xs font-medium text-slate-700">
              Nama File Baru
            </label>
            <input
              id="rename-file-input"
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {originalExt ? (
              <p className="mt-1.5 text-[11px] text-slate-500">
                Ekstensi file tetap <span className="font-mono font-medium">.{originalExt}</span>. Lokasi objek di Supabase Storage akan ikut dipindahkan.
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
