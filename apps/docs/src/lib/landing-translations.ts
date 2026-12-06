import { isLocale, type Locale } from '@/lib/i18n';
import type { JustUIPreset } from '@/lib/presets';

/**
 * Landing copy. `{name}` placeholders are filled with `formatMessage`;
 * counts always come from `src/lib/parts.ts`, never from the copy.
 */
export interface LandingDictionary {
  metaTitle: string;
  heroTitle: string;
  heroDescription: string;
  runners: string;
  presetNotes: Record<JustUIPreset, string>;
  partsCount: string;
  landsAs: string;
  cutTitle: string;
  cutLead: string;
  cutTail: string;
  cutEmpty: string;
  sharedMore: string;
  verify: string;
  before: string;
  after: string;
  runnersTitle: string;
  runnersLead: string;
  inHand: string;
  installTitle: string;
  installLead: string;
  stepInstall: string;
  stepInstallBody: string;
  stepInstallAdds: string;
  stepInstallPath: string;
  stepInit: string;
  stepInitBody: string;
  stepInitWrites: string;
  stepAdd: string;
  stepAddBody: string;
  stepAddLands: string;
  moreFiles: string;
  installBridge: string;
  featuresTitle: string;
  featuresLead: string;
  checksumVerified: string;
  sourceTitle: string;
  sourceBody: string;
  dryRunNote: string;
  diffNote: string;
  textTitle: string;
  textBody: string;
  surfaceColumn: string;
  textColumn: string;
  onPaper: string;
  onInk: string;
  landingPartsLead: string;
}

