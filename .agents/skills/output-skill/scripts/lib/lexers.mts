/**
 * Language-family lexical extractors separating comments and string literals from code.
 */

const NOT_IMPLEMENTED_THROW =
  /throw\s+new\s+Error\s*\(\s*(['"`])([^'"`\n]*)\1/iy;
const NOT_IMPLEMENTED_WORDS = /\bnot\s+implemented\b/i;
const REGEX_PREV_KEYWORDS = new Set([
  "return",
  "case",
  "throw",
  "yield",
  "await",
  "typeof",
  "delete",
  "void",
  "else",
  "do",
  "in",
  "of",
  "new",
]);

export type LexicalComment = { offset: number; body: string };
export type CStyle = "c" | "rust" | "dart";
type RegexCache = { out: Set<number>; inside: Set<number> };
type Extraction = {
  comments: LexicalComment[];
  code: string;
  rawThrows: { offset: number; excerpt: string }[];
};

function isIdentChar(ch: string) {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    (ch >= "0" && ch <= "9") ||
    ch === "_" ||
    ch === "$"
  );
}

function readQuoted(
  text: string,
  start: number,
  quote: string,
  allowMultiline: boolean,
) {
  let i = start + 1;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch === "\\") {
      i = Math.min(i + 2, text.length);
      continue;
    }
    if (ch === quote) return i + 1;
    if (!allowMultiline && ch === "\n") return i;
    i++;
  }
  return i;
}

function readTripleQuoted(
  text: string,
  start: number,
  delim: string,
  raw: boolean,
) {
  let i = start + delim.length;
  while (i < text.length) {
    if (!raw && text[i] === "\\") {
      i += 2;
      continue;
    }
    if (text.startsWith(delim, i)) return i + delim.length;
    i++;
  }
  return text.length;
}

function readRawSingleQuoted(text: string, start: number, quote: string) {
  let i = start;
  while (i < text.length) {
    if (text[i] === quote) return i + 1;
    if (text[i] === "\n") return i;
    i++;
  }
  return i;
}

