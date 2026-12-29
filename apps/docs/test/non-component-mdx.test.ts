import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');
const DOCS_ROOT = path.resolve(import.meta.dirname, '../content/docs');
const DOCS_ROUTES_ROOT = path.resolve(
  import.meta.dirname,
  '../src/app/[lang]/docs'
);
const LOCALES = ['en', 'id', 'cn'] as const;
const GET_STARTED_PAGES = [
  'introduction.mdx',
  'installation.mdx',
  'quick-start.mdx',
  'cli-setup.mdx',
  'theming.mdx',
] as const;

type Locale = (typeof LOCALES)[number];

interface CliCommandSpec {
  name: string;
  aliases: Set<string>;
  subcommands: Set<string>;
  longFlags: Set<string>;
  shortFlags: Set<string>;
}

interface CliSpec {
  globalLongFlags: Set<string>;
  globalShortFlags: Set<string>;
  globalValueFlags: Set<string>;
  commands: Map<string, CliCommandSpec>;
}

function collectNonComponentMdx(locale: Locale): Array<string> {
  const baseDir = path.join(DOCS_ROOT, locale);
  const results: Array<string> = [];

  function walk(dir: string): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'components') continue;
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
        results.push(path.relative(baseDir, fullPath));
      }
    }
  }

  walk(baseDir);
  return results.sort();
}

function readMdx(locale: Locale, relPath: string): string {
  return fs.readFileSync(path.join(DOCS_ROOT, locale, relPath), 'utf8');
}

function extractDartCodeBlocks(content: string): Array<string> {
  const blocks: Array<string> = [];
  const regex = /```dart[^\n]*\n([\s\S]*?)```/g;
  let match = regex.exec(content);
  while (match !== null) {
    if (match[1] !== undefined) blocks.push(match[1]);
    match = regex.exec(content);
  }
  return blocks;
}

function extractBalancedBlock(
  source: string,
  marker: string,
  openChar: string,
  closeChar: string
): string {
  const markerIdx = source.indexOf(marker);
  if (markerIdx === -1) {
    throw new Error(`Could not find marker "${marker}"`);
  }
  const startIdx = source.indexOf(openChar, markerIdx);
  if (startIdx === -1) {
    throw new Error(`Could not find "${openChar}" after "${marker}"`);
  }
  let depth = 0;
  let inString = false;
  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i] ?? '';
    if (inString) {
      if (ch === '\\') {
        i++;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return source.slice(startIdx + 1, i);
      }
    }
  }
  throw new Error(`Unbalanced "${openChar}${closeChar}" after "${marker}"`);
}

function camelToKebab(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function extractAttributes(
  block: string,
  attrName: string
): Array<{ args: string; endIndex: number }> {
  const results: Array<{ args: string; endIndex: number }> = [];
  const needle = `#[${attrName}(`;
  let cursor = 0;
  while (cursor < block.length) {
    const idx = block.indexOf(needle, cursor);
    if (idx === -1) break;
    const openIdx = idx + needle.length - 1;
    let depth = 0;
    let inString = false;
    let closeIdx = -1;
    for (let i = openIdx; i < block.length; i++) {
      const ch = block[i] ?? '';
      if (inString) {
        if (ch === '\\') i++;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          closeIdx = i;
          break;
        }
      }
    }
    if (closeIdx === -1) break;
    results.push({
      args: block.slice(openIdx + 1, closeIdx),
      endIndex: closeIdx + 2,
    });
    cursor = closeIdx + 2;
  }
  return results;
}

function parseFlagsFromBlock(block: string): {
  longFlags: Set<string>;
  shortFlags: Set<string>;
  valueFlags: Set<string>;
} {
  const longFlags = new Set<string>();
  const shortFlags = new Set<string>();
  const valueFlags = new Set<string>();
  for (const attr of extractAttributes(block, 'arg')) {
    const argsNoStrings = attr.args.replace(/"(?:\\.|[^"\\])*"/g, '""');
    const longMatch = /\blong\s*=\s*"([^"]+)"/.exec(attr.args);
    const after = block.slice(attr.endIndex);
    const fieldMatch = /^\s*([a-z_][a-z0-9_]*)\s*:\s*([^,\n]+)/.exec(after);
    const fieldType = (fieldMatch?.[2] ?? '').trim();
    const takesValue =
      /\bvalue_name\b/.test(argsNoStrings) || fieldType.startsWith('Option<');
    let flagLong: string | undefined;
    if (longMatch?.[1] !== undefined) {
      flagLong = `--${longMatch[1]}`;
    } else if (
      /\blong\b/.test(argsNoStrings) &&
      fieldMatch?.[1] !== undefined
    ) {
      flagLong = `--${fieldMatch[1].replaceAll('_', '-')}`;
    }
    if (flagLong !== undefined) {
      longFlags.add(flagLong);
      if (takesValue) valueFlags.add(flagLong);
    }
    for (const aliasMatch of attr.args.matchAll(
      /\b(?:visible_alias|alias)\s*=\s*"([^"]+)"/g
    )) {
      if (aliasMatch[1] !== undefined) {
        const aliasFlag = `--${aliasMatch[1]}`;
        longFlags.add(aliasFlag);
        if (takesValue) valueFlags.add(aliasFlag);
      }
    }
    const shortMatch = /\bshort\s*=\s*'([A-Za-z])'/.exec(attr.args);
    if (shortMatch?.[1] !== undefined) {
      const shortFlag = `-${shortMatch[1]}`;
      shortFlags.add(shortFlag);
      if (takesValue) valueFlags.add(shortFlag);
    }
  }
  return { longFlags, shortFlags, valueFlags };
}

