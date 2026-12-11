import { isLocale, type Locale } from '@/lib/i18n';
import type { PartGroupId } from '@/lib/part-groups';

/**
 * Copy of the components page (`/[lang]/docs/components`). `{count}` and
 * `{name}` are filled with `formatMessage`; counts come from
 * `src/lib/parts.ts`, never from the copy.
 */
export interface ComponentsPageDictionary {
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  copyPart: string;
  openDocs: string;
  /** Runner names (landing v3 `ixA`-`ixF`). */
  groups: Record<PartGroupId, string>;
}

export const componentsPageTranslations = {
  en: {
    metaTitle: 'Components',
    metaDescription:
      'All {count} JustUI parts on six runners, live in your preset. Try each one, open its docs, or copy the command that adds it to your project.',
    title: 'Every part on the runner',
    lead: '{count} parts on six runners, drawn in your preset. Each one works: click, drag or type. Select a label to copy its justui add command.',
    copyPart: 'Copy justui add {name}',
    openDocs: 'Open {name} docs',
    groups: {
      actions: 'Actions',
      inputs: 'Inputs',
      navigation: 'Navigation',
      overlays: 'Overlays',
      display: 'Display',
      layout: 'Layout',
    },
  },
  id: {
    metaTitle: 'Komponen',
    metaDescription:
      'Semua {count} part JustUI di enam runner, hidup dengan preset kamu. Coba satu per satu, buka dokumentasinya, atau salin perintah untuk menambahkannya ke project kamu.',
    title: 'Semua part di runner',
    lead: '{count} part di enam runner, digambar dengan preset kamu. Semuanya berfungsi: klik, geser, atau ketik. Pilih label untuk menyalin perintah justui add-nya.',
    copyPart: 'Salin justui add {name}',
    openDocs: 'Buka dokumentasi {name}',
    groups: {
      actions: 'Aksi',
      inputs: 'Input',
      navigation: 'Navigasi',
      overlays: 'Overlay',
      display: 'Tampilan',
      layout: 'Layout',
    },
  },
  cn: {
    metaTitle: '组件',
    metaDescription:
      '六组运行器上的全部 {count} 个 JustUI 组件，随当前预设实时呈现。可逐一体验、查看文档，或复制命令添加到你的项目。',
    title: '运行器上的全部组件',
    lead: '六组运行器共 {count} 个组件，按当前预设绘制。每个组件都可交互：点击、拖动或输入。点击标签即可复制 justui add 命令。',
    copyPart: '复制 justui add {name}',
    openDocs: '打开 {name} 文档',
    groups: {
      actions: '操作',
      inputs: '输入',
      navigation: '导航',
      overlays: '浮层',
      display: '展示',
      layout: '布局',
    },
  },
} as const satisfies Record<Locale, ComponentsPageDictionary>;

/** Components page copy for `lang`, English for unknown locales. */
export function getComponentsPageDictionary(
  lang: string
): ComponentsPageDictionary {
  return isLocale(lang)
    ? componentsPageTranslations[lang]
    : componentsPageTranslations.en;
}