function readRustRawString(text: string, start: number) {
  const match = /^r(#*)"/.exec(text.slice(start, start + 64));
  if (!match) return 0;
  const close = `"${match[1]}`;
  const end = text.indexOf(close, start + match[0].length);
  return end === -1 ? text.length : end + close.length;
}

function isRustCharLiteral(text: string, start: number) {
  if (text[start + 1] === "\\") {
    const end = text.indexOf("'", start + 2);
    return end !== -1 && end - start <= 5 ? end + 1 : 0;
  }
  return text[start + 1] !== undefined &&
    text[start + 2] === "'" &&
    text[start + 1] !== "\n"
    ? start + 3
    : 0;
}

function canStartRegex(prevSig: string, prevWord: string) {
  return (
    "(,=:[!&|?{};\n".includes(prevSig) || REGEX_PREV_KEYWORDS.has(prevWord)
  );
}

function readRegexLiteral(
  text: string,
  start: number,
  prevSig: string,
  prevWord: string,
  deadCache: RegexCache,
) {
  if (!canStartRegex(prevSig, prevWord)) return 0;
  let i = start + 1;
  let inClass = false;
  const visitedOut: number[] = [];
  const visitedIn: number[] = [];
  while (i < text.length) {
    if ((inClass ? deadCache.inside : deadCache.out).has(i)) break;
    (inClass ? visitedIn : visitedOut).push(i);
    const ch = text.charAt(i);
    if (ch === "\\") {
      const next = text[i + 1];
      if (next === undefined || next === "\n" || next === "\r") break;
      i += 2;
      continue;
    }
    if (ch === "\n") break;
    if (ch === "[" && !inClass) inClass = true;
    else if (ch === "]" && inClass) inClass = false;
    else if (ch === "/" && !inClass) return i + 1;
    i++;
  }
  for (const pos of visitedOut) deadCache.out.add(pos);
  for (const pos of visitedIn) deadCache.inside.add(pos);
  return 0;
}

function readDartString(text: string, i: number) {
  const ch = text.charAt(i);
  if (ch === "r" && (text[i + 1] === "'" || text[i + 1] === '"')) {
    const q = text.charAt(i + 1);
    if (text.startsWith(q.repeat(3), i + 1))
      return readTripleQuoted(text, i + 1, q.repeat(3), true);
    return readRawSingleQuoted(text, i + 2, q);
  }
  if ((ch === "'" || ch === '"') && text.startsWith(ch.repeat(3), i)) {
    return readTripleQuoted(text, i, ch.repeat(3), false);
  }
  if (ch === '"' || ch === "'") return readQuoted(text, i, ch, false);
  return 0;
}

function readSlashToken(
  text: string,
  i: number,
  mode: CStyle,
  prevSig: string,
  prevWord: string,
  comments: LexicalComment[],
  deadCache: RegexCache,
) {
  const next = text[i + 1];
  if (next === "/") {
    const end = text.indexOf("\n", i + 2);
    const stop = end === -1 ? text.length : end;
    comments.push({ offset: i, body: text.slice(i + 2, stop) });
    return { nextIndex: stop, chunk: " ".repeat(stop - i), prevSig, prevWord };
  }
  if (next === "*") {
    const end = text.indexOf("*/", i + 2);
    const stop = end === -1 ? text.length : end + 2;
    comments.push({
      offset: i,
      body: text.slice(i + 2, end === -1 ? text.length : end),
    });
    return {
      nextIndex: stop,
      chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
      prevSig,
      prevWord,
    };
  }
  if (mode === "c") {
    const stop = readRegexLiteral(text, i, prevSig, prevWord, deadCache);
    if (stop > 0)
      return {
        nextIndex: stop,
        chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
        prevSig: ")",
        prevWord: "",
      };
  }
  return null;
}

function readStringToken(text: string, i: number, mode: CStyle) {
  const ch = text.charAt(i);
  const next = text[i + 1];
  if (mode === "dart") {
    const dartStop = readDartString(text, i);
    if (dartStop > 0)
      return {
        nextIndex: dartStop,
        chunk: text.slice(i, dartStop).replace(/[^\n]/g, " "),
        prevSig: '"',
        prevWord: "",
      };
  }
  if (mode === "rust" && ch === "r" && (next === '"' || next === "#")) {
    const stop = readRustRawString(text, i);
    if (stop > 0)
      return {
        nextIndex: stop,
        chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
        prevSig: '"',
        prevWord: "",
      };
  }
  if (ch === '"' || ch === "`") {
    const stop = readQuoted(text, i, ch, ch === "`");
    return {
      nextIndex: stop,
      chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
      prevSig: ch,
      prevWord: "",
    };
  }
  if (ch === "'") {
    const rustEnd = mode === "rust" ? isRustCharLiteral(text, i) : 0;
    const stop =
      mode === "rust" ? rustEnd || i + 1 : readQuoted(text, i, "'", false);
    const chunk =
      mode === "rust" && !rustEnd
        ? "'"
        : text.slice(i, stop).replace(/[^\n]/g, " ");
    return { nextIndex: stop, chunk, prevSig: "'", prevWord: "" };
  }
  return null;
}

export function extractCStyle(text: string, mode: CStyle): Extraction {
  const comments: LexicalComment[] = [];
  const rawThrows = [];
  const deadCache: RegexCache = { out: new Set(), inside: new Set() };
  let code = "";
  let prevSig = "\n";
  let prevWord = "";
  for (let i = 0; i < text.length;) {
    const token =
      text[i] === "/"
        ? readSlashToken(text, i, mode, prevSig, prevWord, comments, deadCache)
        : readStringToken(text, i, mode);
    if (token) {
      code += token.chunk;
      prevSig = token.prevSig;
      prevWord = token.prevWord;
      i = token.nextIndex;
      continue;
    }
    const ch = text.charAt(i);
    if (ch === "\n") {
      deadCache.out.clear();
      deadCache.inside.clear();
    }
    if (mode !== "rust" && ch === "t" && text.startsWith("throw", i)) {
      NOT_IMPLEMENTED_THROW.lastIndex = i;
      const hit = NOT_IMPLEMENTED_THROW.exec(text);
      if (hit && NOT_IMPLEMENTED_WORDS.test(hit[2] ?? ""))
        rawThrows.push({ offset: i, excerpt: hit[0] });
    }
    if (isIdentChar(ch)) {
      prevWord = isIdentChar(text[i - 1] ?? "") ? prevWord + ch : ch;
      prevSig = ch;
    } else if (ch !== " " && ch !== "\t" && ch !== "\r") {
      prevSig = ch;
      prevWord = "";
    }
    code += ch;
    i++;
  }
  return { comments, code, rawThrows };
}

export function extractHashStyle(
  text: string,
  allowTripleQuotes: boolean,
): Extraction {
  const comments: LexicalComment[] = [];
  let code = "";
  for (let i = 0; i < text.length;) {
    const ch = text.charAt(i);
    const triplePrefix =
      allowTripleQuotes &&
      /^[rRbBfFuU]{0,2}(?:"""|''')/.exec(text.slice(i, i + 5));
    if (triplePrefix) {
      const delim = triplePrefix[0].slice(-3);
      const raw = /r/i.test(triplePrefix[0].slice(0, -3));
      const stop = readTripleQuoted(
        text,
        i + triplePrefix[0].length - 3,
        delim,
        raw,
      );
      code += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (ch === '"' || (ch === "'" && !isIdentChar(text[i - 1] ?? ""))) {
      const stop = readQuoted(text, i, ch, false);
      code += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (ch === "#") {
      const end = text.indexOf("\n", i + 1);
      const stop = end === -1 ? text.length : end;
      comments.push({ offset: i, body: text.slice(i + 1, stop) });
      code += " ".repeat(stop - i);
      i = stop;
    } else {
      code += ch;
      i++;
    }
  }
  return { comments, code, rawThrows: [] };
}

export function extractSqlStyle(text: string): Extraction {
  const comments: LexicalComment[] = [];
  let code = "";
  for (let i = 0; i < text.length;) {
    if (text[i] === "-" && text[i + 1] === "-") {
      const end = text.indexOf("\n", i + 2);
      const stop = end === -1 ? text.length : end;
      comments.push({ offset: i, body: text.slice(i + 2, stop) });
      code += " ".repeat(stop - i);
      i = stop;
    } else if (text[i] === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? text.length : end + 2;
      comments.push({
        offset: i,
        body: text.slice(i + 2, end === -1 ? text.length : end),
      });
      code += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (text[i] === "'") {
      const stop = readQuoted(text, i, "'", true);
      code += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else {
      code += text[i];
      i++;
    }
  }
  return { comments, code, rawThrows: [] };
}

export function extractHtmlComments(text: string): Extraction {
  const comments: LexicalComment[] = [];
  let code = "";
  for (let i = 0; i < text.length;) {
    if (text.startsWith("<!--", i)) {
      const end = text.indexOf("-->", i + 4);
      const stop = end === -1 ? text.length : end + 3;
      comments.push({
        offset: i,
        body: text.slice(i + 4, end === -1 ? text.length : end),
      });
      code += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else {
      code += text[i];
      i++;
    }
  }
  return { comments, code, rawThrows: [] };
}