function parseEnumVariants(source: string, enumMarker: string): Array<string> {
  const body = extractBalancedBlock(source, enumMarker, '{', '}');
  const names: Array<string> = [];
  for (const line of body.split('\n')) {
    const trimmed = line.trim();
    if (
      trimmed.startsWith('//') ||
      trimmed.startsWith('#[') ||
      trimmed.length === 0
    ) {
      continue;
    }
    const m = /^([A-Z][A-Za-z0-9]*)\b/.exec(trimmed);
    if (m?.[1] !== undefined) names.push(camelToKebab(m[1]));
  }
  return names;
}

function readBracketedSegment(
  source: string,
  startIndex: number,
  openChar: string,
  closeChar: string
): { segment: string; nextIndex: number } {
  let depth = 0;
  let inString = false;
  for (let i = startIndex; i < source.length; i++) {
    const ch = source[i] ?? '';
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return { segment: source.slice(startIndex + 1, i), nextIndex: i + 1 };
      }
    }
  }
  return { segment: '', nextIndex: source.length };
}

function buildCommandSpec(
  variantName: string,
  variantBody: string,
  attrText: string,
  aiSubcommands: Array<string>,
  presetSubcommands: Array<string>
): CliCommandSpec {
  const nameOverride = /\bname\s*=\s*"([^"]+)"/.exec(attrText);
  const cmdName = nameOverride?.[1] ?? camelToKebab(variantName);
  const aliases = new Set<string>();
  for (const aliasMatch of attrText.matchAll(
    /\b(?:alias|visible_alias)\s*=\s*"([^"]+)"/g
  )) {
    if (aliasMatch[1] !== undefined) aliases.add(aliasMatch[1]);
  }
  const parsedFlags = parseFlagsFromBlock(variantBody);
  const subcommands = new Set<string>();
  if (cmdName === 'ai') {
    for (const sub of aiSubcommands) subcommands.add(sub);
  } else if (cmdName === 'preset') {
    for (const sub of presetSubcommands) subcommands.add(sub);
  }
  return {
    name: cmdName,
    aliases,
    subcommands,
    longFlags: parsedFlags.longFlags,
    shortFlags: parsedFlags.shortFlags,
  };
}

function parseCommandsEnum(
  commandsBody: string,
  aiSubcommands: Array<string>,
  presetSubcommands: Array<string>
): Map<string, CliCommandSpec> {
  const commands = new Map<string, CliCommandSpec>();
  const register = (spec: CliCommandSpec): void => {
    commands.set(spec.name, spec);
    for (const alias of spec.aliases) commands.set(alias, spec);
  };

  let i = 0;
  let pendingAttrs: Array<string> = [];
  while (i < commandsBody.length) {
    while (i < commandsBody.length && /\s/.test(commandsBody[i] ?? '')) i++;
    if (i >= commandsBody.length) break;
    if (commandsBody.startsWith('//', i)) {
      while (i < commandsBody.length && commandsBody[i] !== '\n') i++;
      continue;
    }
    if (commandsBody.startsWith('#[', i)) {
      const attr = readBracketedSegment(commandsBody, i + 1, '[', ']');
      pendingAttrs.push(commandsBody.slice(i, attr.nextIndex));
      i = attr.nextIndex;
      continue;
    }
    const nameMatch = /^([A-Z][A-Za-z0-9]*)/.exec(commandsBody.slice(i));
    if (nameMatch?.[1] === undefined) {
      i++;
      continue;
    }
    const variantName = nameMatch[1];
    i += variantName.length;
    while (i < commandsBody.length && /\s/.test(commandsBody[i] ?? '')) i++;

    let variantBody = '';
    const nextChar = commandsBody[i] ?? '';
    if (nextChar === '{' || nextChar === '(') {
      const body = readBracketedSegment(
        commandsBody,
        i,
        nextChar,
        nextChar === '{' ? '}' : ')'
      );
      variantBody = body.segment;
      i = body.nextIndex;
    }
    while (i < commandsBody.length && commandsBody[i] !== ',') i++;
    if (commandsBody[i] === ',') i++;

    register(
      buildCommandSpec(
        variantName,
        variantBody,
        pendingAttrs.join('\n'),
        aiSubcommands,
        presetSubcommands
      )
    );
    pendingAttrs = [];
  }

  register({
    name: 'help',
    aliases: new Set(),
    subcommands: new Set(),
    longFlags: new Set(),
    shortFlags: new Set(),
  });
  return commands;
}