export const landingTranslations = {
  en: {
    metaTitle: 'One command. One file. Yours.',
    heroTitle: 'One command. One file. Yours.',
    heroDescription:
      'Not a dependency. JustUI copies Flutter components into your project as plain source, so there is no package to upgrade, no Material, and nothing beyond the SDK.',
    runners: 'Runners in this box',
    presetNotes: {
      default: 'Hairlines, soft ink shadow, 8px corners.',
      neobrutalism: '2.5px ink border, flat 4px offset shadow, square corners.',
    },
    partsCount: '{count} parts',
    landsAs: 'lands as',
    cutTitle: 'Cut one part. One file lands.',
    cutLead: 'Scroll to run',
    cutTail:
      '. The part leaves the runner and arrives in {dir} as plain Dart you own.',
    cutEmpty: 'cut',
    sharedMore: '+{count} files',
    verify:
      '{total} files written: {own} for {name}, {shared} shared dependencies. Each checked against the registry checksum',
    before: 'Before',
    after: 'After',
    runnersTitle: 'Same parts, two runners.',
    runnersLead:
      'One settings screen assembled from the same component files. Only the preset tokens differ.',
    inHand: 'In your hand',
    installTitle: 'From an empty project to your first part.',
    installLead:
      'Three commands, in this order. Each one leaves something behind in your project.',
    stepInstall: 'Install the CLI',
    stepInstallBody: 'One binary for every Flutter project on this machine.',
    stepInstallAdds: 'Adds',
    stepInstallPath: 'justui on your PATH',
    stepInit: 'Set up your project',
    stepInitBody:
      'Run it once at the root of your app. It writes a config and your theme.',
    stepInitWrites: 'Writes',
    stepAdd: 'Cut a part',
    stepAddBody: 'Name a part. Its files land in lib/widgets, ready to import.',
    stepAddLands: 'Lands in',
    moreFiles: '{count} more files',
    installBridge:
      'is now plain Dart in your repo. Here is what that gets you.',
    featuresTitle: 'After the cut, the file is yours.',
    featuresLead:
      'Follow one file through the two things that stay true for as long as it lives in your repo.',
    checksumVerified: 'Checksum verified',
    sourceTitle: 'Source in your repo, checked first.',
    sourceBody:
      "Every file is verified against the registry's SHA-256 checksum before it is written. After that it is ordinary Dart in your tree: edit it, rename it, delete it.",
    dryRunNote: 'Preview without writing to disk',
    diffNote: 'Compare your files against the registry',
    textTitle: 'Text follows the background.',
    textBody:
      'Text color is resolved from the surface it sits on, so the same component stays legible on paper and on ink.',
    surfaceColumn: 'Surface',
    textColumn: 'Text',
    onPaper: 'On paper',
    onInk: 'On ink',
    landingPartsLead:
      '{count} parts on six runners, drawn in the preset you picked above. Each one works: click, drag or type. Select a label to copy its justui add command.',
  },
  id: {
    metaTitle: 'Satu perintah. Satu file. Milikmu.',
    heroTitle: 'Satu perintah. Satu file. Milikmu.',
    heroDescription:
      'Bukan dependency. JustUI menyalin komponen Flutter ke project kamu sebagai source biasa, jadi tidak ada package yang perlu di-upgrade, tanpa Material, dan tidak butuh apa pun selain SDK.',
    runners: 'Runner di dalam kotak ini',
    presetNotes: {
      default: 'Garis tipis, shadow tinta lembut, sudut 8px.',
      neobrutalism: 'Border tinta 2.5px, shadow offset datar 4px, sudut siku.',
    },
    partsCount: '{count} part',
    landsAs: 'mendarat sebagai',
    cutTitle: 'Potong satu part. Satu file mendarat.',
    cutLead: 'Gulir untuk menjalankan',
    cutTail:
      '. Part lepas dari runner dan tiba di {dir} sebagai Dart biasa milikmu.',
    cutEmpty: 'terpotong',
    sharedMore: '+{count} file',
    verify:
      '{total} file ditulis: {own} untuk {name}, {shared} dependency shared. Masing-masing dicek dengan checksum registry',
    before: 'Sebelum',
    after: 'Sesudah',
    runnersTitle: 'Part yang sama, dua runner.',
    runnersLead:
      'Satu layar pengaturan dirakit dari file komponen yang sama. Hanya token preset-nya yang berbeda.',
    inHand: 'Di tanganmu',
    installTitle: 'Dari project kosong sampai part pertamamu.',
    installLead:
      'Tiga perintah, berurutan. Tiap perintah meninggalkan sesuatu di project kamu.',
    stepInstall: 'Pasang CLI',
    stepInstallBody: 'Satu binary untuk semua project Flutter di mesin ini.',
    stepInstallAdds: 'Menambah',
    stepInstallPath: 'justui di PATH kamu',
    stepInit: 'Siapkan project',
    stepInitBody:
      'Jalankan sekali di root aplikasi kamu. Ia menulis config dan tema kamu.',
    stepInitWrites: 'Menulis',
    stepAdd: 'Potong satu part',
    stepAddBody:
      'Sebut nama part-nya. File-nya mendarat di lib/widgets, siap di-import.',
    stepAddLands: 'Mendarat di',
    moreFiles: '{count} file lainnya',
    installBridge:
      'sekarang Dart biasa di repo kamu. Ini yang kamu dapat dari situ.',
    featuresTitle: 'Setelah dipotong, file itu milikmu.',
    featuresLead:
      'Ikuti satu file lewat dua hal yang tetap berlaku selama ia ada di repo kamu.',
    checksumVerified: 'Checksum cocok',
    sourceTitle: 'Source di repo kamu, dicek dulu.',
    sourceBody:
      'Setiap file diverifikasi dengan checksum SHA-256 dari registry sebelum ditulis. Setelah itu ia hanyalah Dart biasa di project kamu: edit, ganti nama, atau hapus.',
    dryRunNote: 'Pratinjau tanpa menulis ke disk',
    diffNote: 'Bandingkan file kamu dengan registry',
    textTitle: 'Warna teks mengikuti background.',
    textBody:
      'Warna teks ditentukan dari permukaan tempatnya berada, jadi komponen yang sama tetap terbaca di kertas maupun tinta.',
    surfaceColumn: 'Permukaan',
    textColumn: 'Teks',
    onPaper: 'Di kertas',
    onInk: 'Di tinta',
    landingPartsLead:
      '{count} part di enam runner, digambar dengan preset yang kamu pilih di atas. Semuanya berfungsi: klik, geser, atau ketik. Pilih label untuk menyalin perintah justui add-nya.',
  },
} satisfies Record<Locale, LandingDictionary>;

/** Landing dictionary for a locale; unknown values fall back to English. */
export function getLandingDictionary(lang: string): LandingDictionary {
  return isLocale(lang) ? landingTranslations[lang] : landingTranslations.en;
}
