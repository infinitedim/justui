# Runtime boundaries

Use this reference for HTTP, routes, JSON, storage, environment variables,
worker messages, native interop, and similar input or serialization boundaries.

## Decode before use

1. Identify the producer, receiver, and wire format. Decide how the caller
   should see malformed, missing, stale, or unsupported inputs. Read external
   values as `unknown` and reuse the established decoder or schema.
2. Decode once close to the boundary. Check discriminants, field types, and
   semantic constraints such as enum membership or numeric ranges. Create a
   domain value from the validated fields. Preserve unknown versions as an
   explicit unsupported case when compatibility depends on versioning.
3. Decide whether an absent field, `undefined`, and `null` mean different
   things. With `exactOptionalPropertyTypes`, writing an optional property
   as `undefined` needs an explicit type allowance. Reading the optional
   property can still yield `undefined`. Read keys under
   `noUncheckedIndexedAccess` with an existence check or the correct fallback.
4. Handle expected failures with the caller's result, response, or recovery
   mechanism. Preserve the cause for unexpected errors where the host supports
   it. Avoid broad catches that turn a failed operation into a success.
5. Keep the evidence at the receiver as well as the sender when processes,
   trust domains, or independently deployed versions meet. Review error
   payloads and debug output for sensitive values.

```ts
type RouteMode = "preview" | "live";
type DecodeResult =
  | { ok: true; mode: RouteMode }
  | { ok: false; reason: "invalid-mode" };

function decodeMode(input: unknown): DecodeResult {
  if (input === "preview" || input === "live") {
    return { ok: true, mode: input };
  }
  return { ok: false, reason: "invalid-mode" };
}
```

A declared response type, predicate or assertion supplies information to the
checker. Verify that each manual predicate actually proves its claimed shape,
including null, arrays, missing keys and any required own-property checks.
Widening a value to `unknown` before decoding makes this obligation explicit.

## Verify the wire contract

Check representative data through its actual encoding and decoding path.
JSON object properties with undefined can be omitted, array entries can
become null, and values such as bigint or cycles can require explicit encode
rules. A type-level JSON shape neither runs the serializer nor detects cycles.
Other transports, including structured clone and React server serialization,
have their own supported value sets. Verify the chosen transport.

Test a valid payload, omitted versus explicit empty values when meaningful,
one malformed kind, and one compatible older payload if the format is already
in use. Use a runtime test for this and a separate type test when the public
signature must preserve inference.

[TypeScript narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
| [TypeScript 5.5 predicates](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-5.html#inferred-type-predicates)
| [Exact optional properties](https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html)
| [JSON serialization](https://tc39.es/ecma262/multipage/structured-data.html#sec-json.stringify)
