import {
  assertNever,
  err,
  exhaustiveCheck,
  none,
  ok,
  some,
} from "../references/utility-types";
import type {
  Arguments,
  AssertEqual,
  AsyncFunction,
  AtLeast,
  Brand,
  DeepMutable,
  DeepPartial,
  DeepReadonly,
  DeepRequired,
  ElementOf,
  Email,
  FirstArgument,
  IsAny,
  IsNever,
  IsUnknown,
  Join,
  JsonArray,
  JsonObject,
  JsonPrimitive,
  JsonValue,
  Jsonify,
  KeysOfType,
  Merge,
  NonEmptyArray,
  None,
  OmitByType,
  Option,
  PartialBy,
  PathOf,
  PickByType,
  PositiveNumber,
  Promisify,
  ReadonlyBy,
  RequiredBy,
  Result,
  Some,
  Split,
  Timestamp,
  Tuple,
  UnionLast,
  UnionToIntersection,
  UnionToTuple,
  UserId,
  UUID,
} from "../references/utility-types";

type Expect<T extends true> = T;

export interface PaginationOptions {
  cursor?: string;
}

type Mode = "draft" | "published";
export const modeLabels = {
  draft: "Draft",
  published: "Published",
} as const satisfies Record<Mode, string>;
export type PreserveLiteral = Expect<
  AssertEqual<typeof modeLabels.draft, "Draft">
>;

// @ts-expect-error The published label is required.
export const missingMode = { draft: "Draft" } satisfies Record<Mode, string>;

export const noCursor: PaginationOptions = {};
// @ts-expect-error An optional key can be absent, but cannot hold undefined.
export const undefinedCursor: PaginationOptions = { cursor: undefined };

export type Item = Expect<
  AssertEqual<ElementOf<readonly ["one", "two"]>, "one" | "two">
>;
export type Args = Expect<
  AssertEqual<Arguments<(name: string) => number>, [name: string]>
>;
export type FirstArg = Expect<
  AssertEqual<FirstArgument<(name: string, count: number) => void>, string>
>;
export type EmptyFirstArg = Expect<
  AssertEqual<FirstArgument<() => void>, never>
>;
export type Count = Expect<AssertEqual<Tuple<string, 2>, [string, string]>>;
export type ZeroCount = Expect<AssertEqual<Tuple<string, 0>, []>>;
export type InvalidCount = Expect<AssertEqual<Tuple<string, -1 | 1.5>, never>>;
export type Fields = Expect<
  AssertEqual<KeysOfType<{ rank: number; note?: string }, number>, "rank">
>;
export type PickedFields = Expect<
  AssertEqual<
    PickByType<{ rank: number; note?: string }, number>,
    { rank: number }
  >
>;
export type OmittedFields = Expect<
  AssertEqual<
    OmitByType<{ rank: number; note?: string }, number>,
    { note?: string }
  >
>;
export type PartialField = Expect<
  AssertEqual<
    PartialBy<{ a: number; b: string }, "a">,
    Omit<{ a: number; b: string }, "a"> &
      Partial<Pick<{ a: number; b: string }, "a">>
  >
>;
export type RequiredField = Expect<
  AssertEqual<
    RequiredBy<{ a?: number; b: string }, "a">,
    Omit<{ a?: number; b: string }, "a"> &
      Required<Pick<{ a?: number; b: string }, "a">>
  >
>;
export type ReadonlyField = Expect<
  AssertEqual<
    ReadonlyBy<{ a: number; b: string }, "a">,
    Omit<{ a: number; b: string }, "a"> &
      Readonly<Pick<{ a: number; b: string }, "a">>
  >
>;
export type MergedShape = Expect<
  AssertEqual<
    Merge<{ a: number; b: string }, { b: boolean }>,
    Omit<{ a: number; b: string }, "b"> & { b: boolean }
  >
>;
export type AsyncRun = Expect<
  AssertEqual<
    AsyncFunction<(x: string) => Promise<number>>,
    (x: string) => Promise<number>
  >
>;
export type PromisifiedRun = Expect<
  AssertEqual<Promisify<(x: string) => number>, (x: string) => Promise<number>>
