import { formatBytes } from '../lib/constants';

interface StatCardsProps {
  totalBuckets: number;
  totalFolders: number;
  totalFiles: number;
  totalBytes: number;
  loading: boolean;
  isConfigured: boolean;
}

export function StatCards({
  totalBuckets,
  totalFolders,
  totalFiles,
  totalBytes,
  loading,
  isConfigured,
}: StatCardsProps) {
  const items = [
    {
      label: 'Total Bucket',
      value: isConfigured ? String(totalBuckets) : '5',
      caption: 'Bucket wajib institusi',
    },
    {
      label: 'Total Folder',
      value: isConfigured ? String(totalFolders) : '—',
      caption: isConfigured ? 'Struktur aktif di database' : 'Menunggu koneksi Supabase',
    },
    {
      label: 'Total File',
      value: isConfigured ? String(totalFiles) : '—',
      caption: isConfigured ? 'Metadata tersimpan di PostgreSQL' : 'Menunggu koneksi Supabase',
    },
    {
      label: 'Penggunaan Penyimpanan',
      value: isConfigured ? formatBytes(totalBytes) : '—',
      caption: 'PDF · DOCX · XLSX · JPG',
    },
  ];

  return (
    <section
      aria-label="Ringkasan penyimpanan"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-slate-200 bg-white px-5 py-4"
        >
          <p className="text-xs font-medium text-slate-500">{item.label}</p>
          {loading ? (
            <div className="mt-2 h-8 w-24 animate-pulse rounded-md bg-slate-100" />
          ) : (
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {item.value}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-400">{item.caption}</p>
        </div>
      ))}
    </section>
  );
}
