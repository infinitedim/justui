import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('../check-indonesian-copy.mjs', import.meta.url));
const docs = fileURLToPath(new URL('../../../../../apps/docs/', import.meta.url));
const enPage = 'apps/docs/content/docs/en/button.mdx';
const idPage = 'apps/docs/content/docs/id/button.mdx';
const dictionary = 'apps/docs/src/lib/site-translations.ts';
const layout = 'apps/docs/src/lib/layout.shared.tsx';
const charset = 'test/ascii-purity.test.ts';
const formatter = 'src/lib/format-message.ts';

function page(title, description, body) {
  return `---\ntitle: ${title}\ndescription: ${description}\n---\n\n${body}\n`;
}

function button(locale) {
  const id = locale === 'id';
  const title = id ? 'Tombol' : 'Button';
  const tab = id ? 'Kode' : 'Code';
  return page(title, id ? 'Kontrol untuk menjalankan tindakan.' : 'Control that triggers an action.', [
    id ? '## Penggunaan' : '## Usage',
    '',
    `<Tabs items={["${tab}"]}>`,
    `<Tab value="${tab}">`,
    '',
    '~~~sh',
    'justui add button',
    '# Tidak ada hasil ditemukan',
    '~~~',
    '',
    '</Tab>',
    '</Tabs>',
    '',
    `[Guide](/${locale}/docs/guide)`,
    '[Setup](./guide)',
    '',
    'Identifier `di-install`.',
  ].join('\n'));
}

const translations = `export const dictionary = {
  en: { summary: "{name} {count} {name}", localeNames: { cn: "\u7b80\u4f53\u4e2d\u6587" },
        fallback: "No results found." },
  id: { summary: "{count} {name} {name}", localeNames: { cn: "\u7b80\u4f53\u4e2d\u6587" },
        fallback: "Tidak ada hasil." },
};\n`;

const overrides = `export const translations = {
  en: { displayName: "English" },
  id: { displayName: "Bahasa Indonesia", search: "Cari {name}" },
  cn: { displayName: "\u7b80\u4f53\u4e2d\u6587", search: "\u641c\u7d22 {name}" },
};\n`;

function git(root, ...args) {
  return execFileSync('git', [
    '-c', 'core.hooksPath=/dev/null',
    '-c', 'user.name=Validator Fixture',
    '-c', 'user.email=fixture@example.com',
    '-c', 'commit.gpgsign=false',
    ...args,
  ], { cwd: root, stdio: 'pipe' });
}

function write(root, file, data) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

function fixture(t, withDeps = true) {
  const root = mkdtempSync(join(tmpdir(), 'justui-indonesian-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, 'init', '-q');
  write(root, '.gitignore', 'node_modules/\n');
  write(root, 'apps/docs/package.json', '{}');
  if (withDeps) symlinkSync(join(docs, 'node_modules'), join(root, 'apps/docs/node_modules'), 'dir');
  for (const file of [charset, formatter]) {
    write(root, `apps/docs/${file}`, readFileSync(join(docs, file)));
  }
  write(root, enPage, button('en'));
  write(root, idPage, button('id'));
  write(root, 'apps/docs/content/docs/en/guide.mdx', page('Guide', 'Set up the project.', 'Install the CLI.'));
  write(root, 'apps/docs/content/docs/id/guide.mdx', page('Panduan', 'Siapkan proyek.', 'Instal CLI.'));
  write(root, dictionary, translations);
  write(root, layout, overrides);
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'fixture');
  return root;
}

function check(root, expected, ...args) {
  const result = spawnSync(process.execPath, [checker, ...args], {
    cwd: root, encoding: 'utf8', timeout: 20_000,
  });
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, expected, output);
  return output;
}

test('CLI validates arguments and accepts localized tabs, routes, and equal placeholder multisets', (t) => {
  const root = fixture(t);
  assert.match(check(root, 0, '--help'), /Usage:/);
  for (const args of [
    [], ['--ref'], ['--ref', 'absent'], ['--ref', '--help'], ['--changed', '--ref', 'HEAD'],
    ['--changed', '--strict', '--strict'], ['--changed', '--extra'],
  ]) check(root, 2, ...args);
  assert.match(check(root, 0, '--strict', '--ref', 'HEAD'),
    /2 en\/id MDX pair\(s\), 2 dictionary candidate\(s\): 0 FAIL, 0 WARN, 0 UNAVAILABLE/);
  assert.match(check(root, 0, '--changed'), /0 en\/id MDX pair/);
});

test('changed mode reads staged, unstaged, deleted, and untracked inputs without writing', (t) => {
  const root = fixture(t);
  const path = join(root, idPage);
  write(root, idPage, button('id').replace('justui add button', 'justui add card'));
  git(root, 'add', idPage);
  const index = readFileSync(join(root, '.git/index'));
  const updated = readFileSync(path);
  assert.match(check(root, 1, '--changed'), /Changed MDX fences/);
  assert.match(check(root, 0, '--ref', 'HEAD'), /0 FAIL/);
  assert.deepEqual(readFileSync(path), updated);
  assert.deepEqual(readFileSync(join(root, '.git/index')), index);
  write(root, idPage, button('id'));
  assert.match(check(root, 0, '--changed'), /1 en\/id MDX pair/);
  rmSync(path);
  assert.match(check(root, 1, '--changed'), /Missing id MDX peer/);
  rmSync(join(root, enPage));
  check(root, 0, '--changed');
  write(root, 'apps/docs/content/docs/id/baru.mdx', page('Baru', 'Halaman baru.', 'Teks.'));
  assert.match(check(root, 1, '--changed'), /Missing en MDX peer/);
});

