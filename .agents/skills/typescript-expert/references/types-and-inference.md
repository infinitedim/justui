# Types and inference

Use this reference for public signatures, literal inference, overloads,
discriminated unions, and conditional types. Check examples with
[verification](verification.md).

## Model what the caller needs

1. Start from two valid calls and one call the API should reject. Identify
   which argument determines the result, and which values must travel together.
2. Use a concrete type for a fixed contract, a generic where it relates
   inputs or outputs, and a discriminated union for correlated variant data.
   Prefer a shared existing contract over re-deriving a similar shape at each
   call site.
3. Keep annotations at public boundaries where they express a contract or
   stabilize emitted declarations. Let local types follow from values.
4. Check inference from the public signature in a consumer fixture. When
   narrowing depends on a property, keep the discriminant and variant fields
   together until after the check.

## Control literal inference deliberately

- A type annotation selects the type exposed to consumers. `satisfies`
  checks an expression against a target while preserving a useful inferred
  type. The target can contextually influence inference. An omitted optional
  key is still absent in the inferred type. Use `as const` when the literal
  values and readonly inference are part of the contract. Runtime mutability
  remains governed by the actual JavaScript operations.
- A `const` type parameter (5.0) helps capture inline literal inputs. A
  readonly constraint accepts the readonly tuple the compiler may infer. A
  previously widened variable retains its wider type when supplied later.
- `NoInfer` (5.4) blocks an argument from contributing inference candidates.
  Use it when one argument defines a domain and another must belong to it.

```ts
function pickDefault<const Options extends readonly string[]>(
  options: Options,
  fallback: NoInfer<Options[number]>,
): Options[number] {
  return options.find((option) => option === fallback) ?? fallback;
}

const selected = pickDefault(["small", "large"], "small");
// @ts-expect-error The fallback must be drawn from the supplied options.
pickDefault(["small", "large"], "medium");
```

## Types that scale

- Use a distributive conditional (`T extends U ? X : Y`) when each union
  member should be considered separately. Compare the whole union with
  `[T] extends [U]` when one result should apply to the union. Check
  `never`, `unknown`, optional members, and widened inputs when they are valid
  domain values.
- Prefer existing built-in types and a small mapping over deeply composed
  utility layers. Large unions, mapped types, and recursion can multiply
  instantiations depending on their structure. Measure expensive cases with
  [diagnostics](diagnostics-and-performance.md).
- Use an interface, alias or named intermediate type when it gives clear
  public structure or keeps a complex relation reusable. Use declaration
  merging only where the API is meant to be augmented.
- A brand can represent validation or construction provenance within a
  program. Create the brand at the [runtime boundary](runtime-boundaries.md)
  that established its invariant.

[TypeScript 4.9 satisfies](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)
| [TypeScript 5.0 const type parameters](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#const-type-parameters)
| [NoInfer and utility types](https://www.typescriptlang.org/docs/handbook/utility-types.html#noinfertype)
| [Conditional types](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html)