>;
export type SplitWords = Expect<
  AssertEqual<Split<"a.b.c", ".">, ["a", "b", "c"]>
>;
export type SplitChars = Expect<AssertEqual<Split<"ab", "">, ["a", "b"]>>;
export type JoinedWords = Expect<
  AssertEqual<Join<["a", "b", "c"], ".">, "a.b.c">
>;
export type NeverFlag = Expect<AssertEqual<IsNever<never>, true>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- The fixture verifies that IsAny detects the any type.
export type AnyFlag = Expect<AssertEqual<IsAny<any>, true>>;
export type UnknownFlag = Expect<AssertEqual<IsUnknown<unknown>, true>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- The fixture verifies that IsUnknown excludes the any type.
export type UnknownRejectsAny = Expect<AssertEqual<IsUnknown<any>, false>>;
export const nonEmptySample: NonEmptyArray<string> = ["ok"];
// @ts-expect-error A non-empty array requires at least one item.
export const emptySample: NonEmptyArray<string> = [];

export const samples: AtLeast<number, 2> = [10, 20, 30];
// @ts-expect-error Two values are required.
export const insufficientSamples: AtLeast<number, 2> = [10];

type Handler = (value: string) => number;
export type PartialCallback = Expect<
  AssertEqual<DeepPartial<{ run: Handler }>, { run?: Handler }>
>;
export type RequiredValue = Expect<
  AssertEqual<
    DeepRequired<{ label?: string | undefined }>,
    { label: string | undefined }
  >
>;
export type ReadonlyValue = Expect<
  AssertEqual<
    DeepReadonly<{ box: { size: number } }>,
    { readonly box: { readonly size: number } }
  >
>;
export type MutableValue = Expect<
  AssertEqual<
    DeepMutable<{ readonly box: { readonly size: number }; run: Handler }>,
    { box: { size: number }; run: Handler }
  >
>;

type FixtureTree = {
  child?: { leaf: string };
  list: string[];
  visit(): void;
};
export type Paths = Expect<
  AssertEqual<PathOf<FixtureTree>, "child" | "child.leaf" | "list" | "visit">
>;
export type NoArrayPaths = Expect<AssertEqual<PathOf<string[]>, never>>;
export const nestedPath: PathOf<FixtureTree> = "child.leaf";
// @ts-expect-error Array members are outside the supported path model.
export const unsupportedPath: PathOf<FixtureTree> = "list.length";

interface RecursiveTree {
  next?: RecursiveTree;
}

export const boundedPath: PathOf<RecursiveTree> = "next.next.next.next.next";
// @ts-expect-error The reference caps dot paths at five segments.
export const deepPath: PathOf<RecursiveTree> = "next.next.next.next.next.next";

type FixturePayload = {
  label: string;
  drop: undefined;
  optional: string | undefined;
  rows: readonly [string, undefined, () => void];
};
const serialized: Jsonify<FixturePayload> = {
  label: "sample",
  rows: ["row", null, null],
};
export { serialized };
export const withOptional: Jsonify<FixturePayload> = {
  ...serialized,
  optional: "present",
};
// @ts-expect-error An omitted optional property does not accept explicit undefined.
export const undefinedOptional: Jsonify<FixturePayload> = {
  ...serialized,
  optional: undefined,
};
// @ts-expect-error The projected object omits properties that are always undefined.
export const withDropped: Jsonify<FixturePayload> = {
  ...serialized,
  drop: undefined,
};
// @ts-expect-error Undefined array entries become null in the JSON projection.
export const arrayWithUndefined: Jsonify<FixturePayload> = {
  ...serialized,
  rows: ["row", undefined, null],
};
export type DateProjection = Expect<AssertEqual<Jsonify<Date>, string | null>>;
export type UnserializableBigInt = Expect<AssertEqual<Jsonify<bigint>, never>>;
export type OptionalPropertyJson = Expect<
  AssertEqual<Jsonify<{ opt?: string }>, { opt?: string }>
>;
export type DroppedOptionalFnJson = Expect<
  AssertEqual<
    Jsonify<{ fn?: () => void; drop?: undefined }>,
    Record<never, never>
  >
