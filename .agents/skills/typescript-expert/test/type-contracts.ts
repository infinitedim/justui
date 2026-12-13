import { assertNever, err, ok } from '../references/utility-types';
import type {
  Arguments,
  AssertEqual,
  AsyncFunction,
  AtLeast,
  DeepMutable,
  DeepPartial,
  DeepReadonly,
  DeepRequired,
  ElementOf,
  FirstArgument,
  IsAny,
  IsNever,
  IsUnknown,
  Join,
  Jsonify,
  KeysOfType,
  Merge,
  NonEmptyArray,
  OmitByType,
  PartialBy,
  PathOf,
  PickByType,
  Promisify,
  ReadonlyBy,
  RequiredBy,
  Result,
  Split,
  Tuple,
  UserId,
  UUID,
} from '../references/utility-types';

type Expect<T extends true> = T;

export interface PaginationOptions {
  cursor?: string;
}

type Mode = 'draft' | 'published';
export const modeLabels = {
  draft: 'Draft',
  published: 'Published',
} as const satisfies Record<Mode, string>;
type PreserveLiteral = Expect<AssertEqual<typeof modeLabels.draft, 'Draft'>>;

// @ts-expect-error The published label is required.
export const missingMode = { draft: 'Draft' } satisfies Record<Mode, string>;

export const noCursor: PaginationOptions = {};
// @ts-expect-error An optional key can be absent, but cannot hold undefined.
export const undefinedCursor: PaginationOptions = { cursor: undefined };

type Item = Expect<AssertEqual<ElementOf<readonly ['one', 'two']>, 'one' | 'two'>>;
type Args = Expect<AssertEqual<Arguments<(name: string) => number>, [name: string]>>;
type FirstArg = Expect<AssertEqual<FirstArgument<(name: string, count: number) => void>, string>>;
type EmptyFirstArg = Expect<AssertEqual<FirstArgument<() => void>, never>>;
type Count = Expect<AssertEqual<Tuple<string, 2>, [string, string]>>;
type ZeroCount = Expect<AssertEqual<Tuple<string, 0>, []>>;
type InvalidCount = Expect<AssertEqual<Tuple<string, -1 | 1.5>, never>>;
type Fields = Expect<AssertEqual<KeysOfType<{ rank: number; note?: string }, number>, 'rank'>>;
type PickedFields = Expect<AssertEqual<PickByType<{ rank: number; note?: string }, number>, { rank: number }>>;
type OmittedFields = Expect<AssertEqual<OmitByType<{ rank: number; note?: string }, number>, { note?: string }>>;
type PartialField = Expect<AssertEqual<PartialBy<{ a: number; b: string }, 'a'>, Omit<{ a: number; b: string }, 'a'> & Partial<Pick<{ a: number; b: string }, 'a'>>>>;
type RequiredField = Expect<AssertEqual<RequiredBy<{ a?: number; b: string }, 'a'>, Omit<{ a?: number; b: string }, 'a'> & Required<Pick<{ a?: number; b: string }, 'a'>>>>;
type ReadonlyField = Expect<AssertEqual<ReadonlyBy<{ a: number; b: string }, 'a'>, Omit<{ a: number; b: string }, 'a'> & Readonly<Pick<{ a: number; b: string }, 'a'>>>>;
type MergedShape = Expect<AssertEqual<Merge<{ a: number; b: string }, { b: boolean }>, Omit<{ a: number; b: string }, 'b'> & { b: boolean }>>;
type AsyncRun = Expect<AssertEqual<AsyncFunction<(x: string) => Promise<number>>, (x: string) => Promise<number>>>;
type PromisifiedRun = Expect<AssertEqual<Promisify<(x: string) => number>, (x: string) => Promise<number>>>;
type SplitWords = Expect<AssertEqual<Split<'a.b.c', '.'>, ['a', 'b', 'c']>>;
type SplitChars = Expect<AssertEqual<Split<'ab', ''>, ['a', 'b']>>;
type JoinedWords = Expect<AssertEqual<Join<['a', 'b', 'c'], '.'>, 'a.b.c'>>;
type NeverFlag = Expect<AssertEqual<IsNever<never>, true>>;
type AnyFlag = Expect<AssertEqual<IsAny<any>, true>>;
type UnknownFlag = Expect<AssertEqual<IsUnknown<unknown>, true>>;
type UnknownRejectsAny = Expect<AssertEqual<IsUnknown<any>, false>>;
export const nonEmptySample: NonEmptyArray<string> = ['ok'];
// @ts-expect-error A non-empty array requires at least one item.
export const emptySample: NonEmptyArray<string> = [];

