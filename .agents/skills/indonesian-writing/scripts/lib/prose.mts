import type {
  Prose,
  Report,
} from "../../../english-writing/scripts/lib/mdx-types.mts";

const rules = [
  [
    /\btidak\s+ada\s+hasil\s+ditemukan\b/i,
    'Use the shorter "Tidak ada hasil" when the search returned nothing',
  ],
  [
    /\bdi[ -]?install\b/i,
    'Use "diinstal" for installation, or name the action with "tambahkan"',
  ],
] as const;

export function auditProse(
  file: string,
  text: string,
  location: string | number,
  report: Report,
) {
  const prose = text
    .replace(/(`+)[^\n]*?\1/g, " ")
    .replace(/(?:https?:\/\/|www\.)[^\s<>]+/gi, " ")
    .replace(/\{\w+\}/g, " ");
  for (const [pattern, message] of rules) {
    const match = pattern.exec(prose);
    if (match)
      report("WARN", file, `${message} ("${match[0]}") at ${location}`);
  }
}

const normalizeHeading = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

export function auditPageProse(
  file: string,
  { title, headings, segments }: Prose,
  report: Report,
) {
  const headingTitle = normalizeHeading(title ?? "");
  for (const { depth, text, line } of headings) {
    if (
      depth === 1 &&
      headingTitle &&
      normalizeHeading(text) === headingTitle
    ) {
      report(
        "WARN",
        file,
        `Duplicate H1 heading repeats frontmatter title at line ${line}`,
      );
    }
  }
  for (const { line, text } of segments) auditProse(file, text, line, report);
}
