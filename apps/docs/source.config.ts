import { defineConfig } from 'fumadocs-mdx/config';
import {
  justuiLight,
  justuiDark,
} from './src/lib/constants/justui-shiki-theme';
import { searchStructureOptions } from './src/lib/helpers/search-tags';

export default defineConfig({
  mdxOptions: {
    remarkStructureOptions: searchStructureOptions,
    rehypeCodeOptions: {
      inline: 'tailing-curly-colon',
      themes: {
        light: justuiLight,
        dark: justuiDark,
      },
    },
  },
});
