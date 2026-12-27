import { describe, expect, it } from 'vitest';
import { describeDiskAlert, describeFolder, formatFileSize } from './storage-usage';

const GIGABYTE = 1024 ** 3;
const storageWith = (usedPercent: number, isAboveAlert: boolean) => ({
  exerciseMedia: { fileCount: 0, sizeInBytes: 0 },
  progressPhotos: { fileCount: 0, sizeInBytes: 0 },
  disk: {
    totalInBytes: 19 * GIGABYTE,
    freeInBytes: 1.5 * GIGABYTE,
    usedPercent,
    alertPercent: 90,
    isAboveAlert,
  },
});

describe('uso do disco no painel', () => {
  it('escolhe a unidade que dá para ler', () => {
    expect(formatFileSize(0)).toBe('0 MB');
    expect(formatFileSize(350 * 1024)).toBe('0,3 MB');
    expect(formatFileSize(2.5 * GIGABYTE)).toBe('2,5 GB');
  });

  it('conta os arquivos', () => {
    expect(describeFolder({ fileCount: 0, sizeInBytes: 0 })).toBe('nenhum arquivo');
    expect(describeFolder({ fileCount: 1, sizeInBytes: 1024 * 1024 })).toBe('1 arquivo, 1 MB');
  });

  it('só avisa acima do limite, e diz quanto resta', () => {
    expect(describeDiskAlert(storageWith(84, false))).toBeNull();
    expect(describeDiskAlert(storageWith(92, true))).toContain('92% em uso. Restam 1,5 GB');
    expect(describeDiskAlert(null)).toBeNull();
    expect(describeDiskAlert(undefined)).toBeNull();
  });
});
