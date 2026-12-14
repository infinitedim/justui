/**
 * Language-family lexical extractors separating comments and string literals from code.
 */

const NOT_IMPLEMENTED_THROW =
  /^throw\s+new\s+Error\s*\(\s*(['"`])([^'"`\n]*\bnot\s+implemented\b[^'"`\n]*)\1/i;

function readQuoted(text, start, quote, allowMultiline) {
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === quote) return i + 1;
    if (!allowMultiline && ch === "\n") return i;
    i++;
  }
  return i;
}

function readRustRawString(text, start) {
  const match = /^r(#*)"/.exec(text.slice(start));
  if (!match) return 0;
  const close = `"${match[1]}`;
  const end = text.indexOf(close, start + match[0].length);
  return end === -1 ? text.length : end + close.length;
}

function isRustCharLiteral(text, start) {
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

function readRegexLiteral(text, start, prevToken) {
  if (!"(,=:[!&|?{};\n".includes(prevToken)) return 0;
  let i = start + 1;
  let inClass = false;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === "\n") return 0;
    if (ch === "[" && !inClass) inClass = true;
    else if (ch === "]" && inClass) inClass = false;
    else if (ch === "/" && !inClass) return i + 1;
    i++;
  }
  return 0;
}

function stepCStyleToken(text, i, isRust, prevSig, comments, rawThrows) {
  const ch = text[i];
  const next = text[i + 1];
  if (ch === "/" && next === "/") {
    const end = text.indexOf("\n", i + 2);
    const stop = end === -1 ? text.length : end;
    comments.push({ offset: i, body: text.slice(i + 2, stop) });
    return { nextIndex: stop, chunk: " ".repeat(stop - i), prevSig };
  }
  if (ch === "/" && next === "*") {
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
    };
  }
  if (!isRust && ch === "/" && next !== "/" && next !== "*") {
    const stop = readRegexLiteral(text, i, prevSig);
    if (stop > 0)
      return {
        nextIndex: stop,
        chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
        prevSig: ")",
      };
  }
  if (isRust && ch === "r" && (next === '"' || next === "#")) {
    const stop = readRustRawString(text, i);
    if (stop > 0)
      return {
        nextIndex: stop,
        chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
        prevSig: '"',
      };
  }
  if (ch === '"' || ch === "`") {
    const stop = readQuoted(text, i, ch, ch === "`");
    return {
      nextIndex: stop,
      chunk: text.slice(i, stop).replace(/[^\n]/g, " "),
      prevSig: ch,
    };
  }
  if (ch === "'") {
    const rustEnd = isRust ? isRustCharLiteral(text, i) : 0;
    const stop = isRust ? rustEnd || i + 1 : readQuoted(text, i, "'", false);
    const chunk =
      isRust && !rustEnd ? "'" : text.slice(i, stop).replace(/[^\n]/g, " ");
    return { nextIndex: stop, chunk, prevSig: "'" };
  }
  if (!isRust && ch === "t" && text.startsWith("throw", i)) {
    const hit = NOT_IMPLEMENTED_THROW.exec(text.slice(i));
    if (hit) rawThrows.push({ offset: i, excerpt: hit[0] });
  }
  const nextPrev = ch !== " " && ch !== "\t" && ch !== "\r" ? ch : prevSig;
  return { nextIndex: i + 1, chunk: ch, prevSig: nextPrev };
}

export function extractCStyle(text, isRust) {
  const comments = [];
  const rawThrows = [];
  let code = "";
  let prevSig = "\n";
  let i = 0;
  while (i < text.length) {
    const step = stepCStyleToken(text, i, isRust, prevSig, comments, rawThrows);
    code += step.chunk;
    prevSig = step.prevSig;
    i = step.nextIndex;
  }
  return { comments, code, rawThrows };
}

export function extractHashStyle(text, allowTripleQuotes) {
  const comments = [];
  let code = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (
      allowTripleQuotes &&
      (text.startsWith('"""', i) || text.startsWith("'''", i))
    ) {
      const delim = text.slice(i, i + 3);
      const end = text.indexOf(delim, i + 3);
      const stop = end === -1 ? text.length : end + 3;
      code += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (ch === '"' || ch === "'") {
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

export function extractSqlStyle(text) {
  const comments = [];
  let code = "";
  let i = 0;
  while (i < text.length) {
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

export function extractHtmlComments(text) {
  const comments = [];
  let code = "";
  let i = 0;
  while (i < text.length) {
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