test('MDX requires valid metadata, balanced tabs, and stable code, JSX and link targets', (t) => {
  const root = fixture(t);
  const bad = button('id')
    .replace('value="Kode"', 'value="Contoh"')
    .replace('justui add button', 'justui add card')
    .replace('/id/docs/guide', '/id/docs/other')
    .replace('./guide', './absent');
  write(root, idPage, bad);
  const output = check(root, 1, '--changed');
  for (const pattern of [/Unmatched Tabs/, /Changed MDX fences/, /Changed MDX links/, /Broken local relative link/]) {
    assert.match(output, pattern);
  }
  write(root, idPage, button('id').replace('<Tabs', '<OtherTabs').replace('</Tabs>', '</OtherTabs>'));
  assert.match(check(root, 1, '--changed'), /Changed MDX jsx/);
  write(root, idPage, button('id').replace('title: Tombol', 'title: [invalid]'));
  assert.match(check(root, 1, '--changed'), /Invalid MDX or frontmatter/);
  write(root, idPage, button('id').replace('## Penggunaan', '## Penggunaan\n\n<Broken'));
  assert.match(check(root, 1, '--changed'), /Invalid MDX or frontmatter/);
  write(root, idPage, button('id').replace('./guide', '../id.mdx'));
  assert.match(check(root, 1, '--changed'), /escapes locale docs root/);
});

test('dictionary validates id against en and checks partial layout overrides against cn', (t) => {
  const root = fixture(t);
  write(root, dictionary, translations
    .replace('{count} {name} {name}', '{count} {name}')
    .replace('fallback: "Tidak ada hasil."', 'extra: "Hasil"'));
  let output = check(root, 1, '--changed');
  assert.match(output, /Changed field shape or placeholder counts/);
  assert.match(output, /Missing dictionary field .*fallback.* in id/);
  assert.match(output, /Missing dictionary field .*extra.* in en/);
  write(root, dictionary, translations);
  write(root, layout, overrides.replace('Cari {name}', 'Cari'));
  output = check(root, 1, '--changed');
  assert.match(output, /placeholder counts.* between cn and id/);
  write(root, dictionary, translations.replace('id: {', 'other: {'));
  assert.match(check(root, 1, '--changed'), /supported locale dictionary/);
});

test('encoding applies ASCII to id copy and preserves the scoped language picker autonym', (t) => {
  const root = fixture(t);
  write(root, idPage, button('id').replace('Penggunaan', 'Penggunaan\u00a0'));
  write(root, dictionary, translations.replace('Tidak ada hasil.', 'Tidak ada h\u00e1sil.'));
  let output = check(root, 1, '--changed');
  assert.match(output, /Contains non-ASCII bytes/);
  assert.match(output, /Non-ASCII character in id dictionary field/);
  write(root, dictionary, translations.replace('\u7b80', '\u202e'));
  output = check(root, 1, '--changed');
  assert.match(output, /Disallowed Unicode U\+202E/);
  assert.doesNotMatch(output, /\u202e/u);
});

test('editorial findings warn and strict mode fails without scanning code or identifiers as prose', (t) => {
  const root = fixture(t);
  const noisy = button('id').replace('## Penggunaan', '# Tombol\n\n## Penggunaan');
  write(root, idPage, noisy);
  write(root, enPage, button('en').replace('## Usage', '# Button\n\n## Usage'));
  write(root, dictionary, translations.replace('Tidak ada hasil.', 'Tidak ada hasil ditemukan.'));
  const output = check(root, 0, '--changed');
  assert.match(output, /WARN .*Duplicate H1/);
  assert.match(output, /WARN .*Tidak ada hasil/);
  assert.match(output, /0 FAIL, 2 WARN, 0 UNAVAILABLE/);
  assert.match(check(root, 1, '--changed', '--strict'), /2 FAIL, 0 WARN/);
});

test('worktree and snapshot reject non-regular inputs without following symlinks', (t) => {
  const root = fixture(t);
  rmSync(join(root, idPage));
  symlinkSync(join(root, enPage), join(root, idPage));
  assert.match(check(root, 1, '--changed'), /Expected a regular file without symlinks/);
  git(root, 'add', idPage);
  git(root, 'commit', '-qm', 'symlink fixture');
  assert.match(check(root, 1, '--ref', 'HEAD'), /Expected a regular file in the snapshot/);
});

test('missing coverage and changed canonical format contracts are surfaced', (t) => {
  const root = fixture(t);
  write(root, `apps/docs/${formatter}`, readFileSync(join(docs, formatter), 'utf8').replace('\\w+', '[A-Za-z]+'));
  assert.match(check(root, 0, '--changed'), /2 en\/id MDX pair/);
  write(root, `apps/docs/${formatter}`, 'export const formatMessage = String;\n');
  assert.match(check(root, 1, '--changed'), /UNAVAILABLE .*formatMessage/);
  const missingDeps = fixture(t, false);
  assert.match(check(missingDeps, 1, '--ref', 'HEAD'), /UNAVAILABLE/);
});
