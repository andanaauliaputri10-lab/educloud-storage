import { FolderPlus, Loader2, Pencil, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { sanitizeFolderName, validateFolderName } from '../lib/constants';

interface FolderModalProps {
  open: boolean;
  mode: 'create' | 'rename';
  initialName?: string;
  locationLabel: string;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function FolderModal({
  open,
  mode,
  initialName = '',
  locationLabel,
  onClose,
  onSubmit,
}: FolderModalProps) {
  const [name, setName] = useState(initialName);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialName]);

  if (!open) return null;

  const sanitizedPreview = sanitizeFolderName(name);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const validation = validateFolderName(name);
    if (!validation.valid) {
      setError(validation.error ?? 'Nama folder tidak valid.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(validation.value);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operasi folder gagal dijalankan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              {mode === 'create' ? <FolderPlus className="h-4.5 w-4.5" /> : <Pencil className="h-4.5 w-4.5" />}
            </span>
            <div>
              <h2 id="folder-modal-title" className="text-base font-semibold text-slate-900">
                {mode === 'create' ? 'Buat Folder Baru' : 'Ubah Nama Folder'}
              </h2>
              <p className="truncate font-mono text-xs text-slate-500">{locationLabel}</p>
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
            <label htmlFor="folder-name-input" className="mb-1.5 block text-xs font-medium text-slate-700">
              Nama Folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Semester_Ganjil_2026"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {name.trim() && sanitizedPreview !== name.trim() ? (
              <p className="mt-1.5 text-[11px] text-slate-500">
                Akan disimpan sebagai: <span className="font-mono font-medium text-slate-800">{sanitizedPreview}</span>
              </p>
            ) : null}
          </div>

          {mode === 'rename' ? (
            <p className="text-[11px] leading-relaxed text-slate-500">
              Mengubah nama folder akan memperbarui metadata subfolder serta lokasi seluruh file di dalamnya pada Supabase Storage.
            </p>
          ) : null}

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
              {mode === 'create' ? 'Buat Folder' : 'Simpan Nama'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
