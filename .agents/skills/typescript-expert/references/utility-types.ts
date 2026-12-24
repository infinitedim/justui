/**
 * Reference types for checked project contracts. Prefer the standard library
 * or the existing project abstraction when it already expresses the contract.
 */

type Callable = (...args: never[]) => unknown;

// A brand represents a checked invariant. It neither validates nor transforms a value.
export type Brand<K, T> = K & { readonly __brand: T };
export type UserId = Brand<string, "UserId">;
export type Email = Brand<string, "Email">;
export type UUID = Brand<string, "UUID">;
export type Timestamp = Brand<number, "Timestamp">;
export type PositiveNumber = Brand<number, "PositiveNumber">;

// Match the project's established result discriminant at each boundary.
export type Result<T, E = Error> =
  { success: true; data: T } | { success: false; error: E };

export const ok = <T>(data: T): Result<T, never> => ({ success: true, data });
export const err = <E>(error: E): Result<never, E> => ({
  success: false,
  error,
});

export type Option<T> = Some<T> | None;
export type Some<T> = { type: "some"; value: T };
export type None = { type: "none" };
export const some = <T>(value: T): Some<T> => ({ type: "some", value });
export const none: None = { type: "none" };

// Plain data shapes and arrays are the intended inputs. Leave call signatures intact.
export type DeepReadonly<T> = T extends Callable
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export type DeepPartial<T> = T extends Callable
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

export type DeepRequired<T> = T extends Callable
  ? T
  : T extends object
    ? { [K in keyof T]-?: DeepRequired<Required<T>[K]> }
    : T;

export type DeepMutable<T> = T extends Callable
  ? T
  : T extends object
    ? { -readonly [K in keyof T]: DeepMutable<T[K]> }
    : T;

// Match the entire property type. Optional properties are read as possibly undefined.
export type KeysOfType<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T];

export type PickByType<T, V> = Pick<T, KeysOfType<T, V>>;
export type OmitByType<T, V> = Omit<T, KeysOfType<T, V>>;
export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredBy<T, K extends keyof T> = Omit<T, K> &
  Required<Pick<T, K>>;
export type ReadonlyBy<T, K extends keyof T> = Omit<T, K> &
  Readonly<Pick<T, K>>;
export type Merge<T, U> = Omit<T, keyof U> & U;

export type ElementOf<T> = T extends readonly (infer E)[] ? E : never;

// Use small non-negative integer literals. A dynamic number yields an array.
export type Tuple<T, N extends number> = N extends number
  ? number extends N
    ? T[]
    : `${N}` extends `-${string}`
      ? never
      : `${N}` extends `${bigint}`
        ? TupleOf<T, N, []>
        : never
  : never;

type TupleOf<T, N extends number, R extends unknown[]> = R["length"] extends N
  ? R
  : TupleOf<T, N, [T, ...R]>;

export type NonEmptyArray<T> = [T, ...T[]];
export type AtLeast<T, N extends number> = [...Tuple<T, N>, ...T[]];

export type Arguments<T> = T extends (...args: infer A) => unknown ? A : never;
export type FirstArgument<T> = T extends (...args: infer A) => unknown
  ? A extends []
    ? never
    : A[0]
  : never;
export type AsyncFunction<T extends Callable> = (
  ...args: Parameters<T>
) => Promise<Awaited<ReturnType<T>>>;

export type Promisify<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => Promise<Awaited<R>>
  : never;

// These transforms are for literal strings and tuples.
export type Split<S extends string, D extends string> = string extends S
  ? string[]
  : D extends ""
    ? S extends `${infer Head}${infer Rest}`
      ? [Head, ...Split<Rest, D>]
      : []
    : S extends `${infer Head}${D}${infer Rest}`
      ? [Head, ...Split<Rest, D>]
      : [S];

export type Join<
  T extends readonly string[],
  D extends string,
> = T extends readonly []
  ? ""
  : T extends readonly [infer Head extends string]
    ? Head
    : T extends readonly [
          infer Head extends string,
          ...infer Rest extends string[],
        ]
      ? `${Head}${D}${Join<Rest, D>}`
      : string;

// Dot paths for plain records, with arrays and callables treated as leaves.
// Five segments keep traversal bounded for recursive input types.
type PathDepth = 0 | 1 | 2 | 3 | 4 | 5;
type PreviousDepth = [0, 0, 1, 2, 3, 4];

