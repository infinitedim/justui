import { i18n } from '@/lib/constants/i18n';
import { uiTranslations } from 'fumadocs-ui/i18n';

export const translations = i18n
  .translations()
  .extend(uiTranslations())
  .add({
    id: {
      displayName: 'Bahasa Indonesia',
      'Search(search dialog)': 'Cari...',
      'Search(search trigger)': 'Cari',
      'No results found(search dialog)': 'Tidak ada hasil ditemukan',
      'Close Search(search dialog)(aria-label)': 'Tutup pencarian',
      'Search failed(search dialog)': 'Pencarian gagal',
      'Search failed, showing results for {query}(search dialog)':
        'Pencarian gagal, menampilkan hasil untuk {query}',
      'Last updated on(page footer)': 'Terakhir diperbarui pada',
      'On this page(table of contents)': 'Pada halaman ini',
      'No Headings(table of contents)': 'Tidak ada heading',
      'Choose a language(language switcher)': 'Pilih bahasa',
      'Next Page(pagination)': 'Selanjutnya',
      'Previous Page(pagination)': 'Sebelumnya',
      'Edit on GitHub(edit page)': 'Edit di GitHub',
    },
    en: {
      displayName: 'English',
    },
    cn: {
      displayName: '简体中文',
      'Search(search dialog)': '搜索...',
      'Search(search trigger)': '搜索',
      'No results found(search dialog)': '未找到结果',
      'Close Search(search dialog)(aria-label)': '关闭搜索',
      'Search failed(search dialog)': '搜索失败',
      'Search failed, showing results for {query}(search dialog)':
        '搜索失败，显示 {query} 的结果',
      'Last updated on(page footer)': '最后更新于',
      'On this page(table of contents)': '本页目录',
      'No Headings(table of contents)': '暂无标题',
      'Choose a language(language switcher)': '选择语言',
      'Next Page(pagination)': '下一页',
      'Previous Page(pagination)': '上一页',
      'Edit on GitHub(edit page)': '在 GitHub 上编辑',
    },
  });
