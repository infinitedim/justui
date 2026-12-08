# Unsafe, FFI, and target-specific behavior

Use for an approved unsafe or foreign interface, a native dependency, or a
target-specific assumption. Follow project policy first. If unsafe code is
restricted, use a permitted safe interface or surface the dependency on an
approved design.

## State the proof at the boundary

- List valid pointer range and provenance, alignment, initialization,
  aliasing, lifetime, thread affinity, and cleanup invariants. Bind each
  unsafe operation to its actual preconditions, including valid zero-length
  inputs and integer size conversions where relevant. Encapsulate the proof
  in the smallest API that can prevent invalid values from safe callers.
  [Undefined behavior](https://doc.rust-lang.org/reference/behavior-considered-undefined.html)
  [Rustonomicon](https://doc.rust-lang.org/nomicon/)
- Check the native header, ABI, calling convention, field layout, and
  representation on each supported target. `repr(C)` can supply defined
  aggregate layout for its fields. Each field still needs a compatible
  representation. Match the allocator and destructor to the interface that
  created the resource. Track ownership of handles, buffers, and callbacks
  even when C signatures carry only pointers.
  [Type layout](https://doc.rust-lang.org/reference/type-layout.html)
  [FFI](https://doc.rust-lang.org/nomicon/ffi.html)
- Specify which thread may run callbacks and how unregistering ensures
  there are no callbacks still in flight before freeing state. Choose an
  ABI consistent with unwind behavior and verify error translation and
  cleanup on both sides. `catch_unwind` covers applicable unwinding Rust
  panics and cannot catch a panic that aborts.
  [Unwinding across FFI](https://doc.rust-lang.org/nomicon/ffi.html#ffi-and-unwinding)
  [catch_unwind](https://doc.rust-lang.org/std/panic/fn.catch_unwind.html)
- `unsafe extern` syntax stabilized in 1.82 and is required in edition
  2024. Edition 2024 also marks process-global `set_var` and `remove_var`
  calls unsafe. Prefer explicit configuration and `Command::env` for
  child-only settings. Older syntax retains the underlying safety and ABI
  obligations.
  [Unsafe extern blocks](https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-extern.html)
  [Newly unsafe functions](https://doc.rust-lang.org/edition-guide/rust-2024/newly-unsafe-functions.html)

## Characterize the target

- Record host and target triples, enabled features, relevant target cfg,
  pointer width, native library and linker selection, and minimum runtime OS
  or libc. Build scripts and proc macros run on the host. Confirm any
  cross-linked binary's runtime behavior on the supported target and report
  where execution evidence is missing.
  [Platform support](https://doc.rust-lang.org/rustc/platform-support.html)
  [Cargo build scripts](https://doc.rust-lang.org/cargo/reference/build-scripts.html)
- Start with native-safe scalar code before introducing intrinsics. Check
  architecture availability and the exact `#[target_feature]` and runtime
  detection contract. Use a compatible fallback when accelerated features
  are optional. Review `std::arch` method floors and target restrictions,
  and verify the stability of portable SIMD before relying on it. Avoid
  building a generally distributed binary for the build machine's CPU unless
  the deployment contract calls for that exact baseline.
  [Architecture intrinsics](https://doc.rust-lang.org/std/arch/)
  [Codegen attributes](https://doc.rust-lang.org/reference/attributes/codegen.html#the-target_feature-attribute)
  [Portable SIMD](https://doc.rust-lang.org/std/simd/)

## Verify the interface and the artifact

Compile and link for each affected configuration. Use target-native tests
for the supported ABI, callback teardown, representable boundary values,
cleanup, and fallback dispatch. Use existing project-approved sanitizer and
Miri checks where applicable. Miri provides execution-specific evidence for
modeled Rust behavior, with limited external API coverage. Report the
tested configuration and inspection limits.
[Miri](https://github.com/rust-lang/miri)
