import { Check, CheckCircle2, Copy, Database, FolderSync, XCircle } from 'lucide-react';
import { useState } from 'react';
import rlsSql from '../../supabase/rls_policies.sql?raw';
import schemaSql from '../../supabase/schema.sql?raw';
import storageSetupSql from '../../supabase/storage_setup.sql?raw';
import { MANDATORY_BUCKETS } from '../lib/constants';
import { isSupabaseConfigured, supabaseConfigSummary } from '../lib/supabase';

interface SetupGuideViewProps {
  isAdmin: boolean;
  onSyncDefaultFolders: () => void;
  syncingFolders: boolean;
}

type SqlTab = 'schema' | 'storage' | 'rls';

const SQL_DOCS: Record<SqlTab, { label: string; file: string; content: string }> = {
  schema: { label: '1. Tabel & Seed', file: 'supabase/schema.sql', content: schemaSql },
  storage: { label: '2. Bucket Storage', file: 'supabase/storage_setup.sql', content: storageSetupSql },
  rls: { label: '3. RLS Policies', file: 'supabase/rls_policies.sql', content: rlsSql },
};

export function SetupGuideView({
  isAdmin,
  onSyncDefaultFolders,
  syncingFolders,
}: SetupGuideViewProps) {
  const [activeTab, setActiveTab] = useState<SqlTab>('schema');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const activeDoc = SQL_DOCS[activeTab];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Panduan Konfigurasi Supabase &amp; SQL
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Salin script SQL berikut ke SQL Editor di Dashboard Supabase untuk menyiapkan database, bucket, dan keamanan RLS.
          </p>
        </div>

        {isSupabaseConfigured && isAdmin ? (
          <button
            type="button"
            onClick={onSyncDefaultFolders}
            disabled={syncingFolders}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap sm:self-auto"
          >
            <FolderSync className={`h-4 w-4 ${syncingFolders ? 'animate-spin' : ''}`} />
            Sinkronkan 19 Folder Awal
          </button>
        ) : null}
      </div>

      {/* Config Checklist */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Database className="h-4 w-4 text-emerald-600" />
          Status Environment Variable
        </h2>
        <div className="mt-4 divide-y divide-slate-100 text-sm">
          <div className="flex items-center justify-between gap-4 py-2.5">
            <span className="font-mono text-xs text-slate-700">VITE_SUPABASE_URL</span>
            <span className="flex items-center gap-1.5 text-xs font-medium">
              {supabaseConfigSummary.hasUrl ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">
                    Terisi ({supabaseConfigSummary.projectHost})
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-500" />
                  <span className="text-rose-700">Belum diisi</span>
                </>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <span className="font-mono text-xs text-slate-700">VITE_SUPABASE_ANON_KEY</span>
            <span className="flex items-center gap-1.5 text-xs font-medium">
              {supabaseConfigSummary.hasAnonKey ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">Terisi (kunci publik)</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-500" />
                  <span className="text-rose-700">Belum diisi</span>
                </>
              )}
            </span>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Jangan pernah menaruh <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> pada variabel{' '}
          <code className="font-mono">VITE_*</code> di frontend. Gunakan anon/publishable key saja untuk koneksi browser.
        </p>
      </section>

      {/* 5 Mandatory Buckets Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Lima Bucket Wajib &amp; 19 Folder Awal
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Pastikan nama bucket di Supabase Storage sama persis dengan daftar berikut (batas 25 MB, PDF/DOCX/XLSX/JPG).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Nama Bucket</th>
                <th className="px-4 py-3">Fungsi</th>
                <th className="px-5 py-3">Folder Awal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MANDATORY_BUCKETS.map((bucket) => (
                <tr key={bucket.name}>
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-emerald-700 whitespace-nowrap">
                    {bucket.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{bucket.displayName}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {bucket.initialFolders.join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SQL Viewer */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
            {(Object.keys(SQL_DOCS) as SqlTab[]).map((tabKey) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabKey
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {SQL_DOCS[tabKey].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleCopy(activeTab, activeDoc.content)}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap sm:self-auto"
          >
            {copiedKey === activeTab ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin SQL
              </>
            )}
          </button>
        </div>

        <div className="bg-slate-950 p-4">
          <p className="mb-2 font-mono text-[11px] text-slate-400">{activeDoc.file}</p>
          <pre className="max-h-[380px] overflow-auto font-mono text-xs leading-relaxed text-slate-100">
            <code>{activeDoc.content}</code>
          </pre>
        </div>
      </section>

      {/* Admin + Vercel Steps */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Menambahkan Akun Administrator</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
            <li>Buka Supabase Dashboard &rarr; Authentication &rarr; Users &rarr; Add user.</li>
            <li>Masukkan email dan password admin, centang Auto Confirm User.</li>
            <li>
              Jalankan query berikut di SQL Editor (ganti email sesuai user Anda):
            </li>
          </ol>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
            <code>{`INSERT INTO public.admin_users (user_id, email, full_name)
SELECT id, email, 'Administrator EduCloud'
FROM auth.users
WHERE email = 'admin@kampus.ac.id'
ON CONFLICT (user_id) DO NOTHING;`}</code>
          </pre>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Ringkasan Deploy ke Vercel</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
            <li>Push proyek ke GitHub, GitLab, atau Bitbucket.</li>
            <li>Impor repositori di Vercel dengan preset Vite (<code className="font-mono">npm run build</code>, output <code className="font-mono">dist</code>).</li>
            <li>
              Tambahkan Environment Variables: <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.
            </li>
            <li>
              Tambahkan URL Vercel ke Supabase Auth &rarr; URL Configuration setelah deploy selesai.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}
