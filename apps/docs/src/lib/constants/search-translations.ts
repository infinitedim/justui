import type { Locale } from '@/lib/types';

export type SearchLinkGroupKey = 'start' | 'components' | 'guides';

export interface SearchQuickLink {
  readonly id: string;
  readonly label: string;
  readonly path: '' | `/${string}`;
  readonly group: SearchLinkGroupKey;
}

export interface SearchDictionary {
  readonly quickLinks: readonly SearchQuickLink[];
  readonly tokenLinks: readonly {
    readonly id: string;
    readonly label: string;
    readonly path: `/${string}`;
  }[];
  readonly scopes: {
    readonly label: string;
    readonly all: string;
    readonly components: string;
    readonly guides: string;
    readonly tokens: string;
  };
  readonly groups: {
    readonly recent: string;
    readonly start: string;
    readonly components: string;
    readonly guides: string;
  };
  readonly actions: {
    readonly clear: string;
    readonly removeRecent: string;
    readonly close: string;
    readonly copyCli: string;
    readonly copied: string;
    readonly copyFailed: string;
    readonly browseComponents: string;
    readonly clearFilter: string;
    readonly trySearching: string;
    readonly noResultsFor: string;
    readonly showingResultsFor: string;
    readonly searchInsteadFor: string;
    readonly didYouMean: string;
    readonly matchedLabel: string;
    readonly strictActive: string;
    readonly resultUpdatedStatusSingular: string;
    readonly resultsUpdatedStatus: string;
    readonly noResultsStatus: string;
  };
  readonly hints: {
    readonly navigate: string;
    readonly open: string;
    readonly close: string;
    readonly copy: string;
  };
}

