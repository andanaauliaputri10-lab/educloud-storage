import {
  MANDATORY_BUCKETS,
  MAX_FILE_SIZE_BYTES,
  detectFileType,
  getExtensionFromName,
  getParentPath,
  isSafeHttpUrl,
  joinStoragePath,
  sanitizeFileName,
  validateFolderName,
} from '../lib/constants';
import { getSupabaseClient, useEdgeFunctions } from '../lib/supabase';
import type {
  BucketName,
  BucketStats,
  DashboardSummary,
  FileRecord,
  FolderRecord,
  SearchFilters,
} from '../types/storage';

function friendlyDbError(error: unknown, fallback: string): Error {
  if (error && typeof error === 'object') {
    const err = error as { message?: string; code?: string };
    if (err.code === '42501') {
      return new Error('Akses ditolak oleh kebijakan keamanan (RLS). Pastikan Anda login sebagai administrator.');
    }
    if (err.code === '23505') {
      return new Error('Data dengan nama atau path tersebut sudah ada.');
    }
    if (err.code === '42P01') {
      return new Error('Tabel database belum ditemukan. Jalankan supabase/schema.sql di SQL Editor Supabase terlebih dahulu.');
    }
    if (err.message) {
      return new Error(err.message);
    }
  }
  return new Error(fallback);
}

function escapeIlike(input: string): string {
  return input.replace(/[%_\\]/g, (ch) => `\\${ch}`);
}

export async function checkIsAdmin(userId: string): Promise<boolean> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw friendlyDbError(error, 'Gagal memeriksa hak akses administrator.');
  }
  return Boolean(data?.user_id);
}

export async function fetchAllFolders(bucketName?: BucketName): Promise<FolderRecord[]> {
  const client = getSupabaseClient();
  let query = client
    .from('folders')
    .select('id, bucket_name, folder_name, parent_path, full_path, created_by, created_at, updated_at')
    .order('full_path', { ascending: true });

  if (bucketName) {
    query = query.eq('bucket_name', bucketName);
  }

  const { data, error } = await query;
  if (error) {
    throw friendlyDbError(error, 'Gagal memuat daftar folder.');
  }
  return (data ?? []) as FolderRecord[];
}

export async function fetchAllFilesMetadata(): Promise<FileRecord[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('files')
    .select(
      'id, bucket_name, folder_path, file_name, file_type, file_size, storage_path, mime_type, uploaded_by, created_at, updated_at',
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw friendlyDbError(error, 'Gagal memuat metadata file.');
  }
  return (data ?? []) as FileRecord[];
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const [folders, files] = await Promise.all([fetchAllFolders(), fetchAllFilesMetadata()]);

  const bucketStats: BucketStats[] = MANDATORY_BUCKETS.map((def) => {
    const bucketFolders = folders.filter((f) => f.bucket_name === def.name);
    const bucketFiles = files.filter((f) => f.bucket_name === def.name);
    const totalBytes = bucketFiles.reduce((sum, item) => sum + Number(item.file_size || 0), 0);

    return {
      name: def.name,
      displayName: def.displayName,
      description: def.description,
      folderCount: bucketFolders.length,
      fileCount: bucketFiles.length,
      totalBytes,
    };
  });

  const totalBytes = files.reduce((sum, item) => sum + Number(item.file_size || 0), 0);

  return {
    totalBuckets: MANDATORY_BUCKETS.length,
    totalFolders: folders.length,
    totalFiles: files.length,
    totalBytes,
    buckets: bucketStats,
    recentFiles: files.slice(0, 8),
  };
}

export async function fetchFolderContents(
  bucketName: BucketName,
  folderPath: string,
): Promise<{ folders: FolderRecord[]; files: FileRecord[] }> {
  const client = getSupabaseClient();
  const normalizedPath = folderPath.replace(/^\/+|\/+$/g, '');

  const [foldersRes, filesRes] = await Promise.all([
    client
      .from('folders')
      .select('id, bucket_name, folder_name, parent_path, full_path, created_by, created_at, updated_at')
      .eq('bucket_name', bucketName)
      .eq('parent_path', normalizedPath)
      .order('folder_name', { ascending: true }),
    client
      .from('files')
      .select(
        'id, bucket_name, folder_path, file_name, file_type, file_size, storage_path, mime_type, uploaded_by, created_at, updated_at',
      )
      .eq('bucket_name', bucketName)
      .eq('folder_path', normalizedPath)
      .order('created_at', { ascending: false }),
  ]);

  if (foldersRes.error) {
    throw friendlyDbError(foldersRes.error, 'Gagal memuat subfolder.');
  }
  if (filesRes.error) {
    throw friendlyDbError(filesRes.error, 'Gagal memuat file di folder ini.');
  }

  return {
    folders: (foldersRes.data ?? []) as FolderRecord[],
    files: (filesRes.data ?? []) as FileRecord[],
  };
}

