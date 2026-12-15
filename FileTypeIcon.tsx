import { FileImage, FileSpreadsheet, FileText } from 'lucide-react';
import type { SupportedFileType } from '../types/storage';

interface FileTypeIconProps {
  fileType: SupportedFileType;
  size?: 'sm' | 'md' | 'lg';
}

const STYLE_MAP: Record<SupportedFileType, { bg: string; text: string }> = {
  PDF: { bg: 'bg-rose-50', text: 'text-rose-700' },
  DOCX: { bg: 'bg-sky-50', text: 'text-sky-700' },
  XLSX: { bg: 'bg-emerald-50', text: 'text-emerald-700' },
  JPG: { bg: 'bg-amber-50', text: 'text-amber-700' },
};

export function FileTypeIcon({ fileType, size = 'md' }: FileTypeIconProps) {
  const styles = STYLE_MAP[fileType] ?? STYLE_MAP.PDF;
  const dimension =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-xl' : 'h-9 w-9 rounded-lg';
  const iconClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-4.5 w-4.5';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center ${dimension} ${styles.bg} ${styles.text}`}
      aria-hidden="true"
    >
      {fileType === 'XLSX' ? (
        <FileSpreadsheet className={iconClass} strokeWidth={1.75} />
      ) : fileType === 'JPG' ? (
        <FileImage className={iconClass} strokeWidth={1.75} />
      ) : (
        <FileText className={iconClass} strokeWidth={1.75} />
      )}
    </div>
  );
}
