/**
 * Shared text sanitization, offset mapping, and hidden-Unicode scanning helpers.
 */

export type Severity = "FAIL" | "WARN";
export type Finding = ReturnType<typeof makeFinding>;

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function safeText(value: unknown) {
  let out = "";
  for (const ch of String(value ?? "")) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x20 && code < 0x7f) {
      out += ch;
    } else {
      out += `\\u{${code.toString(16)}}`;
    }
  }
  return out;
}

export function lineIndexOffsets(text: string) {
  const starts: [number, ...number[]] = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

export function offsetToLineCol(
  starts: readonly [number, ...number[]],
  offset: number,
) {
  let low = 0;
  let high = starts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if ((starts[mid] ?? starts[0]) <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return { line: high + 1, column: offset - (starts[high] ?? starts[0]) + 1 };
}

export function makeFinding(
  severity: Severity,
  rule: string,
  file: string,
  line: number,
  column: number,
  message: string,
  excerpt = "",
) {
  return {
    severity,
    rule,
    file: safeText(file),
    line,
    column,
    message: safeText(message),
    excerpt: safeText(excerpt.trim().slice(0, 140)),
  };
}

function isAllowedAscii(code: number) {
  return (
    (code >= 0x20 && code <= 0x7e) ||
    code === 0x09 ||
    code === 0x0a ||
    code === 0x0d
  );
}

export function scanUnicode(text: string, file: string, asciiOnly: boolean) {
  const findings = [];
  const starts = lineIndexOffsets(text);
  for (let i = 0; i < text.length;) {
    const code = text.codePointAt(i) ?? 0;
    const step = code > 0xffff ? 2 : 1;
    const isBidi =
      (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
    const isZeroWidth = code >= 0x200b && code <= 0x200d;
    const isDisplacedBom = code === 0xfeff && i > 0;
    if (isBidi || isZeroWidth || isDisplacedBom) {
      const { line, column } = offsetToLineCol(starts, i);
      const hex = code.toString(16).toUpperCase().padStart(4, "0");
      findings.push(
        makeFinding(
          "FAIL",
          "hidden-unicode",
          file,
          line,
          column,
          `Hidden Unicode U+${hex}`,
          "",
        ),
      );
    } else if (asciiOnly && !isAllowedAscii(code)) {
      const { line, column } = offsetToLineCol(starts, i);
      const hex = code.toString(16).toUpperCase().padStart(4, "0");
      findings.push(
        makeFinding(
          "FAIL",
          "non-ascii",
          file,
          line,
          column,
          `Non-ASCII or control char U+${hex}`,
          "",
        ),
      );
    }
    i += step;
  }
  return findings;
}
