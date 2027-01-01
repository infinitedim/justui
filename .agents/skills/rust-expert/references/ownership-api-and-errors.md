# Ownership, API design, and errors

Use for borrow-checker failures, public contracts, invariants at boundaries, or
an error and cleanup path whose behavior matters to a caller.

## Own data at a meaningful boundary

- Trace owner, borrow, last use, and destructor before changing types. Shorten
  the borrow, take disjoint field borrows, or pass the actual field a helper
  needs. Avoid binding an entire receiver when only one field must stay
  borrowed. Check closure captures and values held across `.await`.
  [Ownership](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html)
  [Lifetime elision](https://doc.rust-lang.org/reference/lifetime-elision.html)
- Borrow slices, strings, paths, or shared values while the caller owns their
  lifetime. Accept or produce ownership when work crosses a queue, must
  survive the input, or can reuse consumed storage. Give a lifetime a name when
  it conveys a caller-visible relationship. Reach for `Cow` when a common
  borrowed path avoids real work and the occasional transform needs ownership.
  A small copy can simplify an API or shorten a critical section.
  [Cow](https://doc.rust-lang.org/std/borrow/enum.Cow.html)
- Choose `Box` for an owned dynamically sized value, recursive storage, or a
  measured representation need. Choose `Rc` for single-threaded shared
  lifetimes and `Arc` for cross-thread sharing under the relevant auto-trait
  bounds. An `Arc::clone` increments the reference count, while cloning a
  large buffer can allocate and copy its contents. Use `Weak` for a backlink
  whose owner may disappear and handle failed upgrades.
  [Box](https://doc.rust-lang.org/std/boxed/struct.Box.html)
  [Rc](https://doc.rust-lang.org/std/rc/struct.Rc.html)
  [Arc](https://doc.rust-lang.org/std/sync/struct.Arc.html)
- Use `RefCell` only when runtime borrowing fits the invariant and overlapping
  borrows are excluded or handled with `try_borrow*`. For shared mutation
  across threads use short guarded operations or an owner task. Give pinned
  types an explicit address-sensitive invariant. Offsets or independent owners
  can simplify self-referential designs.
  [RefCell](https://doc.rust-lang.org/std/cell/struct.RefCell.html)
  [Pin](https://doc.rust-lang.org/std/pin/)

## Shape an interface around what callers can rely on

| Need                               | Trade-off                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One implementation or a closed set | Prefer a concrete type or enum. Exhaustive matching makes state transitions visible. Consider `#[non_exhaustive]` when an externally consumed type must grow.                                                            |
| Compile-time substitution          | Use a generic or argument-position `impl Trait` for real polymorphism. An associated type can express output selected per implementation. Every additional public bound and blanket impl deserves a compatibility check. |
| Hidden implementation              | Use return-position `impl Trait` for one opaque concrete result per instantiation. Verify lifetime capture and auto-trait commitments through callers.                                                                   |
| Runtime substitution               | Use a dyn-compatible trait and choose borrowed or owned storage deliberately. A borrowed dyn trait only needs indirection and dispatch. A boxed dyn value adds allocation and ownership.                                 |
| An enforced state change           | Validate once at the boundary. Keep constructors and state private. Review conversions, `Deserialize`, mutable access, and reopening by path for ways callers can invalidate proof.                                      |

A distribution API can pass a verified staged artifact to installation.
Bind verification to the staged bytes, then keep that artifact immutable or
recheck after mutation. Use typed states when sequencing mistakes have real
effects. Prefer an ordinary result or local state enum when one owner
already enforces the sequence.
[Visibility](https://doc.rust-lang.org/reference/visibility-and-privacy.html)
[Dyn compatibility](https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility)
[SemVer](https://doc.rust-lang.org/cargo/reference/semver.html)

## Preserve failure and completion semantics

- Reserve `Option` for meaningful absence. Preserve `Result` for permission,
  parsing, integrity, conflict, and failed cleanup. Use typed errors where a
  caller branches. Add operation context at orchestration boundaries, retain
  the cause, and redact secret-bearing values and paths as appropriate.
  [Error](https://doc.rust-lang.org/std/error/trait.Error.html)
- Keep guard-based cleanup as fallback. Explicitly propagate fallible write,
  flush, synchronization, child exit, and other finalization results.
  `BufWriter` can lose flush errors on drop. Return from `main` with the
  project exit mapping so stack destructors run. `process::exit` bypasses
  them and aborting panic skips unwinding.
  [BufWriter](https://doc.rust-lang.org/std/io/struct.BufWriter.html)
  [Process exit](https://doc.rust-lang.org/std/process/fn.exit.html)
- Preserve the original failure when cleanup also fails. Record the committed
  state and what a caller can safely retry after interruption. Match project
  panic rules and keep user input and environmental failures recoverable.

## Verify the contract

Compile representative consumers with their intended borrowing, dispatch, and
threading. For public changes compare prior callers and use the declared
minimum compiler. Inject a write or flush failure and assert propagation,
cleanup, and final state. Measure copies or allocation only when performance
motivated the design.