export type PathOf<
  T,
  K extends keyof T = keyof T,
  D extends PathDepth = 5,
> = D extends 0
  ? never
  : T extends readonly unknown[] | Callable
    ? never
    : K extends string
      ? K | NestedPath<NonNullable<T[K]>, K, PreviousDepth[D]>
      : never;

type NestedPath<
  T,
  Prefix extends string,
  D extends PathDepth,
> = T extends object ? `${Prefix}.${PathOf<T, keyof T, D>}` : never;

// Union ordering is a checker detail. Use an explicit tuple for meaningful order.
export type UnionLast<T> =
  UnionToIntersection<T extends unknown ? () => T : never> extends () => infer R
    ? R
    : never;

export type UnionToIntersection<U> = (
  U extends unknown ? (value: U) => void : never
) extends (value: infer I) => void
  ? I
  : never;

export type UnionToTuple<T, L = UnionLast<T>> = [T] extends [never]
  ? []
  : [...UnionToTuple<Exclude<T, L>>, L];

export type AssertEqual<T, U> =
  (<V>() => V extends T ? 1 : 2) extends <V>() => V extends U ? 1 : 2
    ? true
    : false;
export type IsNever<T> = [T] extends [never] ? true : false;
export type IsAny<T> = 0 extends 1 & T ? true : false;
export type IsUnknown<T> =
  IsAny<T> extends true ? false : unknown extends T ? true : false;

export type JsonPrimitive = string | number | boolean | null;
export type JsonArray = JsonValue[];
export type JsonObject = { [key: string]: JsonValue };
export type JsonValue = JsonPrimitive | JsonArray | JsonObject;

type JsonOmitted = undefined | symbol | Callable;
type JsonKey = string | number;
type SimplifyObject<T> = { [K in keyof T]: T[K] } & {};
type UnwrapToJson<T> = T extends Date
  ? T
  : T extends { toJSON(): infer R }
    ? UnwrapToJson<R>
    : T;

type JsonObjectProjection<T> = SimplifyObject<
  {
    [
      K in keyof T as K extends JsonKey
        ? [Exclude<UnwrapToJson<T[K]>, JsonOmitted>] extends [never]
          ? never
          : string extends K
            ? K
            : number extends K
              ? K
              : [Extract<UnwrapToJson<T[K]>, JsonOmitted>] extends [never]
                ? K
                : never
        : never
    ]: Jsonify<Exclude<UnwrapToJson<T[K]>, JsonOmitted>>;
  } & {
    [
      K in keyof T as K extends JsonKey
        ? string extends K
          ? never
          : number extends K
            ? never
            : [Exclude<UnwrapToJson<T[K]>, JsonOmitted>] extends [never]
              ? never
              : [Extract<UnwrapToJson<T[K]>, JsonOmitted>] extends [never]
                ? never
                : K
        : never
    ]?: Jsonify<Exclude<UnwrapToJson<T[K]>, JsonOmitted>>;
  }
>;

type JsonArrayUnwrapped<U> = U extends JsonOmitted ? null : Jsonify<U>;
type JsonArrayItem<T> = JsonArrayUnwrapped<UnwrapToJson<T>>;

/**
 * Static projection for finite, acyclic DTOs under ordinary JSON serialization.
 * This model ignores custom replacers, property descriptors, runtime exceptions,
 * and non-finite numbers. Validate actual serialization at the runtime boundary.
 */
export type Jsonify<T> = [IsAny<T>] extends [true]
  ? JsonValue
  : AssertEqual<T, JsonValue> extends true
    ? JsonValue
    : AssertEqual<T, JsonObject> extends true
      ? JsonObject
      : AssertEqual<T, JsonArray> extends true
        ? JsonArray
        : T extends JsonPrimitive
          ? T
          : T extends JsonOmitted | bigint
            ? never
            : T extends Date
              ? string | null
              : T extends { toJSON(): infer R }
                ? Jsonify<R>
                : T extends readonly unknown[]
                  ? { [K in keyof T]: JsonArrayItem<T[K]> }
                  : T extends object
                    ? JsonObjectProjection<T>
                    : never;

export function assertNever(value: never, message?: string): never {
  throw new Error(message ?? `Unexpected value: ${value}`);
}

// Use assertNever when unexpected runtime input must cause a failure.
export function exhaustiveCheck(_value: never): void {}
