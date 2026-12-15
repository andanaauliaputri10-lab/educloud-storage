import { ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BucketBrowser } from './components/BucketBrowser';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { FilePreviewModal } from './components/FilePreviewModal';
import { FolderModal } from './components/FolderModal';
import { GlobalSearchView } from './components/GlobalSearchView';
import { Header } from './components/Header';
import { LoginModal } from './components/LoginModal';
import { RenameFileModal } from './components/RenameFileModal';
import { SetupGuideView } from './components/SetupGuideView';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { UploadModal } from './components/UploadModal';
import { useAuth } from './hooks/useAuth';
import { MANDATORY_BUCKETS } from './lib/constants';
import { isSupabaseConfigured } from './lib/supabase';
import {
  countFolderDescendants,
  createFolder,
  deleteFileRecord,
  deleteFolderCascade,
  downloadFileRecord,
  fetchAllFolders,
  fetchDashboardSummary,
  fetchFolderContents,
  renameFileRecord,
  renameFolder,
  searchFilesGlobal,
  syncInitialDefaultFolders,
  uploadFileToBucket,
} from './services/storageService';
import type {
  BucketName,
  DashboardSummary,
  FileRecord,
  FolderRecord,
  SearchFilters,
  ToastMessage,
  ViewMode,
} from './types/storage';

const EMPTY_SUMMARY: DashboardSummary = {
  totalBuckets: MANDATORY_BUCKETS.length,
  totalFolders: 0,
  totalFiles: 0,
  totalBytes: 0,
  buckets: MANDATORY_BUCKETS.map((b) => ({
    name: b.name,
    displayName: b.displayName,
    description: b.description,
    folderCount: 0,
    fileCount: 0,
    totalBytes: 0,
  })),
  recentFiles: [],
};