function parseCliSpecFromRust(): CliSpec {
  const mainRs = fs.readFileSync(
    path.join(REPO_ROOT, 'packages/cli/src/main.rs'),
    'utf8'
  );
  const aiRs = fs.readFileSync(
    path.join(REPO_ROOT, 'packages/cli/src/commands/ai/mod.rs'),
    'utf8'
  );
  const presetRs = fs.readFileSync(
    path.join(REPO_ROOT, 'packages/cli/src/commands/preset.rs'),
    'utf8'
  );

  const cliBody = extractBalancedBlock(mainRs, 'struct Cli', '{', '}');
  const globalFlags = parseFlagsFromBlock(cliBody);
  globalFlags.longFlags.add('--help');
  globalFlags.shortFlags.add('-h');

  const commandsBody = extractBalancedBlock(mainRs, 'enum Commands', '{', '}');
  const commands = parseCommandsEnum(
    commandsBody,
    parseEnumVariants(aiRs, 'pub enum AiCommand'),
    parseEnumVariants(presetRs, 'pub enum PresetSubcommands')
  );
  return {
    globalLongFlags: globalFlags.longFlags,
    globalShortFlags: globalFlags.shortFlags,
    globalValueFlags: globalFlags.valueFlags,
    commands,
  };
}

function tokenizeCliInvocation(invocation: string): Array<string> {
  const tokens: Array<string> = [];
  for (const tok of invocation.trim().split(/\s+/)) {
    if (
      tok === '|' ||
      tok === '&&' ||
      tok === '||' ||
      tok === ';' ||
      tok === '2>&1' ||
      tok.startsWith('#')
    ) {
      break;
    }
    tokens.push(tok.replace(/[),.;:]+$/, ''));
  }
  return tokens;
}

function validateFlagToken(
  tok: string,
  longAllowed: Set<string>,
  shortAllowed: Set<string>,
  globalLong: Set<string>,
  globalShort: Set<string>,
  sourceLabel: string,
  cmdLabel: string
): Array<string> {
  const errors: Array<string> = [];
  if (tok.startsWith('--')) {
    const flag = tok.split('=')[0] ?? tok;
    if (!longAllowed.has(flag) && !globalLong.has(flag)) {
      errors.push(`${sourceLabel}: unknown flag ${flag} ${cmdLabel}`);
    }
  } else if (!/^-[0-9]+$/.test(tok)) {
    for (const ch of tok.slice(1)) {
      const short = `-${ch}`;
      if (!shortAllowed.has(short) && !globalShort.has(short)) {
        errors.push(`${sourceLabel}: unknown short flag ${short} ${cmdLabel}`);
      }
    }
  }
  return errors;
}

function validateCliInvocation(
  invocation: string,
  spec: CliSpec,
  sourceLabel: string
): Array<string> {
  const errors: Array<string> = [];
  const tokens = tokenizeCliInvocation(invocation);
  if (tokens[0] !== 'justui' || tokens.length < 2) return errors;

  let i = 1;
  while (i < tokens.length) {
    const tok = tokens[i] ?? '';
    if (tok === '--') return errors;
    if (!tok.startsWith('-')) break;
    errors.push(
      ...validateFlagToken(
        tok,
        spec.globalLongFlags,
        spec.globalShortFlags,
        spec.globalLongFlags,
        spec.globalShortFlags,
        sourceLabel,
        '(global)'
      )
    );
    const bare = tok.split('=')[0] ?? tok;
    if (!tok.includes('=') && spec.globalValueFlags.has(bare)) i++;
    i++;
  }
  if (i >= tokens.length) return errors;

  const subName = tokens[i] ?? '';
  const cmd = spec.commands.get(subName);
  if (cmd === undefined) {
    errors.push(`${sourceLabel}: unknown subcommand "justui ${subName}"`);
    return errors;
  }

  let checkedSub2 = false;
  for (i++; i < tokens.length; i++) {
    const tok = tokens[i] ?? '';
    if (tok === '--') break;
    if (tok.length === 0 || tok.startsWith('<') || tok.startsWith('[')) {
      continue;
    }
    if (tok.startsWith('-') && tok.length > 1) {
      errors.push(
        ...validateFlagToken(
          tok,
          cmd.longFlags,
          cmd.shortFlags,
          spec.globalLongFlags,
          spec.globalShortFlags,
          sourceLabel,
          `for "justui ${cmd.name}"`
        )
      );
      const bare = tok.split('=')[0] ?? tok;
      if (!tok.includes('=') && spec.globalValueFlags.has(bare)) i++;
    } else if (!checkedSub2 && cmd.subcommands.size > 0) {
      checkedSub2 = true;
      if (!cmd.subcommands.has(tok)) {
        errors.push(
          `${sourceLabel}: unknown subcommand "justui ${cmd.name} ${tok}"`
        );
      }
    }
  }
  return errors;
}