export const searchTranslations = {
  en: {
    quickLinks: [
      {
        id: 'quick-installation',
        label: 'Installation',
        path: '/docs/installation',
        group: 'start',
      },
      {
        id: 'quick-start',
        label: 'Quick Start',
        path: '/docs/quick-start',
        group: 'start',
      },
      {
        id: 'quick-theming',
        label: 'Theming',
        path: '/docs/theming',
        group: 'start',
      },
      {
        id: 'quick-button',
        label: 'Button',
        path: '/docs/components/button',
        group: 'components',
      },
      {
        id: 'quick-dialog',
        label: 'Dialog',
        path: '/docs/components/dialog',
        group: 'components',
      },
      {
        id: 'quick-table',
        label: 'Table',
        path: '/docs/components/table',
        group: 'components',
      },
      {
        id: 'quick-presets',
        label: 'Presets',
        path: '/docs/guides/presets',
        group: 'guides',
      },
      {
        id: 'quick-forms',
        label: 'Forms',
        path: '/docs/guides/forms-and-validation',
        group: 'guides',
      },
      {
        id: 'quick-troubleshooting',
        label: 'Troubleshooting',
        path: '/docs/guides/troubleshooting',
        group: 'guides',
      },
    ],
    tokenLinks: [
      {
        id: 'quick-tokens-colors',
        label: 'Colors',
        path: '/docs/tokens/colors',
      },
      {
        id: 'quick-tokens-breakpoints',
        label: 'Breakpoints',
        path: '/docs/tokens/breakpoints',
      },
      {
        id: 'quick-tokens-motion',
        label: 'Motion',
        path: '/docs/tokens/motion',
      },
    ],
    scopes: {
      label: 'Filter results',
      all: 'All',
      components: 'Components',
      guides: 'Guides',
      tokens: 'Tokens',
    },
    groups: {
      recent: 'Recent',
      start: 'Get started',
      components: 'Components',
      guides: 'Guides',
    },
    actions: {
      clear: 'Clear search',
      removeRecent: 'Remove {title} from recent searches',
      close: 'Close search',
      copyCli: 'Copy CLI command',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      browseComponents: 'Browse components',
      clearFilter: 'Clear filter',
      trySearching: 'Try searching for button, dialog, presets, or theming.',
      noResultsFor: 'No results for "{query}"',
      showingResultsFor: 'Showing results for "{query}"',
      searchInsteadFor: 'Search instead for "{query}"',
      didYouMean: 'Did you mean "{query}"?',
      matchedLabel: 'Matched: {term}',
      strictActive: 'Exact search for "{query}"',
      resultUpdatedStatusSingular: '1 result for "{query}"',
      resultsUpdatedStatus: '{count} results for "{query}"',
      noResultsStatus: 'No results for "{query}"',
    },
    hints: {
      navigate: 'Navigate',
      open: 'Open',
      close: 'Close',
      copy: 'Copy CLI',
    },
  },
  id: {
    quickLinks: [
      {
        id: 'quick-installation',
        label: 'Instalasi',
        path: '/docs/installation',
        group: 'start',
      },
      {
        id: 'quick-start',
        label: 'Mulai Cepat',
        path: '/docs/quick-start',
        group: 'start',
      },
      {
        id: 'quick-theming',
        label: 'Theming',
        path: '/docs/theming',
        group: 'start',
      },
      {
        id: 'quick-button',
        label: 'Button',
        path: '/docs/components/button',
        group: 'components',
      },
      {
        id: 'quick-dialog',
        label: 'Dialog',
        path: '/docs/components/dialog',
        group: 'components',
      },
      {
        id: 'quick-table',
        label: 'Table',
        path: '/docs/components/table',
        group: 'components',
      },
      {
        id: 'quick-presets',
        label: 'Preset',
        path: '/docs/guides/presets',
        group: 'guides',
      },
      {
        id: 'quick-forms',
        label: 'Form',
        path: '/docs/guides/forms-and-validation',
        group: 'guides',
      },
      {
        id: 'quick-troubleshooting',
        label: 'Troubleshooting',
        path: '/docs/guides/troubleshooting',
        group: 'guides',
      },
    ],
    tokenLinks: [
      {
        id: 'quick-tokens-colors',
        label: 'Warna',
        path: '/docs/tokens/colors',
      },
      {
        id: 'quick-tokens-breakpoints',
        label: 'Breakpoint',
        path: '/docs/tokens/breakpoints',
      },
      {
        id: 'quick-tokens-motion',
        label: 'Motion',
        path: '/docs/tokens/motion',
      },
    ],
    scopes: {
      label: 'Filter hasil',
      all: 'Semua',
      components: 'Komponen',
      guides: 'Panduan',
      tokens: 'Token',
    },
    groups: {
      recent: 'Terakhir',
      start: 'Mulai',
      components: 'Komponen',
      guides: 'Panduan',
    },
    actions: {
      clear: 'Hapus pencarian',
      removeRecent: 'Hapus {title} dari pencarian terakhir',
      close: 'Tutup pencarian',
      copyCli: 'Salin perintah CLI',
      copied: 'Disalin',
      copyFailed: 'Gagal menyalin',
      browseComponents: 'Lihat komponen',
      clearFilter: 'Hapus filter',
      trySearching: 'Coba cari button, dialog, presets, atau theming.',
      noResultsFor: 'Tidak ada hasil untuk "{query}"',
      showingResultsFor: 'Menampilkan hasil untuk "{query}"',
      searchInsteadFor: 'Cari "{query}" saja',
      didYouMean: 'Mungkin maksud kamu "{query}"?',
      matchedLabel: 'Cocok: {term}',
      strictActive: 'Pencarian persis untuk "{query}"',
      resultUpdatedStatusSingular: '1 hasil untuk "{query}"',
      resultsUpdatedStatus: '{count} hasil untuk "{query}"',
      noResultsStatus: 'Tidak ada hasil untuk "{query}"',
    },
    hints: {
      navigate: 'Navigasi',
      open: 'Buka',
      close: 'Tutup',
      copy: 'Salin CLI',
    },
  },
  cn: {
    quickLinks: [
      {
        id: 'quick-installation',
        label: '安装指南',
        path: '/docs/installation',
        group: 'start',
      },
      {
        id: 'quick-start',
        label: '快速开始',
        path: '/docs/quick-start',
        group: 'start',
      },
      {
        id: 'quick-theming',
        label: '主题',
        path: '/docs/theming',
        group: 'start',
      },
      {
        id: 'quick-button',
        label: 'Button',
        path: '/docs/components/button',
        group: 'components',
      },
      {
        id: 'quick-dialog',
        label: 'Dialog',
        path: '/docs/components/dialog',
        group: 'components',
      },
      {
        id: 'quick-table',
        label: 'Table',
        path: '/docs/components/table',
        group: 'components',
      },
      {
        id: 'quick-presets',
        label: '预设',
        path: '/docs/guides/presets',
        group: 'guides',
      },
      {
        id: 'quick-forms',
        label: '表单',
        path: '/docs/guides/forms-and-validation',
        group: 'guides',
      },
      {
        id: 'quick-troubleshooting',
        label: '故障排查',
        path: '/docs/guides/troubleshooting',
        group: 'guides',
      },
    ],
    tokenLinks: [
      { id: 'quick-tokens-colors', label: '颜色', path: '/docs/tokens/colors' },
      {
        id: 'quick-tokens-breakpoints',
        label: '断点',
        path: '/docs/tokens/breakpoints',
      },
      { id: 'quick-tokens-motion', label: '动效', path: '/docs/tokens/motion' },
    ],
    scopes: {
      label: '筛选结果',
      all: '全部',
      components: '组件',
      guides: '指南',
      tokens: 'Token',
    },
    groups: {
      recent: '最近搜索',
      start: '开始使用',
      components: '组件',
      guides: '指南',
    },
    actions: {
      clear: '清空搜索',
      removeRecent: '从最近搜索中移除 {title}',
      close: '关闭搜索',
      copyCli: '复制 CLI 命令',
      copied: '已复制',
      copyFailed: '复制失败',
      browseComponents: '浏览组件',
      clearFilter: '清除筛选',
      trySearching: '尝试搜索 button、dialog、presets 或 theming。',
      noResultsFor: '未找到与 "{query}" 相关的结果',
      showingResultsFor: '正在显示 "{query}" 的结果',
      searchInsteadFor: '改为搜索 "{query}"',
      didYouMean: '你是不是想找 "{query}"？',
      matchedLabel: '匹配：{term}',
      strictActive: '精确搜索 "{query}"',
      resultUpdatedStatusSingular: '找到 1 条 "{query}" 的结果',
      resultsUpdatedStatus: '找到 {count} 条 "{query}" 的结果',
      noResultsStatus: '未找到 "{query}" 的结果',
    },
    hints: {
      navigate: '移动',
      open: '打开',
      close: '关闭',
      copy: '复制 CLI',
    },
  },
} as const satisfies Record<Locale, SearchDictionary>;
