import { isLocale, type Locale } from '@/lib/i18n';

/** Chrome strings shared by the landing and the 404. */
export interface SiteDictionary {
  homeLabel: string;
  mainNavigation: string;
  docs: string;
  components: string;
  allComponents: string;
  search: string;
  menu: string;
  closeMenu: string;
  toDark: string;
  toLight: string;
  language: string;
  github: string;
  os: string;
  copy: string;
  copied: string;
  copyInstall: string;
  copyCommand: string;
  presetLabel: string;
  footerLabel: string;
  localeNames: Record<Locale, string>;
  languageAria: string;
  footerPitch: string;
  footerDocs: Record<
    'gettingStarted' | 'cliReference' | 'presets' | 'theming',
    string
  >;
  footerProjectHeading: string;
  footerProject: Record<'github' | 'changelog' | 'issues' | 'license', string>;
}

export const siteTranslations = {
  en: {
    homeLabel: 'justui home',
    mainNavigation: 'Main navigation',
    docs: 'Docs',
    components: 'Components',
    allComponents: 'All Components',
    search: 'Search docs',
    menu: 'Menu',
    closeMenu: 'Close menu',
    toDark: 'Switch to dark mode',
    toLight: 'Switch to light mode',
    language: 'Language',
    github: 'GitHub',
    os: 'Operating system',
    copy: 'Copy',
    copied: 'Copied',
    copyInstall: 'Copy install command',
    copyCommand: 'Copy command',
    presetLabel: 'Preset',
    footerLabel: 'Site footer',
    localeNames: {
      en: 'English',
      id: 'Bahasa Indonesia',
      cn: '简体中文',
    },
    languageAria: 'Language: {name}',
    footerPitch:
      'Flutter components you copy, not install. No Material, nothing beyond the SDK.',
    footerDocs: {
      gettingStarted: 'Getting started',
      cliReference: 'CLI reference',
      presets: 'Presets',
      theming: 'Theming',
    },
    footerProjectHeading: 'Project',
    footerProject: {
      github: 'GitHub',
      changelog: 'Changelog',
      issues: 'Issues',
      license: 'License',
    },
  },
  id: {
    homeLabel: 'Beranda justui',
    mainNavigation: 'Navigasi utama',
    docs: 'Dokumentasi',
    components: 'Komponen',
    allComponents: 'Semua Komponen',
    search: 'Cari dokumentasi',
    menu: 'Menu',
    closeMenu: 'Tutup menu',
    toDark: 'Ganti ke mode gelap',
    toLight: 'Ganti ke mode terang',
    language: 'Bahasa',
    github: 'GitHub',
    os: 'Sistem operasi',
    copy: 'Salin',
    copied: 'Tersalin',
    copyInstall: 'Salin perintah instalasi',
    copyCommand: 'Salin perintah',
    presetLabel: 'Preset',
    footerLabel: 'Footer situs',
    localeNames: {
      en: 'English',
      id: 'Bahasa Indonesia',
      cn: '简体中文',
    },
    languageAria: 'Bahasa: {name}',
    footerPitch:
      'Komponen Flutter yang kamu salin, bukan kamu install. Tanpa Material, cukup SDK.',
    footerDocs: {
      gettingStarted: 'Mulai',
      cliReference: 'Referensi CLI',
      presets: 'Preset',
      theming: 'Theming',
    },
    footerProjectHeading: 'Project',
    footerProject: {
      github: 'GitHub',
      changelog: 'Changelog',
      issues: 'Issues',
      license: 'Lisensi',
    },
  },
  cn: {
    homeLabel: 'justui 首页',
    mainNavigation: '主导航',
    docs: '文档',
    components: '组件',
    allComponents: '全部组件',
    search: '搜索文档',
    menu: '菜单',
    closeMenu: '关闭菜单',
    toDark: '切换到深色模式',
    toLight: '切换到浅色模式',
    language: '语言',
    github: 'GitHub',
    os: '操作系统',
    copy: '复制',
    copied: '已复制',
    copyInstall: '复制安装命令',
    copyCommand: '复制命令',
    presetLabel: '预设',
    footerLabel: '网站页脚',
    localeNames: {
      en: 'English',
      id: 'Bahasa Indonesia',
      cn: '简体中文',
    },
    languageAria: '语言：{name}',
    footerPitch: '直接复制到项目里的 Flutter 组件。不依赖 Material，只用 SDK。',
    footerDocs: {
      gettingStarted: '快速开始',
      cliReference: 'CLI 参考',
      presets: '预设',
      theming: '主题',
    },
    footerProjectHeading: '项目',
    footerProject: {
      github: 'GitHub',
      changelog: '更新日志',
      issues: '问题反馈',
      license: '许可证',
    },
  },
} satisfies Record<Locale, SiteDictionary>;

/** Chrome dictionary for a locale; unknown values fall back to English. */
export function getSiteDictionary(lang: string): SiteDictionary {
  return isLocale(lang) ? siteTranslations[lang] : siteTranslations.en;
}
