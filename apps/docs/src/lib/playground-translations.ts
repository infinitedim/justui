import type { Locale } from '@/lib/i18n';

export interface PlaygroundDictionary {
  preview: string;
  preset: string;
  reset: string;
  backToPreview: string;
  viewCode: string;
  hideCode: string;
  copy: string;
  copied: string;
  copyFailed: string;
  appearance: string;
  content: string;
  behavior: string;
  advanced: string;
  variant: string;
  size: string;
  label: string;
  loading: string;
  disabled: string;
  fullWidth: string;
  leading: string;
  trailing: string;
  textHint: string;
  placeholder: string;
  initialValue: string;
  validation: string;
  clear: string;
  readOnly: string;
  title: string;
  position: string;
  barrierDismiss: string;
}

/** Labels for the shared playground and its component-specific controls. */
export const playgroundTranslations = {
  en: {
    preview: 'Preview',
    preset: 'Preview preset',
    reset: 'Reset props',
    backToPreview: 'Back to preview',
    viewCode: 'View code',
    hideCode: 'Hide code',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Could not copy. Select the code to copy manually.',
    appearance: 'Appearance',
    content: 'Content',
    behavior: 'Behavior',
    advanced: 'Advanced options',
    variant: 'Variant',
    size: 'Size',
    label: 'Label',
    loading: 'Loading',
    disabled: 'Disabled',
    fullWidth: 'Full width',
    leading: 'Leading icon',
    trailing: 'Trailing icon',
    textHint:
      'Enter 1-40 printable ASCII characters, including a non-space character.',
    placeholder: 'Placeholder',
    initialValue: 'Initial value',
    validation: 'Validation',
    clear: 'Clear button',
    readOnly: 'Read only',
    title: 'Title',
    position: 'Position',
    barrierDismiss: 'Dismiss on outside click',
  },
  id: {
    preview: 'Pratinjau',
    preset: 'Preset pratinjau',
    reset: 'Reset properti',
    backToPreview: 'Kembali ke pratinjau',
    viewCode: 'Lihat kode',
    hideCode: 'Sembunyikan kode',
    copy: 'Salin',
    copied: 'Tersalin',
    copyFailed: 'Gagal menyalin. Pilih kode untuk menyalin secara manual.',
    appearance: 'Tampilan',
    content: 'Konten',
    behavior: 'Perilaku',
    advanced: 'Opsi lanjutan',
    variant: 'Varian',
    size: 'Ukuran',
    label: 'Label',
    loading: 'Memuat',
    disabled: 'Nonaktif',
    fullWidth: 'Lebar penuh',
    leading: 'Ikon awal',
    trailing: 'Ikon akhir',
    textHint:
      'Masukkan 1-40 karakter ASCII yang dapat ditampilkan, minimal satu karakter selain spasi.',
    placeholder: 'Placeholder',
    initialValue: 'Nilai awal',
    validation: 'Validasi',
    clear: 'Tombol hapus',
    readOnly: 'Hanya baca',
    title: 'Judul',
    position: 'Posisi',
    barrierDismiss: 'Tutup saat klik di luar',
  },
  cn: {
    preview: '\u9884\u89c8',
    preset: '\u9884\u89c8\u9884\u8bbe',
    reset: '\u91cd\u7f6e\u5c5e\u6027',
    backToPreview: '\u8fd4\u56de\u9884\u89c8',
    viewCode: '\u67e5\u770b\u4ee3\u7801',
    hideCode: '\u9690\u85cf\u4ee3\u7801',
    copy: '\u590d\u5236',
    copied: '\u5df2\u590d\u5236',
    copyFailed:
      '\u590d\u5236\u5931\u8d25\u3002\u8bf7\u9009\u62e9\u4ee3\u7801\u624b\u52a8\u590d\u5236\u3002',
    appearance: '\u5916\u89c2',
    content: '\u5185\u5bb9',
    behavior: '\u884c\u4e3a',
    advanced: '\u9ad8\u7ea7\u9009\u9879',
    variant: '\u6837\u5f0f',
    size: '\u5c3a\u5bf8',
    label: '\u6807\u7b7e',
    loading: '\u52a0\u8f7d\u4e2d',
    disabled: '\u7981\u7528',
    fullWidth: '\u5168\u5bbd',
    leading: '\u524d\u7f6e\u56fe\u6807',
    trailing: '\u540e\u7f6e\u56fe\u6807',
    textHint:
      '\u8bf7\u8f93\u5165 1-40 \u4e2a\u53ef\u6253\u5370 ASCII \u5b57\u7b26\uff0c\u81f3\u5c11\u5305\u542b\u4e00\u4e2a\u975e\u7a7a\u683c\u5b57\u7b26\u3002',
    placeholder: '\u5360\u4f4d\u7b26',
    initialValue: '\u521d\u59cb\u503c',
    validation: '\u9a8c\u8bc1',
    clear: '\u6e05\u9664\u6309\u94ae',
    readOnly: '\u53ea\u8bfb',
    title: '\u6807\u9898',
    position: '\u4f4d\u7f6e',
    barrierDismiss: '\u70b9\u51fb\u5916\u90e8\u5173\u95ed',
  },
} satisfies Record<Locale, PlaygroundDictionary>;