export async function searchFilesGlobal(filters: SearchFilters): Promise<FileRecord[]> {
  const client = getSupabaseClient();
  let query = client
    .from('files')
    .select(
      'id, bucket_name, folder_path, file_name, file_type, file_size, storage_path, mime_type, uploaded_by, created_at, updated_at',
    )
    .order('created_at', { ascending: false });

  if (filters.bucketName !== 'ALL') {
    query = query.eq('bucket_name', filters.bucketName);
  }
  if (filters.fileType !== 'ALL') {
    query = query.eq('file_type', filters.fileType);
  }
  const trimmed = filters.query.trim();
  if (trimmed) {
    query = query.ilike('file_name', `%${escapeIlike(trimmed)}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw friendlyDbError(error, 'Pencarian file gagal dijalankan.');
  }
  return (data ?? []) as FileRecord[];
}

export async function countFolderDescendants(
  bucketName: BucketName,
  fullPath: string,
): Promise<{ folderCount: number; fileCount: number }> {
  const client = getSupabaseClient();
  const escapedPrefix = escapeIlike(fullPath);

  const [subfoldersRes, filesRes] = await Promise.all([
    client
      .from('folders')
      .select('id', { count: 'exact', head: true })
      .eq('bucket_name', bucketName)
      .or(`full_path.eq.${fullPath},full_path.like.${escapedPrefix}/%`),
    client
      .from('files')
      .select('id', { count: 'exact', head: true })
      .eq('bucket_name', bucketName)
      .or(`folder_path.eq.${fullPath},folder_path.like.${escapedPrefix}/%`),
  ]);

  if (subfoldersRes.error) {
    throw friendlyDbError(subfoldersRes.error, 'Gagal menghitung subfolder.');
  }
  if (filesRes.error) {
    throw friendlyDbError(filesRes.error, 'Gagal menghitung file di dalam folder.');
  }

  return {
    folderCount: Math.max(0, (subfoldersRes.count ?? 1) - 1),
    fileCount: filesRes.count ?? 0,
  };
}

export async function createFolder(
  bucketName: BucketName,
  parentPath: string,
  rawName: string,
  userId: string,
): Promise<FolderRecord> {
  const validation = validateFolderName(rawName);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Nama folder tidak valid.');
  }

  const normalizedParent = parentPath.replace(/^\/+|\/+$/g, '');
  const fullPath = joinStoragePath(normalizedParent, validation.value);
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('folders')
    .insert({
      bucket_name: bucketName,
      folder_name: validation.value,
      parent_path: normalizedParent,
      full_path: fullPath,
      created_by: userId,
    })
    .select('id, bucket_name, folder_name, parent_path, full_path, created_by, created_at, updated_at')
    .single();

  if (error) {
    throw friendlyDbError(error, 'Gagal membuat folder baru.');
  }
  return data as FolderRecord;
}

export async function renameFolder(folder: FolderRecord, rawNewName: string): Promise<string> {
  const validation = validateFolderName(rawNewName);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Nama folder tidak valid.');
  }

  const newName = validation.value;
  if (newName === folder.folder_name) {
    return folder.full_path;
  }

  const oldPath = folder.full_path;
  const newPath = joinStoragePath(folder.parent_path, newName);
  const client = getSupabaseClient();

  // Pastikan nama target belum dipakai
  const { data: existing } = await client
    .from('folders')
    .select('id')
    .eq('bucket_name', folder.bucket_name)
    .eq('full_path', newPath)
    .maybeSingle();
  if (existing) {
    throw new Error(`Folder "${newName}" sudah ada di lokasi ini.`);
  }

  const escapedPrefix = escapeIlike(oldPath);

  const [descendantFoldersRes, descendantFilesRes] = await Promise.all([
    client
      .from('folders')
      .select('id, folder_name, parent_path, full_path')
      .eq('bucket_name', folder.bucket_name)
      .or(`full_path.eq.${oldPath},full_path.like.${escapedPrefix}/%`),
    client
      .from('files')
      .select('id, folder_path, storage_path, file_name')
      .eq('bucket_name', folder.bucket_name)
      .or(`folder_path.eq.${oldPath},folder_path.like.${escapedPrefix}/%`),
  ]);

  if (descendantFoldersRes.error) {
    throw friendlyDbError(descendantFoldersRes.error, 'Gagal membaca struktur subfolder.');
  }
  if (descendantFilesRes.error) {
    throw friendlyDbError(descendantFilesRes.error, 'Gagal membaca file di dalam folder.');
  }

  const filesToMove = descendantFilesRes.data ?? [];
  const movedPairs: Array<{ from: string; to: string }> = [];

  // Pindahkan objek fisik di Supabase Storage terlebih dahulu
  try {
    for (const file of filesToMove) {
      const updatedStoragePath = file.storage_path.startsWith(`${oldPath}/`)
        ? `${newPath}${file.storage_path.slice(oldPath.length)}`
        : joinStoragePath(newPath, file.file_name);

      if (updatedStoragePath !== file.storage_path) {
        const { error: moveError } = await client.storage
          .from(folder.bucket_name)
          .move(file.storage_path, updatedStoragePath);
        if (moveError) {
          throw new Error(`Gagal memindahkan file "${file.file_name}": ${moveError.message}`);
        }
        movedPairs.push({ from: file.storage_path, to: updatedStoragePath });
      }
    }

    // Perbarui metadata folder (folder utama dan seluruh subfolder)
    const foldersToUpdate = descendantFoldersRes.data ?? [];
    for (const target of foldersToUpdate) {
      const updatedFullPath =
        target.full_path === oldPath ? newPath : `${newPath}${target.full_path.slice(oldPath.length)}`;
      const updatedParentPath = getParentPath(updatedFullPath);
      const updatedFolderName = target.full_path === oldPath ? newName : target.folder_name;

      const { error: folderUpdateErr } = await client
        .from('folders')
        .update({
          folder_name: updatedFolderName,
          parent_path: updatedParentPath,
          full_path: updatedFullPath,
        })
        .eq('id', target.id);
      if (folderUpdateErr) throw folderUpdateErr;
    }

    // Perbarui metadata file
    for (const file of filesToMove) {
      const updatedFolderPath =
        file.folder_path === oldPath ? newPath : `${newPath}${file.folder_path.slice(oldPath.length)}`;
      const updatedStoragePath = file.storage_path.startsWith(`${oldPath}/`)
        ? `${newPath}${file.storage_path.slice(oldPath.length)}`
        : joinStoragePath(newPath, file.file_name);

      const { error: fileUpdateErr } = await client
        .from('files')
        .update({
          folder_path: updatedFolderPath,
          storage_path: updatedStoragePath,
        })
        .eq('id', file.id);
      if (fileUpdateErr) throw fileUpdateErr;
    }
  } catch (err) {
    // Rollback objek storage jika update DB gagal
    for (const pair of movedPairs.reverse()) {
      await client.storage.from(folder.bucket_name).move(pair.to, pair.from);
    }
    throw friendlyDbError(err, 'Gagal mengubah nama folder.');
  }

  return newPath;
}

export async function deleteFolderCascade(folder: FolderRecord): Promise<number> {
  const client = getSupabaseClient();

  if (useEdgeFunctions) {
    const { data, error } = await client.functions.invoke('admin-bucket-ops', {
      body: {
        action: 'delete_folder_cascade',
        bucketName: folder.bucket_name,
        folderPath: folder.full_path,
      },
    });
    if (error) {
      throw friendlyDbError(error, 'Gagal menghapus folder melalui Edge Function.');
    }
    return Number((data as { deletedFiles?: number } | null)?.deletedFiles ?? 0);
  }

  const escapedPrefix = escapeIlike(folder.full_path);

  const { data: filesToDelete, error: listError } = await client
    .from('files')
    .select('id, storage_path')
    .eq('bucket_name', folder.bucket_name)
    .or(`folder_path.eq.${folder.full_path},folder_path.like.${escapedPrefix}/%`);

  if (listError) {
    throw friendlyDbError(listError, 'Gagal membaca isi folder yang akan dihapus.');
  }

  const rows = filesToDelete ?? [];
  if (rows.length > 0) {
    const storagePaths = rows.map((row) => row.storage_path);
    const { error: storageError } = await client.storage.from(folder.bucket_name).remove(storagePaths);
    if (storageError) {
      throw friendlyDbError(storageError, 'Gagal menghapus file fisik dari Supabase Storage.');
    }

    const { error: deleteFilesErr } = await client
      .from('files')
      .delete()
      .in(
        'id',
        rows.map((row) => row.id),
      );
    if (deleteFilesErr) {
      throw friendlyDbError(deleteFilesErr, 'Gagal menghapus metadata file dari database.');
    }
  }

  const { error: deleteFoldersErr } = await client
    .from('folders')
    .delete()
    .eq('bucket_name', folder.bucket_name)
    .or(`full_path.eq.${folder.full_path},full_path.like.${escapedPrefix}/%`);

  if (deleteFoldersErr) {
    throw friendlyDbError(deleteFoldersErr, 'Gagal menghapus folder dari database.');
  }

  return rows.length;
}

export async function uploadFileToBucket(
  bucketName: BucketName,
  folderPath: string,
  file: File,
  userId: string,
): Promise<FileRecord> {
  const detectedType = detectFileType(file);
  if (!detectedType) {
    throw new Error('Format file tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Ukuran file melebihi batas maksimal 25 MB.');
  }

  const cleanFileName = sanitizeFileName(file.name);
  if (!cleanFileName) {
    throw new Error('Nama file tidak valid.');
  }

  const normalizedFolder = folderPath.replace(/^\/+|\/+$/g, '');
  const client = getSupabaseClient();

  // Pastikan storage_path unik bila file bernama sama sudah ada
  let candidateName = cleanFileName;
  let storagePath = joinStoragePath(normalizedFolder, candidateName);

  const { data: existing } = await client
    .from('files')
    .select('id')
    .eq('bucket_name', bucketName)
    .eq('storage_path', storagePath)
    .maybeSingle();

  if (existing) {
    const ext = getExtensionFromName(cleanFileName);
    const base = ext ? cleanFileName.slice(0, -(ext.length + 1)) : cleanFileName;
    const suffix = Date.now().toString(36).slice(-4);
    candidateName = ext ? `${base}_${suffix}.${ext}` : `${base}_${suffix}`;
    storagePath = joinStoragePath(normalizedFolder, candidateName);
  }

  const mimeMap: Record<string, string> = {
    PDF: 'application/pdf',
    DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    JPG: 'image/jpeg',
  };
  const contentType = file.type || mimeMap[detectedType];

  const { error: uploadError } = await client.storage.from(bucketName).upload(storagePath, file, {
    contentType,
    upsert: false,
  });

  if (uploadError) {
    throw friendlyDbError(uploadError, 'Gagal mengunggah file ke Supabase Storage.');
  }

  const { data, error: insertError } = await client
    .from('files')
    .insert({
      bucket_name: bucketName,
      folder_path: normalizedFolder,
      file_name: candidateName,
      file_type: detectedType,
      file_size: file.size,
      storage_path: storagePath,
      mime_type: contentType,
      uploaded_by: userId,
    })
    .select(
      'id, bucket_name, folder_path, file_name, file_type, file_size, storage_path, mime_type, uploaded_by, created_at, updated_at',
    )
    .single();

  if (insertError) {
    // Hapus file fisik agar tidak menjadi file yatim
    await client.storage.from(bucketName).remove([storagePath]);
    throw friendlyDbError(insertError, 'Gagal menyimpan metadata file ke database.');
  }

  return data as FileRecord;
}

export async function renameFileRecord(fileRecord: FileRecord, rawNewName: string): Promise<FileRecord> {
  const originalExt = getExtensionFromName(fileRecord.file_name);
  let cleaned = sanitizeFileName(rawNewName);

  if (!cleaned) {
    throw new Error('Nama file baru tidak boleh kosong.');
  }

  // Pertahankan ekstensi asli jika pengguna menghapusnya
  const newExt = getExtensionFromName(cleaned);
  if (!newExt && originalExt) {
    cleaned = `${cleaned}.${originalExt}`;
  } else if (newExt && originalExt && newExt !== originalExt) {
    throw new Error(`Ekstensi file harus tetap .${originalExt} agar sesuai format aslinya.`);
  }

  if (cleaned === fileRecord.file_name) {
    return fileRecord;
  }

  const newStoragePath = joinStoragePath(fileRecord.folder_path, cleaned);
  const client = getSupabaseClient();

  const { data: collision } = await client
    .from('files')
    .select('id')
    .eq('bucket_name', fileRecord.bucket_name)
    .eq('storage_path', newStoragePath)
    .maybeSingle();

  if (collision) {
    throw new Error(`File "${cleaned}" sudah ada di folder ini.`);
  }

  const { error: moveError } = await client.storage
    .from(fileRecord.bucket_name)
    .move(fileRecord.storage_path, newStoragePath);

  if (moveError) {
    throw friendlyDbError(moveError, 'Gagal memindahkan lokasi file di Supabase Storage.');
  }

  const { data, error: updateError } = await client
    .from('files')
    .update({
      file_name: cleaned,
      storage_path: newStoragePath,
    })
    .eq('id', fileRecord.id)
    .select(
      'id, bucket_name, folder_path, file_name, file_type, file_size, storage_path, mime_type, uploaded_by, created_at, updated_at',
    )
    .single();

  if (updateError) {
    // Kembalikan lokasi file fisik apabila update metadata gagal
    await client.storage.from(fileRecord.bucket_name).move(newStoragePath, fileRecord.storage_path);
    throw friendlyDbError(updateError, 'Gagal memperbarui metadata file.');
  }

  return data as FileRecord;
}

export async function deleteFileRecord(fileRecord: FileRecord): Promise<void> {
  const client = getSupabaseClient();

  const { error: storageError } = await client.storage
    .from(fileRecord.bucket_name)
    .remove([fileRecord.storage_path]);

  if (storageError) {
    throw friendlyDbError(storageError, 'Gagal menghapus file fisik dari Supabase Storage.');
  }

  const { error: dbError } = await client.from('files').delete().eq('id', fileRecord.id);
  if (dbError) {
    throw friendlyDbError(dbError, 'Gagal menghapus metadata file dari database.');
  }
}

export async function getFilePreviewUrl(fileRecord: FileRecord): Promise<string> {
  const client = getSupabaseClient();

  // Coba signed URL (mendukung bucket privat maupun publik), fallback ke public URL
  const { data: signedData } = await client.storage
    .from(fileRecord.bucket_name)
    .createSignedUrl(fileRecord.storage_path, 3600);

  if (signedData?.signedUrl && isSafeHttpUrl(signedData.signedUrl)) {
    return signedData.signedUrl;
  }

  const { data: publicData } = client.storage
    .from(fileRecord.bucket_name)
    .getPublicUrl(fileRecord.storage_path);

  if (publicData?.publicUrl && isSafeHttpUrl(publicData.publicUrl)) {
    return publicData.publicUrl;
  }

  throw new Error('Tidak dapat membuat tautan preview file yang valid.');
}

export async function fetchFileBlob(fileRecord: FileRecord): Promise<Blob> {
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from(fileRecord.bucket_name)
    .download(fileRecord.storage_path);

  if (error || !data) {
    throw friendlyDbError(error, 'Gagal mengambil file dari Supabase Storage.');
  }
  return data;
}

export async function downloadFileRecord(fileRecord: FileRecord): Promise<void> {
  const data = await fetchFileBlob(fileRecord);
  const blobUrl = URL.createObjectURL(data);
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileRecord.file_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  }
}

export async function syncInitialDefaultFolders(userId: string): Promise<number> {
  const client = getSupabaseClient();
  const rows = MANDATORY_BUCKETS.flatMap((bucket) =>
    bucket.initialFolders.map((folderName) => ({
      bucket_name: bucket.name,
      folder_name: folderName,
      parent_path: '',
      full_path: folderName,
      created_by: userId,
    })),
  );

  const { data, error } = await client
    .from('folders')
    .upsert(rows, { onConflict: 'bucket_name,full_path', ignoreDuplicates: true })
    .select('id');

  if (error) {
    throw friendlyDbError(error, 'Gagal menyinkronkan struktur folder awal.');
  }
  return data?.length ?? 0;
}