export default function App() {
  const auth = useAuth();
  const [view, setView] = useState<ViewMode>({ type: 'dashboard' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dashboard & folder cache (fetched live from Supabase PostgreSQL)
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [summaryLoading, setSummaryLoading] = useState(isSupabaseConfigured);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [allFolders, setAllFolders] = useState<FolderRecord[]>([]);

  // Active bucket view
  const [bucketFolders, setBucketFolders] = useState<FolderRecord[]>([]);
  const [bucketFiles, setBucketFiles] = useState<FileRecord[]>([]);
  const [bucketLoading, setBucketLoading] = useState(false);
  const [bucketError, setBucketError] = useState<string | null>(null);

  // Global search
  const [searchFilters, setSearchFilters] = useState<SearchFilters>({
    query: '',
    bucketName: 'ALL',
    fileType: 'ALL',
  });
  const [searchResults, setSearchResults] = useState<FileRecord[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Modals
  const [loginOpen, setLoginOpen] = useState(false);
  const [uploadState, setUploadState] = useState<{
    open: boolean;
    bucket: BucketName;
    folderPath: string;
    initialFiles?: File[];
  }>({ open: false, bucket: 'bucket-akademik', folderPath: '' });
  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    mode: 'create' | 'rename';
    target?: FolderRecord;
  }>({ open: false, mode: 'create' });
  const [renameTargetFile, setRenameTargetFile] = useState<FileRecord | null>(null);
  const [previewFile, setPreviewFile] = useState<FileRecord | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [syncingFolders, setSyncingFolders] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (variant: ToastMessage['variant'], title: string, description?: string) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadSummary = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSummary(EMPTY_SUMMARY);
      setAllFolders([]);
      setSummaryLoading(false);
      return;
    }
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const [nextSummary, nextFolders] = await Promise.all([
        fetchDashboardSummary(),
        fetchAllFolders(),
      ]);
      setSummary(nextSummary);
      setAllFolders(nextFolders);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'Gagal memuat ringkasan dari Supabase.',
      );
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadActiveBucket = useCallback(async (bucketName: BucketName, folderPath: string) => {
    if (!isSupabaseConfigured) return;
    setBucketLoading(true);
    setBucketError(null);
    try {
      const data = await fetchFolderContents(bucketName, folderPath);
      setBucketFolders(data.folders);
      setBucketFiles(data.files);
    } catch (err) {
      setBucketError(
        err instanceof Error ? err.message : 'Gagal memuat isi bucket dari Supabase.',
      );
    } finally {
      setBucketLoading(false);
    }
  }, []);

  const runGlobalSearch = useCallback(async (filters: SearchFilters) => {
    if (!isSupabaseConfigured) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const data = await searchFilesGlobal(filters);
      setSearchResults(data);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Gagal menjalankan pencarian global.',
      );
    } finally {
      setSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (view.type === 'bucket') {
      void loadActiveBucket(view.bucketName, view.folderPath);
    }
  }, [view, loadActiveBucket]);

  useEffect(() => {
    if (view.type !== 'search' || !isSupabaseConfigured) return;
    const timer = window.setTimeout(() => {
      void runGlobalSearch(searchFilters);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [view.type, searchFilters, runGlobalSearch]);

  const refreshCurrentData = useCallback(async () => {
    await loadSummary();
    if (view.type === 'bucket') {
      await loadActiveBucket(view.bucketName, view.folderPath);
    } else if (view.type === 'search') {
      await runGlobalSearch(searchFilters);
    }
  }, [loadSummary, view, loadActiveBucket, runGlobalSearch, searchFilters]);

  const handleOpenUpload = useCallback(
    (initialFiles?: File[]) => {
      if (!auth.isAdmin) {
        pushToast('info', 'Login administrator diperlukan', 'Masuk sebagai admin untuk mengunggah file.');
        return;
      }
      const targetBucket = view.type === 'bucket' ? view.bucketName : 'bucket-akademik';
      const targetFolder = view.type === 'bucket' ? view.folderPath : '';
      setUploadState({
        open: true,
        bucket: targetBucket,
        folderPath: targetFolder,
        initialFiles,
      });
    },
    [auth.isAdmin, pushToast, view],
  );

  const handleDownload = useCallback(
    async (file: FileRecord) => {
      try {
        await downloadFileRecord(file);
        pushToast('success', 'File berhasil diunduh', file.file_name);
      } catch (err) {
        pushToast(
          'error',
          'Gagal mengunduh file',
          err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunduh.',
        );
      }
    },
    [pushToast],
  );

  const handleRequestDeleteFolder = useCallback(
    async (folder: FolderRecord) => {
      try {
        const counts = await countFolderDescendants(folder.bucket_name, folder.full_path);
        const detail =
          counts.fileCount > 0 || counts.folderCount > 0
            ? `Folder "${folder.folder_name}" berisi ${counts.folderCount} subfolder dan ${counts.fileCount} file. Seluruh isi di dalamnya akan dihapus permanen dari database dan Supabase Storage.`
            : `Folder "${folder.folder_name}" akan dihapus permanen dari ${folder.bucket_name}.`;

        setConfirmState({
          open: true,
          title: 'Hapus Folder',
          description: detail,
          confirmLabel: 'Hapus Permanen',
          action: async () => {
            const deletedFiles = await deleteFolderCascade(folder);
            pushToast(
              'success',
              'Folder berhasil dihapus',
              deletedFiles > 0
                ? `${folder.folder_name} beserta ${deletedFiles} file telah dihapus.`
                : `${folder.folder_name} telah dihapus.`,
            );
            await refreshCurrentData();
          },
        });
      } catch (err) {
        pushToast(
          'error',
          'Gagal menyiapkan penghapusan',
          err instanceof Error ? err.message : 'Coba lagi beberapa saat.',
        );
      }
    },
    [pushToast, refreshCurrentData],
  );

  const handleRequestDeleteFile = useCallback(
    (file: FileRecord) => {
      setConfirmState({
        open: true,
        title: 'Hapus File',
        description: `File "${file.file_name}" akan dihapus permanen dari ${file.bucket_name}/${file.folder_path || 'root'} beserta metadata PostgreSQL-nya.`,
        confirmLabel: 'Hapus File',
        action: async () => {
          await deleteFileRecord(file);
          pushToast('success', 'File berhasil dihapus', file.file_name);
          await refreshCurrentData();
        },
      });
    },
    [pushToast, refreshCurrentData],
  );

  const handleFolderModalSubmit = useCallback(
    async (folderName: string) => {
      if (!auth.user || view.type !== 'bucket') return;

      if (folderModal.mode === 'create') {
        await createFolder(view.bucketName, view.folderPath, folderName, auth.user.id);
        pushToast('success', 'Folder baru dibuat', `${folderName} ditambahkan ke ${view.bucketName}.`);
      } else if (folderModal.target) {
        await renameFolder(folderModal.target, folderName);
        pushToast('success', 'Nama folder diperbarui', `Berubah menjadi ${folderName}.`);
      }
      await refreshCurrentData();
    },
    [auth.user, view, folderModal, pushToast, refreshCurrentData],
  );

  const handleRenameFileSubmit = useCallback(
    async (file: FileRecord, newName: string) => {
      const updated = await renameFileRecord(file, newName);
      pushToast('success', 'Nama file diperbarui', `${file.file_name} -> ${updated.file_name}`);
      await refreshCurrentData();
    },
    [pushToast, refreshCurrentData],
  );

  const handleSyncDefaultFolders = useCallback(async () => {
    if (!auth.user) return;
    setSyncingFolders(true);
    try {
      const inserted = await syncInitialDefaultFolders(auth.user.id);
      pushToast(
        'success',
        'Sinkronisasi folder selesai',
        inserted > 0
          ? `${inserted} folder awal baru berhasil ditambahkan.`
          : 'Seluruh 19 folder awal sudah lengkap.',
      );
      await refreshCurrentData();
    } catch (err) {
      pushToast(
        'error',
        'Gagal menyinkronkan folder',
        err instanceof Error ? err.message : 'Pastikan script schema.sql dan rls_policies.sql sudah dijalankan.',
      );
    } finally {
      setSyncingFolders(false);
    }
  }, [auth.user, pushToast, refreshCurrentData]);

  const handleSignOut = useCallback(async () => {
    try {
      await auth.signOut();
      pushToast('info', 'Anda telah keluar', 'Aplikasi kembali ke mode baca publik.');
    } catch (err) {
      pushToast('error', 'Gagal keluar', err instanceof Error ? err.message : 'Coba lagi.');
    }
  }, [auth, pushToast]);

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      await auth.signIn(email, password);
      pushToast('success', 'Berhasil masuk', `Login sebagai ${email}`);
    },
    [auth, pushToast],
  );

  const activeLocationLabel =
    view.type === 'bucket'
      ? `${view.bucketName}${view.folderPath ? `/${view.folderPath}` : ''}`
      : 'bucket-akademik';

  return (
    <div className="flex min-h-screen bg-[#F4F6F5] text-slate-900">
      <Sidebar
        view={view}
        bucketStats={summary.buckets}
        totalBytes={summary.totalBytes}
        userEmail={auth.user?.email ?? null}
        isAdmin={auth.isAdmin}
        isConfigured={isSupabaseConfigured}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={setView}
        onOpenLogin={() => setLoginOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          view={view}
          globalSearchInput={searchFilters.query}
          isConfigured={isSupabaseConfigured}
          isAdmin={auth.isAdmin}
          isAuthenticated={Boolean(auth.user)}
          onSearchInputChange={(val) => setSearchFilters((prev) => ({ ...prev, query: val }))}
          onSearchSubmit={() => setView({ type: 'search' })}
          onNavigate={setView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenUpload={() => handleOpenUpload()}
          onOpenLogin={() => setLoginOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Warn logged-in non-admin users */}
          {auth.user && !auth.isAdmin && auth.adminCheckError ? (
            <div className="mx-auto mb-6 flex max-w-6xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{auth.adminCheckError}</span>
            </div>
          ) : null}

          {view.type === 'dashboard' ? (
            <DashboardView
              summary={summary}
              loading={summaryLoading}
              error={summaryError}
              isConfigured={isSupabaseConfigured}
              onRefresh={() => void loadSummary()}
              onOpenBucket={(bucketName) =>
                setView({ type: 'bucket', bucketName, folderPath: '' })
              }
              onOpenSetup={() => setView({ type: 'setup' })}
              onPreviewFile={setPreviewFile}
              onDownloadFile={(file) => void handleDownload(file)}
            />
          ) : view.type === 'bucket' ? (
            <BucketBrowser
              bucketName={view.bucketName}
              folderPath={view.folderPath}
              folders={bucketFolders}
              files={bucketFiles}
              loading={bucketLoading}
              error={bucketError}
              isConfigured={isSupabaseConfigured}
              isAdmin={auth.isAdmin}
              onRefresh={() => void refreshCurrentData()}
              onOpenFolder={(nextFolderPath) =>
                setView({
                  type: 'bucket',
                  bucketName: view.bucketName,
                  folderPath: nextFolderPath,
                })
              }
              onCreateFolder={() => setFolderModal({ open: true, mode: 'create' })}
              onRenameFolder={(folder) =>
                setFolderModal({ open: true, mode: 'rename', target: folder })
              }
              onDeleteFolder={(folder) => void handleRequestDeleteFolder(folder)}
              onOpenUpload={handleOpenUpload}
              onPreviewFile={setPreviewFile}
              onDownloadFile={(file) => void handleDownload(file)}
              onRenameFile={setRenameTargetFile}
              onDeleteFile={handleRequestDeleteFile}
              onOpenSetup={() => setView({ type: 'setup' })}
            />
          ) : view.type === 'search' ? (
            <GlobalSearchView
              filters={searchFilters}
              results={searchResults}
              loading={searchLoading}
              error={searchError}
              isConfigured={isSupabaseConfigured}
              isAdmin={auth.isAdmin}
              onFiltersChange={setSearchFilters}
              onOpenFolder={(bucketName, folderPath) =>
                setView({ type: 'bucket', bucketName, folderPath })
              }
              onPreviewFile={setPreviewFile}
              onDownloadFile={(file) => void handleDownload(file)}
              onRenameFile={setRenameTargetFile}
              onDeleteFile={handleRequestDeleteFile}
            />
          ) : (
            <SetupGuideView
              isAdmin={auth.isAdmin}
              onSyncDefaultFolders={() => void handleSyncDefaultFolders()}
              syncingFolders={syncingFolders}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSubmit={handleSignIn}
      />

      <FolderModal
        open={folderModal.open}
        mode={folderModal.mode}
        initialName={folderModal.target?.folder_name ?? ''}
        locationLabel={activeLocationLabel}
        onClose={() => setFolderModal({ open: false, mode: 'create' })}
        onSubmit={handleFolderModalSubmit}
      />

      <RenameFileModal
        file={renameTargetFile}
        onClose={() => setRenameTargetFile(null)}
        onSubmit={handleRenameFileSubmit}
      />

      <UploadModal
        open={uploadState.open}
        defaultBucket={uploadState.bucket}
        defaultFolderPath={uploadState.folderPath}
        initialFiles={uploadState.initialFiles}
        allFolders={allFolders}
        onClose={() => setUploadState((prev) => ({ ...prev, open: false, initialFiles: undefined }))}
        onUploadOne={async (bucket, folderPath, file) => {
          if (!auth.user) {
            throw new Error('Silakan login sebagai administrator terlebih dahulu.');
          }
          await uploadFileToBucket(bucket, folderPath, file, auth.user.id);
        }}
        onAllComplete={(count) => {
          pushToast('success', 'Upload selesai', `${count} file berhasil disimpan ke Supabase.`);
          void refreshCurrentData();
        }}
      />

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={(file) => void handleDownload(file)}
      />

      {confirmState ? (
        <ConfirmModal
          open={confirmState.open}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          onClose={() => setConfirmState(null)}
          onConfirm={confirmState.action}
        />
      ) : null}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
