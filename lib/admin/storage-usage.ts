import type { AdminOverview } from '@/lib/types';

const MEGABYTE = 1024 * 1024;
const GIGABYTE = 1024 * MEGABYTE;

export function formatFileSize(sizeInBytes: number): string {
  const [amount, unit] =
    sizeInBytes >= GIGABYTE ? [sizeInBytes / GIGABYTE, 'GB'] : [sizeInBytes / MEGABYTE, 'MB'];
  return `${amount.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit}`;
}

export function describeFolder({
  fileCount,
  sizeInBytes,
}: {
  fileCount: number;
  sizeInBytes: number;
}) {
  return fileCount === 0
    ? 'nenhum arquivo'
    : `${fileCount} ${fileCount === 1 ? 'arquivo' : 'arquivos'}, ${formatFileSize(sizeInBytes)}`;
}

/** Aviso para o admin quando o disco passa do limite combinado; `null` enquanto está tudo bem. */
export function describeDiskAlert(storage: AdminOverview['storage']): string | null {
  if (!storage?.disk?.isAboveAlert) return null;
  const { usedPercent, freeInBytes } = storage.disk;
  return `O disco do servidor está com ${usedPercent}% em uso. Restam ${formatFileSize(freeInBytes)}.`;
}
