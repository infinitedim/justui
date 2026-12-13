# Modern Rust and Cargo

Use for compiler errors tied to versions, edition-sensitive refactors, dependency
and feature changes, or a build that behaves differently from CI.

## Establish the actual build

- Read the package and workspace manifests, inherited edition and
  `rust-version`, toolchain and Cargo config, lockfile, and relevant CI job.
  Check `rustc -Vv` and `cargo -V` in the working directory. Rustup
  overrides can select a different toolchain from the project file. The
  declared minimum, installed compiler, and CI toolchain answer different
  questions. [Rustup overrides](https://rust-lang.github.io/rustup/overrides.html)
  [Cargo MSRV](https://doc.rust-lang.org/cargo/reference/rust-version.html)
- Record package, host, target, profile, and feature selection. Native
  toolchains, build scripts, proc macros, and optional dependency backends can
  make cross and native builds differ. Check crate source or versioned rustdoc
  for feature gates, target cfg, and stabilization of the specific method.
  [Cargo features](https://doc.rust-lang.org/cargo/reference/features.html)
  [Target support](https://doc.rust-lang.org/rustc/platform-support.html)
- Choose the smallest compatible feature or dependency surface. Existing
  MSRV, edition, toolchain, features, permissions, and lockfile govern the fix.
  Assess any proposed change to those inputs separately.

## Version-sensitive choices

Version floors apply to the stated operation. Check individual methods,
const contexts, editions, and target prerequisites before adopting them.

| Use                            | Stable floor and decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rust 2024                      | 1.85. Edition is per package. Check drop order around `if let` and block-tail temporaries. Give guards explicit lexical scopes where lifetime changes affect behavior. [Edition guide](https://doc.rust-lang.org/edition-guide/rust-2024/temporary-if-let-scope.html) [Tail scope](https://doc.rust-lang.org/edition-guide/rust-2024/temporary-tail-expr-scope.html)                                                                                                                                                                                                                             |
| Return-position `impl Trait`   | 1.26. Free and inherent opaque returns in Rust 2024 automatically capture all in-scope generics. Earlier free/inherent syntax implicitly captures lifetimes mentioned in bounds. Trait and async contexts have their own capture rules. Prefer a named type when it represents the contract clearly. [Capture rules](https://doc.rust-lang.org/edition-guide/rust-2024/rpit-lifetime-capture.html)                                                                                                                                                                                               |
| Precise capture `use<...>`     | 1.82 for non-trait RPIT and 1.87 in trait declarations. Check required type/const parameters, lifetimes used in bounds, and trait parameters including `Self`. Name arguments written as argument-position `impl Trait` when the capture list requires their generics. Test the intended caller borrow and use a named return type for older compilers. [Impl Trait reference](https://doc.rust-lang.org/reference/types/impl-trait.html#capturing) [Rust 1.87](https://blog.rust-lang.org/2025/05/15/Rust-1.87.0/)                                                                              |
| Generic associated types       | 1.65. Use for a varying type family such as lending items. An ordinary associated type or concrete result often covers the contract. Check dyn compatibility before committing to erased dispatch. [GAT stabilization](https://blog.rust-lang.org/2022/10/28/gats-stabilization/) [Dyn compatibility](https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility)                                                                                                                                                                                                                   |
| Async traits and closures      | Native async trait methods and RPITIT arrived in 1.75. Async closures arrived in 1.85. Async syntax requires edition 2018 or later. State future `Send` and dispatch guarantees explicitly. Older designs can use a named associated future, an erased future, or a synchronous API as appropriate. [Async in traits](https://blog.rust-lang.org/2023/12/21/async-fn-rpit-in-traits/) [Rust 1.85](https://blog.rust-lang.org/2025/02/20/Rust-1.85.0/)                                                                                                                                            |
| Trait object upcasting         | 1.86. Coerce to a declared supertrait. Check method-level dyn rules and test the pointer form the consumer uses. An explicit accessor or adapter supports older compilers. [Rust 1.86](https://blog.rust-lang.org/2025/04/03/Rust-1.86.0/#trait-upcasting)                                                                                                                                                                                                                                                                                                                                       |
| Let chains and const generics  | Let chains require 1.88 and edition 2024. Use nested branches or match on older configurations. Minimal const generics arrived in 1.51. Check operation-level const support, particularly arithmetic involving generic const parameters. Prefer checked runtime arithmetic where shape is dynamic. [Rust 1.88](https://blog.rust-lang.org/2025/06/26/Rust-1.88.0/) [Rust 1.51](https://blog.rust-lang.org/2021/03/25/Rust-1.51.0/) [Const evaluation](https://doc.rust-lang.org/reference/const_eval.html)                                                                                       |
| Standard library replacements  | `ExitCode` 1.61, `IsTerminal` and `OnceLock` 1.70, `LazyLock` 1.80, file locks 1.89. Compare initializer poisoning, fallible initialization, TTY behavior, and filesystem-specific lock semantics before replacing dependencies. [ExitCode](https://doc.rust-lang.org/std/process/struct.ExitCode.html) [IsTerminal](https://doc.rust-lang.org/std/io/trait.IsTerminal.html) [OnceLock](https://doc.rust-lang.org/std/sync/struct.OnceLock.html) [LazyLock](https://doc.rust-lang.org/std/sync/struct.LazyLock.html) [File locks](https://doc.rust-lang.org/std/fs/struct.File.html#method.lock) |
| Newer allocator and guard APIs | 1.100 stabilized `Allocator` and selected `Box` and `Vec` methods, general `!`, and `DropGuard`. Check each API's status. An existing allocation strategy, `Infallible`, or an owned RAII guard can retain the earlier floor. [Rust 1.100](https://blog.rust-lang.org/2026/11/12/Rust-1.100.0/)                                                                                                                                                                                                                                                                                                  |

## Inspect resolution and verify the consumer

- In a virtual workspace read the explicit resolver declaration. Cargo 1.84
  introduced MSRV-aware fallback and resolver 3. Edition 2024 implies resolver
  3 when Cargo infers it from a package. The fallback prefers compatible
  versions and may choose an incompatible one if constraints require it.
  [Cargo resolver](https://doc.rust-lang.org/cargo/reference/resolver.html#rust-version)
  [Edition guide](https://doc.rust-lang.org/edition-guide/rust-2024/cargo-resolver.html)
- Inspect the resolved graph with `cargo metadata --locked --format-version 1`.
  Apply the actual feature selection and `--filter-platform` when relevant.
  Use `cargo tree -e features -i <dependency>` to explain who enabled a feature.
  Note additive feature unification and resolver 2 separation for inactive
  target edges, host build dependencies, and inactive dev dependencies.
  `--locked` permits network access. Treat build scripts and proc macros as
  code executed on the host. [Metadata](https://doc.rust-lang.org/cargo/commands/cargo-metadata.html)
  [Feature resolver](https://doc.rust-lang.org/cargo/reference/resolver.html#feature-resolver-version-2)
  [Build scripts](https://doc.rust-lang.org/cargo/reference/build-scripts.html)
- Run the project's scoped checks with supported shipping, default, and minimal
  configurations as applicable. A combined feature check can hide missing
  individual feature gates. Check any changed public API from a consumer using
  the actual MSRV. Test capture with a live opaque return while mutating or
  dropping the input when independence is promised. Use native target evidence
  for runtime behavior. [Cargo features](https://doc.rust-lang.org/cargo/reference/features.html)
  [SemVer guidance](https://doc.rust-lang.org/cargo/reference/semver.html)
