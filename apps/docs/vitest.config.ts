import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      'fumadocs-mdx/macro': path.resolve(
        import.meta.dirname,
        './test/mocks/fumadocs-mdx-macro.ts'
      ),
    },
  },
  test: {
    globals: true,
    sharedViteServer: true,
    slowTestThreshold: 100,
    exclude: ['**/node_modules/**', '**/e2e/**', '**/.next/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/app/api/**', 'src/app/globals.css'],
      thresholds: {
        'src/lib/**': {
          lines: 80,
          functions: 80,
          branches: 65,
          statements: 80,
        },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          pool: 'threads',
          isolate: false,
          environment: 'node',
          setupFiles: [],
          include: [
            'test/ascii-purity.test.ts',
            'test/assembly-geometry.test.ts',
            'test/docs-navigation.test.ts',
            'test/expect-type.test.ts',
            'test/flutter-cache-key.test.ts',
            'test/flutter-release.test.ts',
            'test/flutter-scenes.test.ts',
            'test/globals-css.test.ts',
            'test/install-commands.test.ts',
            'test/install-routes.test.ts',
            'test/landing-translations.test.ts',
            'test/lint-config.test.ts',
            'test/mdx-dart-snippets.test.ts',
            'test/mobile-web-telemetry.test.ts',
            'test/non-component-mdx.test.ts',
            'test/part-groups.test.ts',
            'test/parts.test.ts',
            'test/shiki-theme.test.ts',
            'test/style-guards.test.ts',
            'test/tokens-contrast.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'node-isolated',
          pool: 'threads',
          isolate: true,
          environment: 'node',
          setupFiles: [],
          include: [
            'test/env.test.ts',
            'test/flutter-bundle.test.ts',
            'test/fonts-guard.test.ts',
            'test/robots-sitemap.test.ts',
            'test/security-headers.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom-shared',
          pool: 'threads',
          isolate: false,
          environment: 'jsdom',
          setupFiles: ['test/setup.ts'],
          include: [
            'test/atoms.test.tsx',
            'test/button-playground-copy.test.tsx',
            'test/color-role-table.test.tsx',
            'test/cut-deal.test.ts',
            'test/flutter-tab-stop.test.ts',
            'test/html-lang.test.tsx',
            'test/kit-parts.test.tsx',
            'test/lib.test.tsx',
            'test/page-turn-clone.test.ts',
            'test/page-turn-fonts.test.ts',
            'test/playgrounds.test.tsx',
            'test/preset-provider.test.tsx',
            'test/two-runners.test.tsx',
            'test/use-sliding-pill.test.tsx',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom-isolated',
          pool: 'threads',
          isolate: true,
          environment: 'jsdom',
          setupFiles: ['test/setup.ts'],
          include: [
            'test/components-page.test.tsx',
            'test/flutter-bridge.test.ts',
            'test/landing.test.tsx',
            'test/live-part.test.tsx',
            'test/locale-switch.test.tsx',
            'test/not-found.test.tsx',
            'test/page-turn-strip.test.tsx',
            'test/pages-layouts.test.tsx',
            'test/page-turn-gl.test.ts',
            'test/playground-lifecycle.test.ts',
            'test/playground-rapid-update.test.tsx',
            'test/search.test.tsx',
            'test/site-footer.test.tsx',
          ],
        },
      },
    ],
  },
});
