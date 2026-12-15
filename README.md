# EduCloud Storage

Aplikasi web simulasi **Cloud Bucket Storage** untuk kebutuhan institusi pendidikan, dibangun untuk proyek Ujian Akhir Semester (UAS) mata kuliah Cloud Computing.

Seluruh penyimpanan metadata, autentikasi administrator, dan file fisik terhubung langsung ke **Supabase** (PostgreSQL, Auth, Storage, dan Edge Functions opsional) tanpa menggunakan data dummy maupun `localStorage` sebagai pengganti database.

---

## 1. Struktur Folder Proyek

```text
educloud-storage/
├── index.html
├── .env.example
├── vercel.json
├── package.json
├── supabase/
│   ├── schema.sql                # Tabel PostgreSQL + seed 5 bucket & 19 folder awal
│   ├── storage_setup.sql         # Pembuatan 5 bucket di Supabase Storage
│   ├── rls_policies.sql          # Row Level Security (tabel & storage.objects)
│   └── functions/
│       └── admin-bucket-ops/
│           └── index.ts          # Edge Function aman (opsional) dengan verifikasi admin
└── src/
    ├── index.css
    ├── main.tsx
    ├── App.tsx
    ├── types/storage.ts
    ├── lib/
    │   ├── constants.ts
    │   └── supabase.ts
    ├── hooks/
    │   └── useAuth.ts
    ├── services/
    │   └── storageService.ts
    └── components/
        ├── Sidebar.tsx
        ├── Header.tsx
        ├── StatCards.tsx
        ├── DashboardView.tsx
        ├── BucketBrowser.tsx
        ├── GlobalSearchView.tsx
        ├── SetupGuideView.tsx
        ├── UploadModal.tsx
        ├── FilePreviewModal.tsx
        ├── FolderModal.tsx
        ├── RenameFileModal.tsx
        ├── ConfirmModal.tsx
        ├── LoginModal.tsx
        └── ToastContainer.tsx
```

---

## 2. Lima Bucket Wajib & Struktur Folder Awal

1. `bucket-akademik`: `Data_Mahasiswa`, `Data_Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`
2. `bucket-dosen`: `Data_Dosen`, `RPS`, `Materi_Pengajaran`
3. `bucket-materi`: `Materi_Kuliah`, `Modul_Perkuliahan`, `Presentasi`, `Tugas_Kuliah`
4. `bucket-administrasi`: `Surat_Menyurat`, `Dokumen_Keuangan`, `Data_Administrasi`, `Laporan`
5. `bucket-arsip`: `Arsip_Akademik`, `Arsip_Mahasiswa`, `Arsip_Dosen`, `Arsip_Lama`

---

## 3. Langkah Setup Supabase

### Langkah A — Buat Project Supabase
1. Buka [https://supabase.com/dashboard](https://supabase.com/dashboard) dan buat project baru.
2. Catat **Project URL** dan **anon / publishable key** dari menu **Settings -> API**.
   > **Penting:** Jangan pernah menaruh `service_role` key pada variabel `VITE_*` di frontend.

### Langkah B — Jalankan SQL Schema & RLS
Di menu **SQL Editor**, jalankan file berikut secara berurutan:
1. `supabase/schema.sql` — membuat tabel `admin_users`, `buckets`, `folders`, `files`, index, trigger `updated_at`, serta data awal 5 bucket & 19 folder.
2. `supabase/storage_setup.sql` — membuat 5 bucket di Supabase Storage dengan batas ukuran 25 MB dan MIME type (`PDF`, `DOCX`, `XLSX`, `JPG`).
3. `supabase/rls_policies.sql` — mengaktifkan Row Level Security (RLS) pada seluruh tabel dan `storage.objects` (publik bisa membaca, hanya admin terdaftar bisa membuat/mengubah/menghapus).

### Langkah C — Cara Membuat 5 Bucket Secara Manual (Alternatif UI)
Jika Anda lebih memilih membuat bucket lewat antarmuka Supabase Dashboard:
1. Buka **Storage -> New bucket**.
2. Buat 5 bucket dengan nama persis berikut:
   - `bucket-akademik`
   - `bucket-dosen`
   - `bucket-materi`
   - `bucket-administrasi`
   - `bucket-arsip`
3. Aktifkan opsi **Public bucket** (agar tautan preview & download publik dapat berjalan sesuai kebijakan UAS), atau sesuaikan dengan signed URL jika ingin privat penuh.
4. Atur **File size limit** ke `25 MB` dan **Allowed MIME types**:
   - `application/pdf`
   - `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
   - `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
   - `image/jpeg`
5. Pastikan Anda tetap menjalankan `supabase/rls_policies.sql`.

### Langkah D — Buat Akun Administrator Pertama
1. Buka **Authentication -> Users -> Add user -> Create new user**.
2. Masukkan email dan kata sandi administrator (misalnya `admin@kampus.ac.id`), centang **Auto Confirm User**.
3. Daftarkan UID akun tersebut ke tabel `public.admin_users` melalui SQL Editor:
   ```sql
   INSERT INTO public.admin_users (user_id, email, full_name)
   SELECT id, email, 'Administrator EduCloud'
   FROM auth.users
   WHERE email = 'admin@kampus.ac.id'
   ON CONFLICT (user_id) DO NOTHING;
   ```

### Langkah E — Deploy Edge Function (Opsional)
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set ALLOWED_ORIGIN=https://nama-project-anda.vercel.app
supabase functions deploy admin-bucket-ops
```
Setelah di-deploy, Anda dapat mengisi `VITE_USE_EDGE_FUNCTIONS=true` pada environment variable.

---

## 4. Menjalankan Aplikasi Secara Lokal

1. Pasang dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
3. Isi kredensial Supabase pada `.env`:
   ```env
   VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
   VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY"
   ```
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
5. Buka URL lokal yang ditampilkan di terminal (default `http://localhost:3000`).

---

## 5. Panduan Deployment ke Vercel

1. Push repositori proyek ke GitHub, GitLab, atau Bitbucket.
2. Buka [https://vercel.com/new](https://vercel.com/new) dan impor repositori tersebut.
3. Pastikan konfigurasi build:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Tambahkan **Environment Variables** pada halaman konfigurasi Vercel:
   - `VITE_SUPABASE_URL` = URL project Supabase Anda
   - `VITE_SUPABASE_ANON_KEY` = anon / publishable key Supabase Anda
   - `VITE_USE_EDGE_FUNCTIONS` = `false` (atau `true` jika Edge Function sudah di-deploy)
5. Klik **Deploy**.
6. Setelah URL produksi aktif, tambahkan URL Vercel ke **Supabase Dashboard -> Authentication -> URL Configuration** (`Site URL` dan `Redirect URLs`).

---

## 6. Format File & Validasi Keamanan

- Format file yang didukung: **PDF**, **DOCX**, **XLSX**, **JPG/JPEG**.
- Ukuran maksimal per file: **25 MB**.
- Nama folder dan file disanitasi agar bebas karakter path traversal (`..`, `/`, `\`).
- Row Level Security (RLS) memastikan pengunjung publik hanya memiliki akses baca, sedangkan operasi tambah/ubah/hapus hanya dapat dijalankan oleh akun administrator yang terdaftar di `public.admin_users`.
- `SUPABASE_SERVICE_ROLE_KEY` tidak pernah dikirim atau disimpan pada kode frontend.
