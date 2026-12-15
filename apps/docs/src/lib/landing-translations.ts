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
  cutPart: string;
  cutInspect: string;
  cutViewA: string;
  cutDeal: string;
  cutCodeEmpty: string;
  runnersTitle: string;
  runnersLead: string;
  runnersTraceHint: string;
  runnersTail: string;
  partsUsed: string;
  removeDevice: string;
  deviceRemoved: string;
  digestOffTitle: string;
  digestOffBody: string;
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
    cutLead:
      'Every visit deals a fresh runner and cuts a different part from it. Refresh and a new part lands.',
    cutPart: 'Cut part {name}',
    cutInspect: 'Inspect cut part {name}',
    cutViewA: 'Show usage of {file}',
    cutDeal: 'Cut another part',
    cutCodeEmpty: '// cut a part to see how you use it',
    runnersTitle: 'Same parts, two runners.',
    runnersLead:
      'One settings screen, assembled twice from the same numbered parts.',
    runnersTraceHint: 'Point at a part to find it in both builds.',
    runnersTail: 'Only the preset tokens differ.',
    partsUsed: 'Parts used',
    removeDevice: 'Remove device',
    deviceRemoved: 'This demo no longer remembers the device.',
    digestOffTitle: 'Weekly digest is off',
    digestOffBody: 'Turn it on to get one summary every Monday.',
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
    cutLead:
      'Setiap kunjungan membagikan runner baru dan memotong part yang berbeda. Refresh, part baru yang mendarat.',
    cutPart: 'Potong part {name}',
    cutInspect: 'Lihat part terpotong {name}',
    cutViewA: 'Lihat cara pakai {file}',
    cutDeal: 'Potong part lain',
    cutCodeEmpty: '// potong satu part untuk melihat cara pakainya',
    runnersTitle: 'Part yang sama, dua runner.',
    runnersLead:
      'Satu layar pengaturan, dirakit dua kali dari part bernomor yang sama.',
    runnersTraceHint:
      'Arahkan ke satu part untuk menemukannya di kedua rakitan.',
    runnersTail: 'Yang beda hanya token preset.',
    partsUsed: 'Part yang dipakai',
    removeDevice: 'Hapus perangkat',
    deviceRemoved: 'Demo ini sudah tidak mengingat perangkat ini.',
    digestOffTitle: 'Ringkasan mingguan nonaktif',
    digestOffBody: 'Aktifkan untuk mendapat satu ringkasan tiap Senin.',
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
  cn: {
    metaTitle: '一条命令。一个文件。归你所有。',
    heroTitle: '一条命令。一个文件。归你所有。',
    heroDescription:
      '不是第三方依赖。JustUI 将 Flutter 组件以纯源码形式复制到你的项目中，无需升级包版本、不依赖 Material，也不需要除 SDK 之外的任何东西。',
    runners: '此套件中的运行器',
    presetNotes: {
      default: '细线边框，柔和墨影，8px 圆角。',
      neobrutalism: '2.5px 墨色边框，4px 平直偏移阴影，直角边框。',
    },
    partsCount: '{count} 个组件',
    landsAs: '生成为',
    cutTitle: '切下一个组件，落为一个文件。',
    cutLead:
      '每次访问都会随机分发一组运行器并切出不同组件。刷新即可查看新组件。',
    cutPart: '切出组件 {name}',
    cutInspect: '查看已切出的组件 {name}',
    cutViewA: '查看 {file} 用法',
    cutDeal: '换一个组件',
    cutCodeEmpty: '// 切出一个组件以查看用法',
    runnersTitle: '同一批组件，两种运行器。',
    runnersLead:
      '\u540c\u4e00\u4e2a\u8bbe\u7f6e\u754c\u9762\u7531\u76f8\u540c\u7f16\u53f7\u7684\u7ec4\u4ef6\u7ec4\u88c5\u4e86\u4e24\u6b21\u3002',
    runnersTraceHint:
      '\u5c06\u6307\u9488\u60ac\u505c\u5728\u7ec4\u4ef6\u4e0a\uff0c\u5373\u53ef\u5728\u4e24\u4fa7\u627e\u5230\u5b83\u3002',
    runnersTail:
      '\u552f\u4e00\u7684\u533a\u522b\u662f\u9884\u8bbe\u7684\u8bbe\u8ba1\u4ee4\u724c\u3002',
    partsUsed: '使用的组件',
    removeDevice: '移除设备',
    deviceRemoved: '此演示不再记住该设备。',
    digestOffTitle: '每周摘要已关闭',
    digestOffBody: '开启后每周一收到一次摘要。',
    installTitle: '从空白项目到你的第一个组件。',
    installLead: '按顺序执行三条命令，每一步都会在你的项目中留下清晰的结果。',
    stepInstall: '安装 CLI',
    stepInstallBody: '一个二进制文件即可服务本机所有 Flutter 项目。',
    stepInstallAdds: '添加到',
    stepInstallPath: 'PATH 中的 justui',
    stepInit: '初始化项目',
    stepInitBody: '在应用根目录运行一次，生成配置文件和主题文件。',
    stepInitWrites: '写入',
    stepAdd: '切出组件',
    stepAddBody: '指定组件名称，源码直接落入 lib/widgets，随时导入使用。',
    stepAddLands: '落入',
    moreFiles: '另有 {count} 个文件',
    installBridge: '现在已经是仓库中的普通 Dart 文件。这为你带来以下优势。',
    featuresTitle: '切下之后，文件完全归你。',
    featuresLead: '跟踪一个文件，了解它在你仓库中始终成立的两项保障。',
    checksumVerified: '校验和已验证',
    sourceTitle: '源码进入仓库前先做校验。',
    sourceBody:
      '每个文件在写入前都会对照注册表的 SHA-256 校验和进行验证。写入后它就是你项目里的普通 Dart 代码：自由修改、重命名或删除。',
    dryRunNote: '预览变更而不写入磁盘',
    diffNote: '将本地文件与注册表对比',
    textTitle: '文字颜色随背景自动适配。',
    textBody:
      '文字颜色根据所在表面动态解析，同一组件在浅色纸面和深色墨面上都保持清晰可读。',
    surfaceColumn: '表面',
    textColumn: '文字',
    onPaper: '纸面',
    onInk: '墨面',
    landingPartsLead:
      '六组运行器共 {count} 个组件，按上方所选预设绘制。每个都可直接点击、拖动或输入，点击标签即可复制 justui add 命令。',
  },
} satisfies Record<Locale, LandingDictionary>;

/** Landing dictionary for a locale; unknown values fall back to English. */
export function getLandingDictionary(lang: string): LandingDictionary {
  return isLocale(lang) ? landingTranslations[lang] : landingTranslations.en;
}
