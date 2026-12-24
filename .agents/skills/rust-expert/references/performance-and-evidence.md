# Performance and Release Evidence

Use this reference for executable or archive size, CLI latency, build time,
memory behavior, and targeted performance investigation.

## Measure the actual workload

1. **Characterize the build.** Record revision, rustc and Cargo versions,
   edition/MSRV, target and host, profile, resolved features, lockfile identity,
   linker, relevant flags, and artifact identity. For a Cargo build started
   within scope, select its executable from the `compiler-artifact` JSON
   messages by package ID, binary target, and name. Require a successful
   build and one intended non-null `executable`. Cargo metadata describes
   the graph, while artifact messages name the outputs. [Cargo messages](https://doc.rust-lang.org/cargo/reference/external-tools.html#artifact-messages)
2. **Measure shipped bytes.** Compare the exact file and actual packaged
   archive separately. Match target, feature set, release profile, strip
   policy, packaging recipe, and build conditions. Keep matching debug
   symbols available if you need attribution. [Cargo profiles](https://doc.rust-lang.org/cargo/reference/profiles.html)
3. **Measure runtime.** Run the compiled executable directly under the same
   fixture, argv, environment, cwd, TTY/stdio, and cache conditions for both
   variants. Verify expected output, exit and resulting state before
   interpreting timing. Reset state for mutating commands and identify cache
   state explicitly. A fresh process can use a warm file cache. Capture
   warmups, sample count, median, variability, and a named tail estimator
   only with adequate samples. Alternate baseline and candidate batches
   when drift matters. For network-heavy commands, measure against a
   controlled fixture or label real-network variability. [Hyperfine](https://github.com/sharkdp/hyperfine/blob/v2.0.0/README.md)
4. **Diagnose and remeasure.** Choose a tool for the suspected cause and
   confirm the improvement by rerunning the comparable workload with correct
   outputs. Keep instrumented and uninstrumented measurements distinct.
   [Rust Performance Book](https://nnethercote.github.io/perf-book/)

## Match the tool to the question

| Question                                  | Starting point                                                                      | Evidence limit                                                                                                                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Whole-command timing or startup           | Hyperfine export on the compiled binary                                             | Account for stdout/stderr, process launch, cache and fixture resets. Hyperfine 2 has a new JSON schema. Setup and cleanup hooks run in a shell. Use controlled hook arguments. |
| CPU hot paths                             | Samply, Cargo Flamegraph, Linux perf, macOS Instruments, Windows WPR/WPA            | Validate backend, sampling permissions, and matching symbols. Record on/off-CPU scope. Flame graph widths are relative to collected samples.                                   |
| Allocation volume or retention            | DHAT on supported Valgrind hosts, Instruments Allocations, or Windows heap tracking | Allocation-site live heap, peak per-process RSS, working set, and concurrent process-tree memory are distinct metrics. Record provider, units, and scope.                      |
| Counters and narrow code-path regressions | Linux perf, Criterion, Cachegrind or supported Gungraun harness                     | Keep native wall timing separate from simulated caches and instruction counts. Pin harness versions and validate realistic inputs.                                             |
| Executable sections and attribution       | LLVM tools or Cargo Bloat                                                           | Format and debug symbols bound the result. Attribution is diagnostic. Count complete artifact bytes independently.                                                             |
| Build bottlenecks                         | Cargo `--timings`                                                                   | Stable Cargo provides HTML. Characterize build caches and jobs separately. Verify Cargo version before consuming unstable timing formats.                                      |

When using the Hyperfine 2 schema, record which metrics were available.
Its documented Linux/macOS peak RSS is the largest measured individual
process peak. Its Windows backend lacks RSS. A missing counter has no
numeric value. Gungraun is the maintained successor to the archived
Iai-Callgrind repository. Use the project's approved tool versions.
[Hyperfine metrics](https://github.com/sharkdp/hyperfine/blob/v2.0.0/README.md#choosing-metrics-and-units)
[Cargo timings](https://doc.rust-lang.org/cargo/reference/timings.html)
[Samply](https://github.com/mstange/samply)
[Valgrind](https://valgrind.org/docs/manual/manual.html)
[Gungraun](https://github.com/gungraun/gungraun)
[LLVM readobj](https://llvm.org/docs/CommandGuide/llvm-readobj.html)

## Investigate the dominant cost

- For CPU investigate data locality, algorithms and branch behavior before
  tailoring dispatch or SIMD. Compare the minimum supported CPU with
  specialized builds and preserve a compatible fallback.
- For heap growth measure live data and allocations. Bound inputs, size
  queues by work and bytes, and test whether buffer reuse avoids a repeated
  cost. Keep randomized hashing for untrusted keys.
- For I/O distinguish connection setup, buffering, syscalls, and disk/page
  cache effects. Measure the same pipeline with and without the proposed
  change while preserving flush and durability semantics.
- For binary size and build time compare optimization levels, LTO,
  codegen units and strip policy against tested workloads. Evaluate symbol
  availability, linker/build cost, portability, and panic behavior before
  considering profile changes. Run shipping configurations with parity
  checks before attributing improvements to one change.
  [Cargo profiles](https://doc.rust-lang.org/cargo/reference/profiles.html)

## Static artifact analyzer

The [analyzer](../scripts/analyze_rust_binary.mts) runs with Bun or Node.js 24
and uses Node.js standard library APIs. Supply explicit paths to the built binary and optional archive
from a completed build. The analyzer reports bytes and SHA-256 digests in
versioned JSON or Markdown. Treat digests as artifact identifiers, and use
the distribution trust process for publisher verification.

Resolve `skill_dir` from this skill's installation. Choose a context ID for
the same target, profile, feature set, toolchain/linker flags, and archive
recipe. Keep the details in build evidence and use the same non-sensitive ID
for compatible candidates. JSON includes the supplied ID so it can be used
as a baseline for a later comparison. For gating, use a baseline report from
a trusted build and policy from a trusted source. The context ID declares
comparable conditions.

```bash
bun "$skill_dir/scripts/analyze_rust_binary.mts" \
  --binary "$baseline_binary" --archive "$baseline_archive" \
  --context "$build_context" --json > baseline.json

bun "$skill_dir/scripts/analyze_rust_binary.mts" \
  --binary "$candidate_binary" --archive "$candidate_archive" \
  --context "$build_context" --baseline baseline.json \
  --budgets budgets.json --fail-on warn --json
```

The optional policy object accepts `binary` and `archive`. Each may define
`warnBytes`, `failBytes`, `warnGrowthPercent`, and `failGrowthPercent`.
Absolute limits are measured in bytes. Growth is percent over a comparable,
positive-size baseline. Set limits from project requirements. Threshold
breaches use strict greater-than comparisons. Supply baseline and policy
files as UTF-8 JSON of at most 1 MiB each.

PASS, WARN and FAIL are budget verdicts. SKIP is out of scope or unevaluated.
UNAVAILABLE identifies missing evidence. INCONCLUSIVE identifies a
comparison that cannot support a verdict. The exit codes are 0 when report
generation meets the selected gate, 1 for a gated budget breach, 2 for
invocation or input failure, and 3 when a requested budget lacks required
evidence. `--fail-on none|fail|warn` applies to measured budget findings.
Capture runtime metrics with the appropriate provider and report the
conditions and evidence limits alongside the artifact result.