export const samples: AtLeast<number, 2> = [10, 20, 30];
// @ts-expect-error Two values are required.
export const insufficientSamples: AtLeast<number, 2> = [10];

type Handler = (value: string) => number;
type PartialCallback = Expect<AssertEqual<DeepPartial<{ run: Handler }>, { run?: Handler }>>;
type RequiredValue = Expect<AssertEqual<DeepRequired<{ label?: string | undefined }>, { label: string | undefined }>>;
type ReadonlyValue = Expect<AssertEqual<DeepReadonly<{ box: { size: number } }>, { readonly box: { readonly size: number } }>>;
type MutableValue = Expect<AssertEqual<DeepMutable<{ readonly box: { readonly size: number }; run: Handler }>, { box: { size: number }; run: Handler }>>;

type FixtureTree = {
  child?: { leaf: string };
  list: string[];
  visit(): void;
};
type Paths = Expect<AssertEqual<PathOf<FixtureTree>, 'child' | 'child.leaf' | 'list' | 'visit'>>;
type NoArrayPaths = Expect<AssertEqual<PathOf<string[]>, never>>;
export const nestedPath: PathOf<FixtureTree> = 'child.leaf';
// @ts-expect-error Array members are outside the supported path model.
export const unsupportedPath: PathOf<FixtureTree> = 'list.length';

interface RecursiveTree {
  next?: RecursiveTree;
}

export const boundedPath: PathOf<RecursiveTree> = 'next.next.next.next.next';
// @ts-expect-error The reference caps dot paths at five segments.
export const deepPath: PathOf<RecursiveTree> = 'next.next.next.next.next.next';

type FixturePayload = {
  label: string;
  drop: undefined;
  optional: string | undefined;
  rows: readonly [string, undefined, () => void];
};
const serialized: Jsonify<FixturePayload> = { label: 'sample', rows: ['row', null, null] };
export { serialized };
export const withOptional: Jsonify<FixturePayload> = { ...serialized, optional: 'present' };
// @ts-expect-error An omitted optional property does not accept explicit undefined.
export const undefinedOptional: Jsonify<FixturePayload> = { ...serialized, optional: undefined };
// @ts-expect-error The projected object omits properties that are always undefined.
export const withDropped: Jsonify<FixturePayload> = { ...serialized, drop: undefined };
// @ts-expect-error Undefined array entries become null in the JSON projection.
export const arrayWithUndefined: Jsonify<FixturePayload> = { ...serialized, rows: ['row', undefined, null] };
type DateProjection = Expect<AssertEqual<Jsonify<Date>, string | null>>;
type UnserializableBigInt = Expect<AssertEqual<Jsonify<bigint>, never>>;
type OptionalPropertyJson = Expect<AssertEqual<Jsonify<{ opt?: string }>, { opt?: string }>>;
type DroppedOptionalFnJson = Expect<AssertEqual<Jsonify<{ fn?: () => void; drop?: undefined }>, {}>>;
export const omittedOptionalKey: Jsonify<{ opt?: string }> = {};
// @ts-expect-error An optional property without explicit undefined rejects undefined.
export const undefinedOptionalKey: Jsonify<{ opt?: string }> = { opt: undefined };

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

export const label = labelFor(ok('active'));
export const unavailable = labelFor(err(new Error('offline')));

export function needsUserId(id: UserId): UserId {
  return id;
}

export function acceptsCheckedUuid(id: UUID): void {
  // @ts-expect-error These two opaque domain values are incompatible.
  needsUserId(id);
}