>;
export const omittedOptionalKey: Jsonify<{ opt?: string }> = {};
// @ts-expect-error An optional property without explicit undefined rejects undefined.
export const undefinedOptionalKey: Jsonify<{ opt?: string }> = {
  opt: undefined,
};
export type JsonObjectFixedPoint = Expect<
  AssertEqual<Jsonify<JsonObject>, JsonObject>
>;
export type JsonValueFixedPoint = Expect<
  AssertEqual<Jsonify<JsonValue>, JsonValue>
>;
export type JsonArrayFixedPoint = Expect<
  AssertEqual<Jsonify<JsonArray>, JsonArray>
>;
export type JsonNestedValue = Expect<
  AssertEqual<
    Jsonify<{ data: JsonValue; at: Date }>,
    { data: JsonValue; at: string | null }
  >
>;
export type ToJsonUndefinedOmitted = Expect<
  AssertEqual<Jsonify<{ a: { toJSON(): undefined }; b: string }>, { b: string }>
>;
export type ArrayToJsonUndefined = Expect<
  AssertEqual<Jsonify<readonly { toJSON(): undefined }[]>, readonly null[]>
>;
export type UnionArrayUndefined = Expect<
  AssertEqual<Jsonify<(string | undefined)[]>, (string | null)[]>
>;
export type UnionArrayCallable = Expect<
  AssertEqual<Jsonify<(string | (() => void))[]>, (string | null)[]>
>;
export type UnionArrayToJsonUndefined = Expect<
  AssertEqual<Jsonify<(string | { toJSON(): undefined })[]>, (string | null)[]>
>;
export type OptionalTupleElement = Expect<
  AssertEqual<Jsonify<[string, number?]>, [string, (number | null)?]>
>;
export const optionalTupleWithNull: Jsonify<[string, number?]> = ["ok", null];
export type RecordStripsUndefined = Expect<
  AssertEqual<
    Jsonify<Record<string, string | undefined>>,
    { [key: string]: string }
  >
>;
// @ts-expect-error AssertEqual rejects mismatched primitive types.
export type MismatchedExpect = Expect<AssertEqual<string, number>>;

const primitiveValue: JsonPrimitive = "ok";
const arrayValue: JsonArray = [primitiveValue, 1, false, null];
const objectValue: JsonObject = { items: arrayValue };
export const jsonValueSample: JsonValue = objectValue;

export function readOption(opt: Option<string>): string {
  switch (opt.type) {
    case "some":
      return opt.value;
    case "none":
      return "empty";
    default:
      exhaustiveCheck(opt);
      return "unreachable";
  }
}

export const someNumber: Some<number> = some(1);
export const noneValue: None = none;
// @ts-expect-error exhaustiveCheck rejects non-never inputs.
export const invalidExhaustive = (raw: string): void => exhaustiveCheck(raw);

export type UnionTail = Expect<AssertEqual<UnionLast<"x" | "y">, "y">>;
export type IntersectedUnion = Expect<
  AssertEqual<
    UnionToIntersection<{ a: string } | { b: number }>,
    { a: string } & { b: number }
  >
>;
export type TupleFromUnion = Expect<
  AssertEqual<UnionToTuple<"x" | "y">, ["x", "y"]>
>;

export function labelFor(result: Result<string>): string {
  switch (result.success) {
    case true:
      return result.data;
    case false:
      return result.error.message;
    default:
      return assertNever(result);
  }
}

export const label = labelFor(ok("active"));
export const unavailable = labelFor(err(new Error("offline")));

export function needsUserId(id: UserId): UserId {
  return id;
}

declare const emailBrand: Email;
declare const timestampBrand: Timestamp;
declare const positiveBrand: PositiveNumber;
// @ts-expect-error Distinct nominal brands are incompatible.
export const wrongBrand: Brand<string, "UUID"> = emailBrand;
export { timestampBrand, positiveBrand };

export function acceptsCheckedUuid(id: UUID): void {
  // @ts-expect-error These two opaque domain values are incompatible.
  needsUserId(id);
}
