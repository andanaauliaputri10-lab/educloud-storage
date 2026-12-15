import DOMPurify from 'dompurify';
import {
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import mammoth from 'mammoth';
import { useEffect, useMemo, useRef, useState } from 'react';
import readXlsxFile from 'read-excel-file/browser';
import {
  formatBytes,
  formatDateID,
  getExtensionFromName,
  isSafeHttpUrl,
} from '../lib/constants';
import { fetchFileBlob, getFilePreviewUrl } from '../services/storageService';
import type { FileRecord } from '../types/storage';
import { FileTypeIcon } from './FileTypeIcon';

interface FilePreviewModalProps {
  file: FileRecord | null;
  onClose: () => void;
  onDownload: (file: FileRecord) => void;
}

interface ParsedSheet {
  name: string;
  rows: string[][];
  totalRows: number;
  totalCols: number;
  truncatedRows: boolean;
  truncatedCols: boolean;
}

const MAX_PREVIEW_ROWS = 500;
const MAX_PREVIEW_COLS = 40;

function columnIndexToLabel(index: number): string {
  let label = '';
  let current = index;
  while (current >= 0) {
    label = String.fromCharCode((current % 26) + 65) + label;
    current = Math.floor(current / 26) - 1;
  }
  return label;
}

function sanitizeDocxHtml(rawHtml: string): string {
  const clean = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style', 'form', 'input', 'button'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });

  // Ensure external links inside DOCX open safely in a new tab and reject unsafe protocols
  const parser = new DOMParser();
  const doc = parser.parseFromString(clean, 'text/html');
  doc.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') ?? '';
    if (!isSafeHttpUrl(href)) {
      anchor.removeAttribute('href');
    } else {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });
  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? '';
    const isDataImage = /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(src);
    if (!isDataImage && !isSafeHttpUrl(src)) {
      img.remove();
    } else {
      img.setAttribute('referrerpolicy', 'no-referrer');
    }
  });
  return doc.body.innerHTML;
}

async function parseWorkbook(blob: Blob): Promise<ParsedSheet[]> {
  const sheets = await readXlsxFile(blob);
  return sheets.map((sheetObj) => {
    const rawRows = sheetObj.data;
    const totalRows = rawRows.length;
    const totalCols = rawRows.reduce((max, row) => Math.max(max, row.length), 0);
    const cappedCols = Math.min(totalCols, MAX_PREVIEW_COLS);
    const cappedRows = rawRows.slice(0, MAX_PREVIEW_ROWS).map((row) =>
      Array.from({ length: cappedCols }, (_, colIndex) => {
        const value = row[colIndex];
        if (value === null || value === undefined) return '';
        if (value instanceof Date && !Number.isNaN(value.getTime())) {
          return new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }).format(value);
        }
        return String(value);
      }),
    );

    return {
      name: sheetObj.sheet,
      rows: cappedRows,
      totalRows,
      totalCols,
      truncatedRows: totalRows > MAX_PREVIEW_ROWS,
      truncatedCols: totalCols > MAX_PREVIEW_COLS,
    };
  });
}

