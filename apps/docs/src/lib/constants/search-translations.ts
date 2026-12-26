import type { Locale } from '@/lib/types';

export interface SearchQuickLink {
  readonly id: string;
  readonly label: string;
  readonly path: '' | `/${string}`;
}

export interface SearchDictionary {
  readonly quickLinks: readonly SearchQuickLink[];
  readonly hints: {
    readonly navigate: string;
    readonly open: string;
    readonly close: string;
  };
}

export const searchTranslations = {
  en: {
    quickLinks: [
      { id: 'quick-installation', label: 'Installation', path: '/docs/installation' },
      { id: 'quick-start', label: 'Quick Start', path: '/docs/quick-start' },
      { id: 'quick-button', label: 'Button', path: '/docs/components/button' },
      { id: 'quick-presets', label: 'Presets', path: '/docs/guides/presets' },
      {
        id: 'quick-troubleshooting',
        label: 'Troubleshooting',
        path: '/docs/guides/troubleshooting',
      },
    ],
    hints: {
      navigate: 'Navigate',
      open: 'Open',
      close: 'Close',
    },
  },
  id: {
    quickLinks: [
      { id: 'quick-installation', label: 'Instalasi', path: '/docs/installation' },
      { id: 'quick-start', label: 'Mulai Cepat', path: '/docs/quick-start' },
      { id: 'quick-button', label: 'Button', path: '/docs/components/button' },
      { id: 'quick-presets', label: 'Preset', path: '/docs/guides/presets' },
      {
        id: 'quick-troubleshooting',
        label: 'Troubleshooting',
        path: '/docs/guides/troubleshooting',
      },
    ],
    hints: {
      navigate: 'Navigasi',
      open: 'Buka',
      close: 'Tutup',
    },
  },
  cn: {
    quickLinks: [
      { id: 'quick-installation', label: '安装指南', path: '/docs/installation' },
      { id: 'quick-start', label: '快速开始', path: '/docs/quick-start' },
      { id: 'quick-button', label: 'Button', path: '/docs/components/button' },
      { id: 'quick-presets', label: '预设', path: '/docs/guides/presets' },
      {
        id: 'quick-troubleshooting',
        label: '故障排查',
        path: '/docs/guides/troubleshooting',
      },
    ],
    hints: {
      navigate: '移动',
      open: '打开',
      close: '关闭',
    },
  },
} as const satisfies Record<Locale, SearchDictionary>;
