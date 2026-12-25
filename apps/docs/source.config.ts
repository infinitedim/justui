import { defineConfig } from 'fumadocs-mdx/config';
import {
  justuiLight,
  justuiDark,
} from './src/lib/constants/justui-shiki-theme';

export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: {
      inline: 'tailing-curly-colon',
      themes: {
        light: justuiLight,
        dark: justuiDark,
      },
    },
  },
});
