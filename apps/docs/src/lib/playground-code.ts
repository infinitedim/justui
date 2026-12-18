/** Quotes a Dart string without allowing interpolation or breaking its syntax. */
export function dartString(value: string): string {
  const escaped = Array.from(value, (char) => {
    if (char === '\\' || char === "'" || char === '$') return `\\${char}`;
    if (char === '\n') return '\\n';
    if (char === '\r') return '\\r';
    if (char === '\t') return '\\t';
    const code = char.codePointAt(0) ?? 0;
    return code < 32 || (code >= 127 && code <= 159)
      ? `\\u{${code.toString(16)}}`
      : char;
  }).join('');
  return `'${escaped}'`;
}

/** User-entered labels must fit the existing Flutter bridge prop contract. */
export function isPlaygroundText(value: string): boolean {
  return (
    value.trim().length >= 1 &&
    value.length <= 40 &&
    !/[^\x20-\x7e]/.test(value)
  );
}