const BLOCKQUOTE_PREFIX = /^\s*(?:>\s?)+/;
const UNSUPPORTED_REMOVE_HEADING =
  /^###\s+(?:Workaround for|Solusi untuk)\s+`justui remove`|^###\s+`justui remove`\s+&#30340;&#26367;&#20195;&#25805;&#20316;/;

function validateShellCommandLine(
  cmdLine: string,
  spec: CliSpec,
  label: string
): Array<string> {
  const errors: Array<string> = [];
  for (const segment of cmdLine.split(/&&|\|\||;|\|/)) {
    const part = segment.trim().replace(/^(?:\$|PS>|>)\s+/, '');
    if (part.startsWith('justui ')) {
      errors.push(...validateCliInvocation(part, spec, label));
    }
  }
  return errors;
}

function extractBulletLongFlag(line: string): string | undefined {
  const span = /^\s*-\s+`([^`]+)`/.exec(line)?.[1];
  if (span === undefined) return undefined;
  return /^(--[a-z][a-z0-9-]*)(?:\s|$)/.exec(span)?.[1];
}

function findInvalidCliUsageInMdx(
  content: string,
  spec: CliSpec,
  sourceLabel: string
): Array<string> {
  const errors: Array<string> = [];
  const lines = content.split(/\r?\n/);
  let inShellBlock = false;
  let inAnyFence = false;
  let activeCmd: CliCommandSpec | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').replace(BLOCKQUOTE_PREFIX, '');
    const trimmed = line.trim();
    const label = `${sourceLabel}:${i + 1}`;
    if (trimmed.startsWith('```')) {
      inShellBlock =
        !inAnyFence && /^```(?:bash|sh|shell|zsh|powershell)\b/.test(trimmed);
      inAnyFence = !inAnyFence;
      continue;
    }
    if (inShellBlock) {
      errors.push(...validateShellCommandLine(trimmed, spec, label));
      continue;
    }
    if (inAnyFence || UNSUPPORTED_REMOVE_HEADING.test(trimmed)) continue;

    if (trimmed.startsWith('## ')) {
      activeCmd = undefined;
    } else if (trimmed.startsWith('### ')) {
      const headingCmd = /^###\s+`justui\s+([a-z0-9-]+)\b/.exec(trimmed)?.[1];
      activeCmd =
        headingCmd !== undefined ? spec.commands.get(headingCmd) : undefined;
    }
    for (const span of line.matchAll(/`([^`]+)`/g)) {
      const inner = (span[1] ?? '').trim();
      if (inner.startsWith('justui ')) {
        errors.push(...validateShellCommandLine(inner, spec, label));
      }
    }
    if (activeCmd !== undefined && !/upgrade.*version/.test(trimmed)) {
      const flag = extractBulletLongFlag(line);
      if (
        flag !== undefined &&
        !activeCmd.longFlags.has(flag) &&
        !spec.globalLongFlags.has(flag)
      ) {
        errors.push(
          `${label}: unknown documented flag ${flag} under "justui ${activeCmd.name}"`
        );
      }
    }
  }
  return errors;
}

function extractFencedBlocks(content: string): Array<string> {
  const blocks: Array<string> = [];
  const regex = /```[^\n]*\n[\s\S]*?```/g;
  let match = regex.exec(content);
  while (match !== null) {
    blocks.push(match[0].replace(/\r\n/g, '\n'));
    match = regex.exec(content);
  }
  return blocks;
}

function extractInlineCodeTokens(content: string): Array<string> {
  const withoutFences = content.replace(/```[^\n]*\n[\s\S]*?```/g, '');
  const tokens: Array<string> = [];
  for (const match of withoutFences.matchAll(/`([^`]+)`/g)) {
    const val = match[1];
    if (val !== undefined) {
      tokens.push(val.replace(/\s+/g, ' ').trim());
    }
  }
  return tokens.sort();
}

