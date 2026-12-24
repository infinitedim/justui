import type { Heading, Prose, Report } from "./mdx-types.mts";

interface DictionaryEntry {
  text: string;
  field: string;
}

type ProseEntry = string | { text: string; line?: number; field?: string };

const PROSE_RULES: [RegExp, (match: string, location: string) => string][] = [
  [
    /\b(simply|easily|seamlessly|effortlessly|please note(?:\s+that)?|allows you to|in order to|premium aesthetics|maximum performance|very easy)\b/i,
    (match, loc) => `Avoid filler or hype phrasing ("${match}")${loc}`,
  ],
  [
    /\b(?:is|are)\s+designed\s+to\b/i,
    (match, loc) =>
      `Avoid passive boilerplate ("${match}") in favor of direct behavior${loc}`,
  ],
  [
    /\b(?:will|would)\b/i,
    (match, loc) =>
      `Avoid "${match}"${loc}; check if present simple applies (use 'will' only for delayed/async outcomes)`,
  ],
  [
    /(?<![.\w])(?:e\.g\.|i\.e\.|etc\.)(?![\w.])/i,
    (match, loc) =>
      `Avoid Latin abbreviation "${match}"${loc} (use "for example", "that is", or omit)`,
  ],
  [
    /\\(?:ge|le)q?\b/,
    (match, loc) =>
      `Replace raw LaTeX comparison "${match}" with plain ASCII (>=, <=, or words)${loc}`,
  ],
  [
    /\b(?:grey|colours?|behaviours?|customis(?:es?|ed|ing)|utilis(?:es?|ed|ing)|initialis(?:es?|ed|ing))\b/i,
    (match, loc) => `Use US English spelling instead of "${match}"${loc}`,
  ],
];

const CONTRACTION_PAIRS = [
  ["is not", "isn't", /\bis\s+not\b/i, /\bisn't\b/i],
  ["do not", "don't", /\bdo\s+not\b/i, /\bdon't\b/i],
  ["does not", "doesn't", /\bdoes\s+not\b/i, /\bdoesn't\b/i],
  ["cannot", "can't", /\bcan(?:\s+not|not)\b/i, /\bcan't\b/i],
  ["will not", "won't", /\bwill\s+not\b/i, /\bwon't\b/i],
  ["are not", "aren't", /\bare\s+not\b/i, /\baren't\b/i],
] as const;

const STEP_HEADING = /^Step\s+\d+\s*:/i;
const BAD_STEP_START =
  /^Step\s+\d+\s*:\s*(?:Setup|Installation|Configuration|Initialization|(?!(?:bring|ring|sing|swing|cling|fling|sling|spring|sting|string|wring)\b)[A-Za-z]+ing)\b/i;

export function stripCodeAndUrls(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/https?:\/\/\S+/gi, " ");
}

function stripQuotedSpans(text: string) {
  return text.replace(/"[^"\n]*"/g, " ").replace(/(^|[\s(])'[^'\n]*'/g, "$1 ");
}

function formatLocation(where: string | number | undefined) {
  if (typeof where === "number") return ` at line ${where}`;
  if (typeof where === "string" && where.length > 0) return ` in ${where}`;
  return "";
}

function entryLabel(entry: ProseEntry, index: number) {
  if (typeof entry === "string") return `entry ${index + 1}`;
  if (typeof entry.line === "number") return `line ${entry.line}`;
  if (typeof entry.field === "string") return entry.field;
  return `entry ${index + 1}`;
}

export function auditHeadings(
  file: string,
  title: string,
  headings: Heading[],
  report: Report,
) {
  const normalizedTitle = title.trim().toLowerCase();
  for (const { depth, text, line } of headings) {
    const trimmed = text.trim();
    if (depth === 1) {
      const repeats =
        normalizedTitle.length > 0 && trimmed.toLowerCase() === normalizedTitle;
      report(
        "WARN",
        file,
        repeats
          ? `Duplicate H1 heading "${trimmed}" repeats frontmatter title at line ${line}`
          : `Avoid H1 heading "${trimmed}" below frontmatter title at line ${line}`,
      );
    }
    if (/[:.]$/.test(trimmed)) {
      report(
        "WARN",
        file,
        `Heading ends with ":" or "." at line ${line}: "${trimmed}"`,
      );
    }
    if (
      STEP_HEADING.test(trimmed) &&
      (BAD_STEP_START.test(trimmed) || /^Step\s+\d+\s*:\s*$/i.test(trimmed))
    ) {
      report(
        "WARN",
        file,
        `Non-parallel Step heading (use base imperative verb) at line ${line}: "${trimmed}"`,
      );
    }
  }
}

export function auditProseSegment(
  file: string,
  text: string,
  where: string | number | undefined,
  report: Report,
) {
  const cleaned = stripCodeAndUrls(text);
  const loc = formatLocation(where);
  for (const [pattern, message] of PROSE_RULES) {
    const match = pattern.exec(cleaned);
    if (match) report("WARN", file, message(match[0], loc));
  }
  const personMatch = /\b(?:let's|our|we)\b/i.exec(stripQuotedSpans(cleaned));
  if (personMatch) {
    report(
      "WARN",
      file,
      `Avoid first-person "${personMatch[0]}" in prose${loc}`,
    );
  }
  if (file.includes("/components/") || file.includes("/guides/")) {
    const clickMatch = /(?<!-)\bclick(?:s|ed|ing)?\b/i.exec(cleaned);
    if (clickMatch) {
      report(
        "WARN",
        file,
        `Use input-neutral verb ("select", "activate", or "tap" for touch) instead of "${clickMatch[0]}"${loc}`,
      );
    }
  }
}

function findFirstMatch(entries: ProseEntry[], rxIndex: 2 | 3) {
  for (const [index, entry] of entries.entries()) {
    const text = typeof entry === "string" ? entry : entry.text;
    const cleaned = stripQuotedSpans(stripCodeAndUrls(text));
    for (const pair of CONTRACTION_PAIRS) {
      const match = pair[rxIndex].exec(cleaned);
      if (match) return { label: match[0], where: entryLabel(entry, index) };
    }
  }
  return null;
}

export function auditContractionConsistency(
  file: string,
  entries: ProseEntry | ProseEntry[],
  report: Report,
) {
  const items = Array.isArray(entries) ? entries : [entries];
  const fullHit = findFirstMatch(items, 2);
  const shortHit = findFirstMatch(items, 3);
  if (fullHit && shortHit) {
    report(
      "WARN",
      file,
      `Mixed contractions ("${fullHit.label}" at ${fullHit.where} and "${shortHit.label}" at ${shortHit.where})`,
    );
  }
}

export function auditMdxProse(file: string, extracted: Prose, report: Report) {
  auditHeadings(file, extracted.title, extracted.headings, report);
  for (const { line, text } of extracted.segments) {
    auditProseSegment(file, text, line, report);
    const cleaned = stripQuotedSpans(stripCodeAndUrls(text));
    for (const pair of CONTRACTION_PAIRS) {
      const match = pair[3].exec(cleaned);
      if (match)
        report(
          "WARN",
          file,
          `Avoid contraction "${match[0]}" in technical docs at line ${line}`,
        );
    }
  }
}

export function auditDictionaryProse(
  file: string,
  entries: DictionaryEntry[],
  report: Report,
) {
  auditContractionConsistency(file, entries, report);
  for (const { field, text } of entries) {
    auditProseSegment(file, text, field, report);
  }
}
