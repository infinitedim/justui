# Edge Cases: Valid Syntax vs Real Placeholders

A reliable completeness check must catch genuine omissions while avoiding false
positives on valid language idioms, tracked issues, and documentation quotes.

## Decision matrix

| Pattern                                                             | Context                              | Expected verdict                | Why                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------- |
| `const next = { ...props, disabled: true };`                        | JS / TS / Dart spread syntax         | `PASS`                          | Valid object/list spread attached to an expression, not a standalone omission placeholder    |
| `for i in 0..limit { ... }` / `Config { port: 8080, ..default }`    | Rust range and struct update syntax  | `PASS`                          | Double-dot `..` / `..=` operators are valid Rust syntax, distinct from `todo!()` or `// ...` |
| `def parse(x: int) -> str: ...`                                     | Python `.pyi` stub or `@overload`    | `PASS`                          | PEP 484 explicitly specifies `...` as the body syntax for type stub files and overloads      |
| `def render(items: list[str]) -> str:` with `...` body              | Concrete `.py` implementation file   | `FAIL`                          | Bare `...` expression statement in a non-stub Python function is an unimplemented body       |
| `// TODO(#418): migrate legacy preset after v2 deprecation`         | Tracked backlog marker in code       | `WARN` (`FAIL` with `--strict`) | Explicitly anchored to issue `#418`; warns by default and fails only in strict gate          |
| `// TODO: implement retry logic` or `todo!()`                       | Unticketed marker or runtime macro   | `FAIL`                          | Unanchored `TODO` or runtime panic macro leaves requested execution paths unimplemented      |
| `const msg = "Never emit // ... or for brevity in code.";`          | Quoted string literal or test/doc    | `PASS`                          | Inside string literal or inline backticks documenting or testing banned patterns             |
| `Unquoted prose: See the remaining endpoints, omitted for brevity.` | Markdown / prose outside quotes      | `FAIL`                          | Active prose deflection hiding omitted deliverables                                          |
| `\| Flag \| Meaning \|` followed by `\| ... \| ... \|`              | Markdown table outside inline code   | `FAIL`                          | Table ellipsis row replaces actual documented rows                                           |
| `[PAUSED - 2 of 4 complete. Send "continue" to resume from: a.ts]`  | Last line of Markdown, fences closed | `PASS`                          | Valid pause checkpoint with `1 <= X < Y` and concrete resume target                          |
| `[PAUSED - 4 of 3 complete...]` or pause marker inside open fence   | Malformed pause checkpoint           | `FAIL`                          | Numerator exceeds total or leaves an unclosed fenced block                                   |

## Valid multi-language idioms (must pass)

```ts
export function mergeOptions<T extends Record<string, unknown>>(
  base: T,
  ...overrides: Array<Partial<T>>
): T {
  return Object.assign({}, base, ...overrides);
}
```

```rust
#[derive(Clone, Debug, Default)]
pub struct ServerOptions {
    pub host: String,
    pub port: u16,
}

pub fn local_options(port: u16) -> ServerOptions {
    ServerOptions {
        port,
        ..ServerOptions::default()
    }
}
```

```python
from typing import Protocol, overload


class Serializer(Protocol):
    def encode(self, value: object) -> bytes: ...


@overload
def coerce_id(raw: int) -> str: ...
@overload
def coerce_id(raw: str) -> str: ...
def coerce_id(raw: int | str) -> str:
    return str(raw).strip()
```