function extractUrls(content: string): Array<string> {
  const urls: Array<string> = [];
  for (const match of content.matchAll(/https?:\/\/[^\s)"'`>]+/g)) {
    urls.push(match[0]);
  }
  return urls.sort();
}

function extractHeadingIds(content: string): Set<string> {
  const ids = new Set<string>();
  const withoutFences = content.replace(/```[^\n]*\n[\s\S]*?```/g, '');
  for (const line of withoutFences.split(/\r?\n/)) {
    const headingMatch = /^#{1,6}\s+(.+)$/.exec(line);
    if (headingMatch?.[1] === undefined) continue;
    const text = headingMatch[1].trim();
    const customMatch = /\[#([^\]]+)\]\s*$/.exec(text);
    if (customMatch?.[1] !== undefined) {
      ids.add(customMatch[1]);
    } else {
      const slug = text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
      ids.add(slug);
    }
  }
  return ids;
}

function extractRelativeLinks(content: string): Array<string> {
  const withoutFences = content.replace(/```[^\n]*\n[\s\S]*?```/g, '');
  const relLinkPattern =
    /(?:\]\((\.\.?\/[^)#?\s]+)(?:#([^)\s]*))?\)|href="(\.\.?\/[^"#?\s]+)(?:#([^"\s]*))?")/g;
  const links: Array<string> = [];
  for (const match of withoutFences.matchAll(relLinkPattern)) {
    const target = match[1] ?? match[3];
    const anchor = match[2] ?? match[4];
    if (target !== undefined) {
      links.push(anchor !== undefined ? `${target}#${anchor}` : target);
    }
  }
  return links.sort();
}

function extractSamePageAnchors(content: string): Array<string> {
  const withoutFences = content.replace(/```[^\n]*\n[\s\S]*?```/g, '');
  const anchors: Array<string> = [];
  for (const match of withoutFences.matchAll(
    /(?:\]\(#([^)\s]+)\)|href="#([^"\s]+)")/g
  )) {
    const anchor = match[1] ?? match[2];
    if (anchor !== undefined) anchors.push(anchor);
  }
  return anchors.sort();
}

function findBrokenLinksAndAnchors(
  content: string,
  pageFilePath: string,
  docsRoot: string,
  routesRoot: string,
  sourceLabel: string
): Array<string> {
  const errors: Array<string> = [];
  const headingIds = extractHeadingIds(content);
  const withoutFences = content.replace(/```[^\n]*\n[\s\S]*?```/g, '');
  const mdxDir = path.dirname(pageFilePath);

  const relLinkPattern =
    /(?:\]\((\.\.?\/[^)#?\s]+)(?:#([^)\s]*))?\)|href="(\.\.?\/[^"#?\s]+)(?:#([^"\s]*))?")/g;
  for (const match of withoutFences.matchAll(relLinkPattern)) {
    const target = match[1] ?? match[3];
    const anchor = match[2] ?? match[4];
    if (target === undefined) continue;
    const candidateMdx = path.resolve(mdxDir, `${target}.mdx`);
    const candidateIndex = path.resolve(mdxDir, target, 'index.mdx');
    const relFromDocs = path.relative(
      path.join(docsRoot, path.basename(mdxDir)),
      path.resolve(mdxDir, target)
    );
    const candidateRoute = path.resolve(routesRoot, relFromDocs, 'page.tsx');
    const resolvedMdx = fs.existsSync(candidateMdx)
      ? candidateMdx
      : fs.existsSync(candidateIndex)
        ? candidateIndex
        : undefined;
    if (resolvedMdx === undefined && !fs.existsSync(candidateRoute)) {
      errors.push(`${sourceLabel}: broken relative link target "${target}"`);
    } else if (anchor !== undefined && anchor.length > 0 && resolvedMdx) {
      const targetIds = extractHeadingIds(fs.readFileSync(resolvedMdx, 'utf8'));
      if (!targetIds.has(anchor)) {
        errors.push(
          `${sourceLabel}: broken relative anchor "${target}#${anchor}"`
        );
      }
    }
  }

  for (const anchor of extractSamePageAnchors(content)) {
    if (!headingIds.has(anchor)) {
      errors.push(`${sourceLabel}: broken anchor link "#${anchor}"`);
    }
  }
  return errors;
}

function checkGetStartedLocaleParity(
  enContent: string,
  otherContent: string,
  otherLabel: string,
  locale: 'id' | 'cn'
): Array<string> {
  const errors: Array<string> = [];
  if (
    JSON.stringify(extractFencedBlocks(enContent)) !==
    JSON.stringify(extractFencedBlocks(otherContent))
  ) {
    errors.push(`${otherLabel}: fenced code blocks differ from en`);
  }
  if (
    JSON.stringify(extractInlineCodeTokens(enContent)) !==
    JSON.stringify(extractInlineCodeTokens(otherContent))
  ) {
    errors.push(`${otherLabel}: inline code tokens differ from en`);
  }
  if (
    JSON.stringify(extractUrls(enContent)) !==
    JSON.stringify(extractUrls(otherContent))
  ) {
    errors.push(`${otherLabel}: external URLs differ from en`);
  }
  if (
    JSON.stringify(extractRelativeLinks(enContent)) !==
    JSON.stringify(extractRelativeLinks(otherContent))
  ) {
    errors.push(`${otherLabel}: relative links differ from en`);
  }
  const enAnchors = extractSamePageAnchors(enContent);
  const otherAnchors = extractSamePageAnchors(otherContent);
  if (locale === 'id') {
    if (JSON.stringify(enAnchors) !== JSON.stringify(otherAnchors)) {
      errors.push(`${otherLabel}: anchor links differ from en`);
    }
  } else if (enAnchors.length !== otherAnchors.length) {
    errors.push(`${otherLabel}: anchor link count differs from en`);
  }
  return errors;
}

describe('non-component MDX content guards', () => {
  const enFiles = collectNonComponentMdx('en');
  const idFiles = collectNonComponentMdx('id');
  const cnFiles = collectNonComponentMdx('cn');

  it('has matching non-component MDX files in en/, id/, and cn/', () => {
    expect(enFiles.length).toBeGreaterThan(0);
    expect(idFiles).toEqual(enFiles);
    expect(cnFiles).toEqual(enFiles);
  });

  it('has zero "Anda" and zero banned marketing filler in id/, en/, and cn/ non-component MDX', () => {
    const andaMatches: Array<string> = [];
    const fillerMatches: Array<string> = [];
    const fillerPattern =
      /\b(seamless\w*|unlock\w*|revolutionar\w*|next-level|effortless\w*|supercharg\w*|beautifully crafted)\b/i;

    for (const relPath of idFiles) {
      const content = readMdx('id', relPath);
      if (/\bAnda\b/i.test(content)) andaMatches.push(`id/${relPath}`);
      if (fillerPattern.test(content)) fillerMatches.push(`id/${relPath}`);
    }
    for (const relPath of enFiles) {
      if (fillerPattern.test(readMdx('en', relPath))) {
        fillerMatches.push(`en/${relPath}`);
      }
    }
    for (const relPath of cnFiles) {
      if (fillerPattern.test(readMdx('cn', relPath))) {
        fillerMatches.push(`cn/${relPath}`);
      }
    }

    expect(andaMatches).toEqual([]);
    expect(fillerMatches).toEqual([]);
  });

  it('contains zero stale seed_color references and does not claim doctor is unsupported', () => {
    const staleMatches: Array<string> = [];
    const unsupportedClaims: Array<string> = [];
    const badDoctorPattern =
      /doctor[^.\n]*(not yet supported|not supported|unsupported|belum didukung|tidak didukung)/i;

    for (const locale of LOCALES) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        const content = readMdx(locale, relPath);
        if (/seed_color/.test(content)) {
          staleMatches.push(`${locale}/${relPath}`);
        }
        if (badDoctorPattern.test(content)) {
          unsupportedClaims.push(`${locale}/${relPath}`);
        }
      }
    }

    expect(staleMatches).toEqual([]);
    expect(unsupportedClaims).toEqual([]);
  });

  it('does not import package:just_ui_core or package:just_ui_tokens in Dart snippets', () => {
    const forbiddenImportViolations: Array<string> = [];
    const forbiddenImport = /package:just_ui_(core|tokens)\b/;

    for (const locale of LOCALES) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        const content = readMdx(locale, relPath);
        for (const block of extractDartCodeBlocks(content)) {
          if (forbiddenImport.test(block)) {
            forbiddenImportViolations.push(`${locale}/${relPath}`);
            break;
          }
        }
      }
    }

    expect(forbiddenImportViolations).toEqual([]);
  });
});

describe('non-component MDX CLI validation against main.rs', () => {
  const enFiles = collectNonComponentMdx('en');
  const idFiles = collectNonComponentMdx('id');
  const cnFiles = collectNonComponentMdx('cn');
  const cliSpec = parseCliSpecFromRust();

  it('documents CLI subcommands, sub-subcommands, and flags matching packages/cli/src/main.rs', () => {
    expect(cliSpec.commands.size).toBeGreaterThan(10);
    const errors: Array<string> = [];
    for (const locale of LOCALES) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        errors.push(
          ...findInvalidCliUsageInMdx(
            readMdx(locale, relPath),
            cliSpec,
            `${locale}/${relPath}`
          )
        );
      }
    }
    expect(errors).toEqual([]);
  });
});

describe('non-component MDX CLI validator negative cases', () => {
  const cliSpec = parseCliSpecFromRust();

  it('rejects invalid CLI subcommands, sub-subcommands, and flags in negative cases', () => {
    expect(validateCliInvocation('justui nonexistent', cliSpec, 't')).toEqual([
      't: unknown subcommand "justui nonexistent"',
    ]);
    expect(validateCliInvocation('justui preset bogus', cliSpec, 't')).toEqual([
      't: unknown subcommand "justui preset bogus"',
    ]);
    expect(validateCliInvocation('justui ai bogus', cliSpec, 't')).toEqual([
      't: unknown subcommand "justui ai bogus"',
    ]);
    expect(
      validateCliInvocation(
        'justui add button --nonexistent-flag',
        cliSpec,
        't'
      )
    ).toEqual(['t: unknown flag --nonexistent-flag for "justui add"']);
    expect(validateCliInvocation('justui add -Z', cliSpec, 't')).toEqual([
      't: unknown short flag -Z for "justui add"',
    ]);
    expect(validateCliInvocation('justui init --raw', cliSpec, 't')).toEqual([
      't: unknown flag --raw for "justui init"',
    ]);
    expect(
      validateCliInvocation(
        'justui add button --overwrite --diff',
        cliSpec,
        't'
      )
    ).toEqual([]);
    expect(
      validateCliInvocation('justui preset apply neobrutalism', cliSpec, 't')
    ).toEqual([]);
    expect(
      validateCliInvocation('justui -y add --bogus', cliSpec, 't')
    ).toEqual(['t: unknown flag --bogus for "justui add"']);
    expect(
      validateCliInvocation(
        'justui -c /tmp add button --overwrite',
        cliSpec,
        't'
      )
    ).toEqual([]);
    expect(
      findInvalidCliUsageInMdx(
        '```bash\ncd app && justui add --bogus\n```\n> ```bash\n> justui bogus\n> ```\n### `justui add`\n## Next\n- `--bogus`',
        cliSpec,
        't'
      )
    ).toEqual([
      't:2: unknown flag --bogus for "justui add"',
      't:5: unknown subcommand "justui bogus"',
    ]);
    expect(
      findInvalidCliUsageInMdx(
        'CSS uses `--just-part-shadow-color` and `--color-fd-border`.',
        cliSpec,
        't'
      )
    ).toEqual([]);
    expect(extractBulletLongFlag(`- \`--foo ${' '.repeat(20000)}\``)).toBe(
      '--foo'
    );
  });
});

describe('Get Started cross-locale parity and link checks', () => {
  it('keeps fenced code blocks, inline code tokens, URLs, and links in parity across en, id, and cn', () => {
    const errors: Array<string> = [];
    for (const page of GET_STARTED_PAGES) {
      const enContent = readMdx('en', page);
      for (const locale of ['id', 'cn'] as const) {
        errors.push(
          ...checkGetStartedLocaleParity(
            enContent,
            readMdx(locale, page),
            `${locale}/${page}`,
            locale
          )
        );
      }
    }
    expect(errors).toEqual([]);
  });

  it('resolves all relative links and #anchor links across Get Started pages', () => {
    const errors: Array<string> = [];
    for (const locale of LOCALES) {
      for (const page of GET_STARTED_PAGES) {
        const pagePath = path.join(DOCS_ROOT, locale, page);
        errors.push(
          ...findBrokenLinksAndAnchors(
            fs.readFileSync(pagePath, 'utf8'),
            pagePath,
            DOCS_ROOT,
            DOCS_ROUTES_ROOT,
            `${locale}/${page}`
          )
        );
      }
    }
    expect(errors).toEqual([]);
  });

  it('catches divergent code/inline/URL/link parity, broken links, and anchor mismatches in negative cases', () => {
    expect(
      checkGetStartedLocaleParity(
        '```bash\njustui add button\n```\n`my_project` https://example.com/a [x](./a) [y](#s1)',
        '```bash\njustui add card\n```\n`proyek_kamu` https://example.com/b [x](./b) [y](#s2)',
        'id/sample.mdx',
        'id'
      )
    ).toEqual([
      'id/sample.mdx: fenced code blocks differ from en',
      'id/sample.mdx: inline code tokens differ from en',
      'id/sample.mdx: external URLs differ from en',
      'id/sample.mdx: relative links differ from en',
      'id/sample.mdx: anchor links differ from en',
    ]);

    const enPath = path.join(DOCS_ROOT, 'en', 'cli-setup.mdx');
    expect(
      findBrokenLinksAndAnchors(
        '### Title [#1-justui-init&#21035;&#21517;i]\n[a](./does-not-exist) [b](#1-justui-init\u522b\u540di) [c](./installation#missing-anchor)',
        enPath,
        DOCS_ROOT,
        DOCS_ROUTES_ROOT,
        'sample.mdx'
      )
    ).toEqual([
      'sample.mdx: broken relative link target "./does-not-exist"',
      'sample.mdx: broken relative anchor "./installation#missing-anchor"',
      'sample.mdx: broken anchor link "#1-justui-init\u522b\u540di"',
    ]);
  });
});

function normalizeGuidesPages(pages: Array<string>): Array<string> {
  return pages.map((entry) =>
    /^---.+---$/.test(entry) ? '---SEPARATOR---' : entry
  );
}

describe('guides MDX and metadata guards', () => {
  const enFiles = collectNonComponentMdx('en');
  const idFiles = collectNonComponentMdx('id');
  const cnFiles = collectNonComponentMdx('cn');

  it('contains zero raw LaTeX expressions in en/, id/, and cn/ non-component MDX', () => {
    const latexMatches: Array<string> = [];
    const latexPattern = /\$\\[a-z]+\$/;

    for (const locale of LOCALES) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        if (latexPattern.test(readMdx(locale, relPath))) {
          latexMatches.push(`${locale}/${relPath}`);
        }
      }
    }

    expect(latexMatches).toEqual([]);
  });

  it('keeps guides/meta.json in sync with defaultOpen: true and 4 separators across locales', () => {
    const guidesMetaSchema = z.object({
      defaultOpen: z.boolean(),
      pages: z.array(z.string()),
    });
    const metas = LOCALES.map((locale) => ({
      locale,
      data: guidesMetaSchema.parse(
        JSON.parse(
          fs.readFileSync(
            path.join(DOCS_ROOT, locale, 'guides/meta.json'),
            'utf8'
          )
        )
      ),
    }));

    for (const { locale, data } of metas) {
      expect(data.defaultOpen, `${locale}/guides/meta.json defaultOpen`).toBe(
        true
      );
      expect(
        data.pages.filter((entry) => /^---.+---$/.test(entry)).length,
        `${locale}/guides/meta.json separator count`
      ).toBe(4);
    }

    const [enMeta, idMeta, cnMeta] = metas;
    const expected = enMeta ? normalizeGuidesPages(enMeta.data.pages) : [];
    expect(idMeta ? normalizeGuidesPages(idMeta.data.pages) : []).toEqual(
      expected
    );
    expect(cnMeta ? normalizeGuidesPages(cnMeta.data.pages) : []).toEqual(
      expected
    );
    expect(expected[0]).toBe('---SEPARATOR---');
    expect(expected[1]).toBe('copy-paste-workflow');
  });

  it('includes at least 2 relative internal links in every guide MDX across locales', () => {
    const linkPattern =
      /(?:\]\((\.\.?\/[^)#?\s]+)(?:#[^)\s]*)?\)|href="(\.\.?\/[^"#?\s]+)(?:#[^"\s]*)?")/g;
    const underlinked: Array<string> = [];

    for (const locale of LOCALES) {
      const files = (
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles
      ).filter((relPath) => relPath.startsWith('guides/'));
      for (const relPath of files) {
        const content = readMdx(locale, relPath);
        const targets = new Set<string>();
        let match = linkPattern.exec(content);
        while (match !== null) {
          const target = match[1] ?? match[2];
          if (target !== undefined) targets.add(target);
          match = linkPattern.exec(content);
        }
        linkPattern.lastIndex = 0;
        if (targets.size < 2) {
          underlinked.push(`${locale}/${relPath} (${targets.size})`);
        }
      }
    }

    expect(underlinked).toEqual([]);
  });
});

it('documents both AI operations in every CLI setup guide', () => {
  for (const locale of LOCALES) {
    const page = readMdx(locale, 'cli-setup.mdx');
    expect(page).toContain('`justui ai init`');
    expect(page).toContain('`justui ai refresh`');
    for (const artifact of [
      'llms.txt',
      'llms-full.txt',
      '.cursorrules',
      '.clinerules',
    ]) {
      expect(page).toContain(artifact);
    }
  }
});
