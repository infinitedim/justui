# TypeScript quick reference

Use the installed compiler and the configuration for the package that owns the
file. Start with these patterns when they fit the contract already in use.

## Infer precisely and validate a shape

Use `satisfies` (TypeScript 4.9+) to check required keys and value compatibility
while retaining useful inference. Combine it with `as const` when the exact
literal values and readonly properties are part of the type you need.

```ts
type Status = "draft" | "published";

const statusLabels = {
  draft: "Draft",
  published: "Published",
} as const satisfies Record<Status, string>;
```

Use an annotation when callers should see a wider type. Derive related unions
or argument tuples from the source of truth with indexed access, `keyof`,
`Parameters`, `ReturnType`, or `Awaited`. Keep a generic when it describes a
relationship that the caller needs to retain.

## Distinguish absence from undefined

Under `exactOptionalPropertyTypes`, `cursor?: string` accepts an omitted field.
Write `cursor?: string | undefined` only if callers may explicitly set it to
`undefined`. Reads of either optional field still need narrowing.

```ts
interface Options {
  cursor?: string;
}

function readCursor(options: Options): string {
  return options.cursor ?? "start";
}

function firstItem<T>(items: readonly T[]): T | undefined {
  return items[0];
}
```

`noUncheckedIndexedAccess` keeps unchecked index reads honest. Use a guard or
an abstraction that encodes the known bound, such as a nonempty tuple.
Use `??` for a fallback when `0`, `false`, or the empty string are valid values.

## Narrow a discriminated union

Use a literal tag that reflects the runtime shape. Construct the result with an
existing project helper. Type inference can show successful narrowing, while
runtime tests should exercise each meaningful outcome.

```ts
type Lookup =
  | { status: "found"; label: string }
  | { status: "missing"; key: string };

function display(result: Lookup): string {
  switch (result.status) {
    case "found":
      return result.label;
    case "missing":
      return "Missing: " + result.key;
    default: {
      const exhaustive: never = result;
      throw new Error("Unexpected lookup result: " + exhaustive);
    }
  }
}
```

For external data, start from `unknown` and establish the runtime shape before
treating it as `Lookup`. Reuse the project's parser or schema. An opaque brand
can distinguish two strings after the boundary verifies their domain rules.
Its type alias carries no runtime behavior.

## Keep utility types within their domain

[Compiled examples](../test/type-contracts.ts) exercise
[the reference utilities](utility-types.ts) against their supported inputs.

- `DeepReadonly` and related mapped types describe plain data and preserve
  callables. They provide compile-time views. Use an actual immutable design
  for objects with methods or internal mutable state.
- `PathOf` enumerates dot paths for plain records. Optional nested objects
  contribute their paths, arrays and callables are leaves, and the default
  depth is five segments. Narrow actual optional values before traversing
  them. Use explicit keys for dictionary types or keys that contain dots.
- `Jsonify` projects finite, acyclic data under ordinary JSON serialization.
  Object fields containing unsupported `undefined`, symbol values, or
  functions can be omitted, while those values become `null` in arrays.
  `bigint` requires an explicit conversion or produces a serialization
  error. Actual serialization also depends on runtime values, cycles,
  property descriptors, and custom hooks.
- `Tuple` is suited to small non-negative integer literals. Use direct tuples
  when the shape is known, or direct arrays when the length is dynamic.
  Use an explicit ordered data source when order matters.

For JustUI docs, reuse the project's `Result` type, route helpers, and validators.
The standalone example `Result` here preserves its own established
`success/data` shape.

## Verify with the intended project and host

[Strict starter config](tsconfig-strict.json) targets a bundler that owns emit.
Copy or extend it only for a matching host. Set `lib` and `types` for the actual
runtime and framework. For package declarations, choose an emit configuration
and test from a consumer. For Node running emitted modules, use the Node-aware
module mode appropriate to the supported versions and verify import paths using
the runtime.

A TypeScript alias can make an import type-check while leaving its source
specifier intact. Confirm how the bundler or runtime resolves that specifier.
Use `import type` when a dependency is only needed at compile time. For a
module that must run initialization, keep an explicit runtime import.

To check these reference fixtures from a JustUI checkout, run the installed
compiler from the repo root.

```sh
node apps/docs/node_modules/typescript/bin/tsc --project .agents/skills/typescript-expert/test/tsconfig.json
```

A negative `@ts-expect-error` case should target one invalid operation while
a companion positive case compiles. Runtime tests cover behavior, and type
tests cover what callers may pass and what inference they receive.
