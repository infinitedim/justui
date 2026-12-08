---
name: rust-expert
description: >-
  Build, review, debug, and measure Rust libraries, applications, and CLI tools.
  Use for ownership and API design, toolchain and Cargo compatibility, CLI
  filesystem and distribution reliability, async cancellation, native targets,
  or reproducible performance and release artifact analysis.
---

# Rust Engineering

## Workflow

1. Read the applicable repository instructions, then identify the affected
   package, callers, supported targets, and the behavior that needs evidence.
2. Inspect the effective rustc and Cargo versions, edition, package MSRV,
   workspace resolver, lockfile, features, lints, and relevant CI. Check API
   availability on the minimum toolchain and the actual target. Use the
   project's approved configuration and dependencies.
3. Load the references for the boundaries involved. Choose the simplest
   design that preserves caller contracts. Define ownership, limits, failure,
   and cleanup at the points where data or side effects change hands.
4. Verify the affected entry points and failure paths. Use the project's
   format, lint, test, and release checks for the applicable configurations.
   Report exact commands/results and which claims need additional evidence.

## Reference routing

| Task                                                                 | Load                                                                 |
| -------------------------------------------------------------------- | -------------------------------------------------------------------- |
| MSRV, edition, language features, Cargo graph or build configuration | [Modern Rust and Cargo](references/modern-rust-and-cargo.md)         |
| Borrowing, data representation, abstractions, public APIs or errors  | [Ownership, APIs and errors](references/ownership-api-and-errors.md) |
| CLI output, file writes, recovery, paths or subprocesses             | [CLI and filesystem](references/cli-and-filesystem.md)               |
| HTTP, checksums, updates, archives or dependency governance          | [Network and distribution](references/network-and-distribution.md)   |
| Runtime selection, backpressure, async traits or cancellation        | [Async and concurrency](references/async-and-concurrency.md)         |
| Latency, memory, artifact size, build time or profiler selection     | [Performance and evidence](references/performance-and-evidence.md)   |
| Permitted unsafe code, FFI, SIMD or native target specialization     | [Unsafe, FFI and targets](references/unsafe-ffi-and-targets.md)      |

## Tools and ownership

Discover the tools supported by the current agent only when needed. Use an
available Rust Analyzer integration for symbols and diagnostics, or inspect
local source and use compiler diagnostics. Confirm dependency APIs against
resolved source or versioned docs, including feature and target gates. Cargo
and rustc establish build compatibility. rustfmt and Clippy apply repository
formatting and lint policy. A project specialist owns its domain workflow
when available. Repository rules set approval, dependency, and review policy.

For performance, characterize the build, measure the actual release artifact
or command, diagnose with a relevant profiler, and repeat the same workload.
Use the [artifact analyzer](scripts/analyze_rust_binary.mjs) when size,
identity, and budget reporting are needed. Resolve bundled resources from
the installed skill directory.

## Before reporting completion

- Confirm scope, compatibility, and the tested feature/target combinations.
- Explain ownership or public contract changes when they affect callers.
- Check explicit completion, cancellation, and resource cleanup for affected
  operations. Verify resulting state after failure or retry where appropriate.
- Check trust boundaries, target behavior, and dependency policy for affected
  file, network, subprocess, distribution, or synchronization paths.
- Require comparable measurements and correct outputs for performance claims.
  Identify unavailable evidence and the limits of host-only verification.