export function FilePreviewModal({ file, onClose, onDownload }: FilePreviewModalProps) {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [externalUrl, setExternalUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageZoomed, setImageZoomed] = useState(false);
  const [docxHtml, setDocxHtml] = useState<string | null>(null);
  const [docxMessages, setDocxMessages] = useState<number>(0);
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [unsupportedReason, setUnsupportedReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const revokeActiveBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  useEffect(() => {
    if (!file) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, onClose]);

  useEffect(() => {
    revokeActiveBlob();
    setPdfBlobUrl(null);
    setExternalUrl(null);
    setImageUrl(null);
    setImageFailed(false);
    setImageZoomed(false);
    setDocxHtml(null);
    setDocxMessages(0);
    setSheets([]);
    setActiveSheetIdx(0);
    setUnsupportedReason(null);
    setError(null);

    if (!file) {
      setLoading(false);
      return;
    }

    const ext = getExtensionFromName(file.file_name);
    const isPdf = file.file_type === 'PDF' || ext === 'pdf';
    const isImage = file.file_type === 'JPG' || ext === 'jpg' || ext === 'jpeg';
    const isDocx = file.file_type === 'DOCX' || ext === 'docx';
    const isLegacyDoc = ext === 'doc';
    const isXlsx = file.file_type === 'XLSX' || ext === 'xlsx';

    if (isLegacyDoc) {
      setLoading(false);
      setUnsupportedReason(
        'Format dokumen biner lama (.doc) tidak dapat dirender langsung di browser. Unduh file untuk membukanya di Microsoft Word atau LibreOffice.',
      );
      return;
    }

    if (!isPdf && !isImage && !isDocx && !isXlsx) {
      setLoading(false);
      setUnsupportedReason(
        `Preview langsung belum didukung untuk format ${file.file_type}. Unduh file untuk membukanya dengan aplikasi terkait.`,
      );
      return;
    }

    let cancelled = false;
    setLoading(true);

    const loadPreview = async () => {
      if (isImage) {
        try {
          const url = await getFilePreviewUrl(file);
          if (!cancelled && isSafeHttpUrl(url)) {
            setImageUrl(url);
            setExternalUrl(url);
            return;
          }
        } catch {
          // Fallback to read-only blob when signed/public URL cannot be created
        }
        const blob = await fetchFileBlob(file);
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(blob);
        blobUrlRef.current = objectUrl;
        setImageUrl(objectUrl);
        return;
      }

      if (isPdf) {
        // Also fetch safe external link in parallel for "Buka Tab Baru"
        getFilePreviewUrl(file)
          .then((url) => {
            if (!cancelled && isSafeHttpUrl(url)) {
              setExternalUrl(url);
            }
          })
          .catch(() => {
            // Non-blocking
          });

        const blob = await fetchFileBlob(file);
        if (cancelled) return;
        const pdfBlob =
          blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
        const objectUrl = URL.createObjectURL(pdfBlob);
        blobUrlRef.current = objectUrl;
        setPdfBlobUrl(objectUrl);
        return;
      }

      if (isDocx) {
        const blob = await fetchFileBlob(file);
        if (cancelled) return;
        const arrayBuffer = await blob.arrayBuffer();
        const result = await mammoth.convertToHtml({ arrayBuffer });
        if (cancelled) return;
        const sanitized = sanitizeDocxHtml(result.value);
        setDocxHtml(sanitized);
        setDocxMessages(result.messages.filter((m) => m.type === 'warning').length);
        return;
      }

      if (isXlsx) {
        const blob = await fetchFileBlob(file);
        if (cancelled) return;
        const parsed = await parseWorkbook(blob);
        if (cancelled) return;
        if (parsed.length === 0) {
          setUnsupportedReason('Spreadsheet ini tidak memiliki lembar kerja (sheet) untuk ditampilkan.');
          return;
        }
        setSheets(parsed);
        setActiveSheetIdx(0);
      }
    };

    loadPreview()
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal memuat preview file. Silakan unduh file untuk membukanya.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      revokeActiveBlob();
    };
  }, [file]);

  const activeSheet = useMemo(
    () => (sheets.length > 0 ? sheets[Math.min(activeSheetIdx, sheets.length - 1)] : null),
    [sheets, activeSheetIdx],
  );

  if (!file) return null;

  const isPdf = Boolean(pdfBlobUrl);
  const isImage = Boolean(imageUrl) && !imageFailed;
  const isDocx = docxHtml !== null;
  const isXlsx = Boolean(activeSheet);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-file-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <FileTypeIcon fileType={file.file_type} size="sm" />
            <div className="min-w-0">
              <h2
                id="preview-file-title"
                className="truncate text-sm font-semibold text-slate-900"
                title={file.file_name}
              >
                {file.file_name}
              </h2>
              <p className="truncate text-xs text-slate-500 tabular-nums">
                <span className="font-mono">{file.bucket_name}</span>
                <span> / </span>
                <span className="font-mono">{file.folder_path || 'root'}</span>
                <span aria-hidden="true"> · </span>
                <span>{formatBytes(file.file_size)}</span>
                <span aria-hidden="true"> · </span>
                <span>{formatDateID(file.created_at)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isImage ? (
              <button
                type="button"
                onClick={() => setImageZoomed((prev) => !prev)}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex whitespace-nowrap"
                title={imageZoomed ? 'Sesuaikan layar' : 'Ukuran penuh'}
              >
                {imageZoomed ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span>{imageZoomed ? 'Sesuaikan' : 'Perbesar'}</span>
              </button>
            ) : null}

            {externalUrl && isSafeHttpUrl(externalUrl) ? (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Tab Baru
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-slate-100 p-3 sm:p-4">
          {loading ? (
            <div className="flex h-[58vh] items-center justify-center rounded-xl bg-white">
              <div className="flex flex-col items-center gap-2.5 text-sm text-slate-600">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                <span>Memuat preview {file.file_type}...</span>
              </div>
            </div>
          ) : error ? (
            <div className="flex h-[48vh] items-center justify-center">
              <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center">
                <p className="text-sm font-medium text-slate-900">Preview tidak dapat dimuat</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{error}</p>
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh File
                </button>
              </div>
            </div>
          ) : isPdf && pdfBlobUrl ? (
            <div className="h-[72vh] overflow-hidden rounded-xl border border-slate-200 bg-white">
              <iframe
                src={pdfBlobUrl}
                title={`Preview ${file.file_name}`}
                className="h-full w-full"
              />
            </div>
          ) : isImage && imageUrl ? (
            <div
              className={`flex min-h-[48vh] rounded-xl bg-white p-4 ${
                imageZoomed
                  ? 'overflow-auto items-start justify-start'
                  : 'items-center justify-center'
              }`}
            >
              <img
                src={imageUrl}
                alt={file.file_name}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className={
                  imageZoomed
                    ? 'max-w-none rounded-lg'
                    : 'max-h-[70vh] w-auto rounded-lg object-contain'
                }
              />
            </div>
          ) : isDocx && docxHtml !== null ? (
            <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white px-6 py-7 sm:px-10 sm:py-9 shadow-xs">
              {docxMessages > 0 ? (
                <p className="mb-5 border-b border-slate-100 pb-3 text-xs text-slate-500">
                  Mode baca dokumen DOCX — beberapa tata letak lanjutan mungkin disederhanakan. Unduh file untuk tampilan persis aslinya.
                </p>
              ) : null}
              {docxHtml.trim() ? (
                <article
                  className="text-sm leading-relaxed text-slate-800 [&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:text-slate-900 [&_h2]:mt-5 [&_h2]:mb-2.5 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-slate-900 [&_h4]:mt-3 [&_h4]:mb-1.5 [&_h4]:text-sm [&_h4]:font-semibold [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1 [&_blockquote]:my-3 [&_blockquote]:border-y [&_blockquote]:border-slate-200 [&_blockquote]:bg-slate-50 [&_blockquote]:px-4 [&_blockquote]:py-2 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_a]:text-emerald-700 [&_a]:underline [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-2 [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg [&_strong]:font-semibold [&_strong]:text-slate-900"
                  dangerouslySetInnerHTML={{ __html: docxHtml }}
                />
              ) : (
                <div className="py-12 text-center text-sm text-slate-500">
                  Dokumen ini tidak memiliki konten teks yang dapat ditampilkan.
                </div>
              )}
            </div>
          ) : isXlsx && activeSheet ? (
            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
              {/* Sheet Tabs & Meta */}
              <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
                  {sheets.map((sheet, index) => (
                    <button
                      key={sheet.name}
                      type="button"
                      onClick={() => setActiveSheetIdx(index)}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        index === activeSheetIdx
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sheet.name}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  {activeSheet.totalRows} baris · {activeSheet.totalCols} kolom
                  {activeSheet.truncatedRows || activeSheet.truncatedCols
                    ? ` (menampilkan maks. ${MAX_PREVIEW_ROWS}×${MAX_PREVIEW_COLS})`
                    : ''}
                </p>
              </div>

              {/* Spreadsheet Grid */}
              {activeSheet.rows.length === 0 ? (
                <div className="px-6 py-16 text-center text-sm text-slate-500">
                  Lembar kerja &ldquo;{activeSheet.name}&rdquo; kosong.
                </div>
              ) : (
                <div className="max-h-[65vh] overflow-auto">
                  <table className="w-full border-collapse text-left text-xs tabular-nums">
                    <thead className="sticky top-0 z-10 bg-slate-50">
                      <tr>
                        <th className="sticky left-0 z-20 w-10 border-r border-b border-slate-200 bg-slate-100 px-2 py-2 text-center font-mono font-medium text-slate-500">
                          #
                        </th>
                        {Array.from({ length: activeSheet.rows[0]?.length ?? 0 }, (_, colIdx) => (
                          <th
                            key={colIdx}
                            className="min-w-[110px] border-r border-b border-slate-200 px-3 py-2 font-mono font-medium text-slate-600 last:border-r-0"
                          >
                            {columnIndexToLabel(colIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeSheet.rows.map((row, rowIdx) => (
                        <tr
                          key={rowIdx}
                          className={
                            rowIdx === 0
                              ? 'bg-emerald-50/40 font-medium text-slate-900'
                              : 'hover:bg-slate-50/80'
                          }
                        >
                          <td className="sticky left-0 border-r border-b border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-mono text-[11px] text-slate-400">
                            {rowIdx + 1}
                          </td>
                          {row.map((cell, colIdx) => (
                            <td
                              key={colIdx}
                              className="max-w-[260px] truncate border-r border-b border-slate-100 px-3 py-1.5 text-slate-700 last:border-r-0"
                              title={cell}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[42vh] items-center justify-center">
              <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
                <div className="mx-auto flex justify-center">
                  <FileTypeIcon fileType={file.file_type} size="lg" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {imageFailed
                    ? 'Gambar gagal ditampilkan'
                    : `Preview tidak tersedia untuk format ${file.file_type}`}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {imageFailed
                    ? 'Gambar mungkin memerlukan izin tambahan atau format berkas rusak. Silakan unduh file untuk membukanya secara lokal.'
                    : unsupportedReason ??
                      'Unduh file untuk membukanya dengan aplikasi terkait di perangkat Anda.'}
                </p>
                <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-left text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Bucket</dt>
                    <dd className="font-mono text-slate-800">{file.bucket_name}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Storage Path</dt>
                    <dd className="truncate font-mono text-slate-800">{file.storage_path}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Ukuran</dt>
                    <dd className="font-mono text-slate-800 tabular-nums">
                      {formatBytes(file.file_size)}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" />
                  Unduh {file.file_type}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
