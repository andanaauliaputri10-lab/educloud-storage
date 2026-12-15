import type { BucketDefinition, BucketName, SupportedFileType } from '../types/storage';

export const MANDATORY_BUCKETS: BucketDefinition[] = [
  {
    name: 'bucket-akademik',
    displayName: 'Akademik',
    description: 'Penyimpanan data mahasiswa, nilai, KRS, dan transkrip nilai.',
    initialFolders: ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'],
  },
  {
    name: 'bucket-dosen',
    displayName: 'Dosen',
    description: 'Penyimpanan data dosen, RPS, dan materi pengajaran.',
    initialFolders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    name: 'bucket-materi',
    displayName: 'Materi Perkuliahan',
    description: 'Penyimpanan materi kuliah, modul perkuliahan, presentasi, dan tugas kuliah.',
    initialFolders: ['Materi_Kuliah', 'Modul_Perkuliahan', 'Presentasi', 'Tugas_Kuliah'],
  },
  {
    name: 'bucket-administrasi',
    displayName: 'Administrasi',
    description: 'Penyimpanan surat menyurat, dokumen keuangan, data administrasi, dan laporan.',
    initialFolders: ['Surat_Menyurat', 'Dokumen_Keuangan', 'Data_Administrasi', 'Laporan'],
  },
  {
    name: 'bucket-arsip',
    displayName: 'Arsip Akademik',
    description: 'Penyimpanan arsip akademik, mahasiswa, dosen, dan arsip lama.',
    initialFolders: ['Arsip_Akademik', 'Arsip_Mahasiswa', 'Arsip_Dosen', 'Arsip_Lama'],
  },
];

export const BUCKET_MAP = new Map<BucketName, BucketDefinition>(
  MANDATORY_BUCKETS.map((bucket) => [bucket.name, bucket]),
);

export const ALLOWED_FILE_EXTENSIONS: Record<string, SupportedFileType> = {
  pdf: 'PDF',
  docx: 'DOCX',
  xlsx: 'XLSX',
  jpg: 'JPG',
  jpeg: 'JPG',
};

export const ALLOWED_MIME_TYPES: Record<string, SupportedFileType> = {
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
  'image/jpeg': 'JPG',
};

export const SUPPORTED_FILE_TYPES: SupportedFileType[] = ['PDF', 'DOCX', 'XLSX', 'JPG'];

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const ACCEPT_FILE_ATTRIBUTE = '.pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg';

export function getBucketDefinition(name: BucketName): BucketDefinition {
  return BUCKET_MAP.get(name) ?? MANDATORY_BUCKETS[0];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value >= 100 || exponent === 0 ? value.toFixed(0) : value.toFixed(value >= 10 ? 1 : 2)} ${units[exponent]}`;
}

export function formatDateID(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDateID(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function sanitizeFolderName(raw: string): string {
  return raw
    .trim()
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\/\\:*?"<>|,()%';`]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 80);
}

export function validateFolderName(raw: string): { valid: boolean; value: string; error?: string } {
  const cleaned = sanitizeFolderName(raw);
  if (!cleaned) {
    return { valid: false, value: '', error: 'Nama folder tidak boleh kosong atau hanya berisi simbol terlarang.' };
  }
  if (cleaned === '.' || cleaned === '..' || cleaned.includes('..')) {
    return { valid: false, value: cleaned, error: 'Nama folder tidak valid.' };
  }
  return { valid: true, value: cleaned };
}

export function sanitizeFileName(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\/\\:*?"<>|]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/g, '')
    .replace(/\s+/g, '_');

  return trimmed.slice(0, 140);
}

export function detectFileType(file: File): SupportedFileType | null {
  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  const typeByExt = ALLOWED_FILE_EXTENSIONS[ext];
  if (!typeByExt) return null;

  // Browser MIME type can occasionally be empty for docx/xlsx on some OSes, so
  // validate strictly when present and match against extension.
  if (file.type) {
    const typeByMime = ALLOWED_MIME_TYPES[file.type];
    if (typeByMime && typeByMime !== typeByExt) return null;
    if (!typeByMime && file.type !== 'application/octet-stream') return null;
  }

  return typeByExt;
}

export function getExtensionFromName(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === fileName.length - 1) return '';
  return fileName.slice(lastDot + 1).toLowerCase();
}

export function joinStoragePath(folderPath: string, name: string): string {
  const cleanFolder = folderPath.replace(/^\/+|\/+$/g, '');
  const cleanName = name.replace(/^\/+|\/+$/g, '');
  return cleanFolder ? `${cleanFolder}/${cleanName}` : cleanName;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'blob:';
  } catch {
    return false;
  }
}

export function getParentPath(fullPath: string): string {
  const idx = fullPath.lastIndexOf('/');
  return idx === -1 ? '' : fullPath.slice(0, idx);
}

export function getLeafName(fullPath: string): string {
  const idx = fullPath.lastIndexOf('/');
  return idx === -1 ? fullPath : fullPath.slice(idx + 1);
}
