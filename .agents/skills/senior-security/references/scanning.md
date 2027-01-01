# SAST and dependency scanning

## Static application security testing

1. Identify the changed source, native runner code, build manifests, workflow
   files, and generated or vendored artifacts that ship. Record the scanner,
   version, rules, paths, and whether an analysis used changed lines or the full
   tree. Keep production and CI boundaries in view even for a diff-only review.
2. Run configured linters and local scanners in read-only mode. For JS/TS,
   use existing ESLint security rules or a configured Semgrep or CodeQL ruleset
   that covers the framework and source-to-sink flow. For Dart, use the repo's
   Dart/Flutter analyzers as a baseline and manually trace platform channels,
   `dart:io`, FFI, and JS interop. Use Dart-compatible rules only after checking
   support and coverage in the installed scanner. Analyze Java/Kotlin,
   Swift/Objective-C, and C/C++ for native runners as available and review the
   permissions and generated release configuration manually. Use Clippy and
   scoped unsafe-code review for Rust, and zizmor for GitHub Actions in JustUI.
3. Follow each candidate from entry point to sink and check validation,
   authorization, flags, build target, and execution context. Review business
   logic and platform configuration even when lint is green. Keep one finding
   per root cause, with evidence for confirmed and rejected results.
4. If custom rules are requested, check them on a small synthetic fixture with
   a positive match and a safe control. Keep changes to scanners, CI, rulesets,
   and exclusions subject to the current task and repo policy. Separate findings
   from scan errors such as missing coverage or stale data.

Primary references [CodeQL language coverage](https://docs.github.com/en/code-security/concepts/code-scanning/codeql/codeql-code-scanning), [Semgrep language support](https://docs.semgrep.dev/supported-languages), [zizmor audit rules](https://docs.zizmor.sh/audits/).

## Software composition analysis

Read lockfiles and shipped artifacts first. Record direct and transitive
dependencies, build-only versus runtime use, native modules, SDK and engine
versions, package source, and the resolved version or digest for each target.
For libraries without a committed lockfile, record the supported version range
and separately record the versions resolved by CI or a verified release build.

| Surface                              | Start here                                                                                                                                                                             | Coverage to add                                                                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React and Next.js                    | Inspect `bun.lock` or the active npm/pnpm/Yarn lockfile. Use the configured scanner for that lockfile. For the Bun workspace, consider `bun audit` under its permitted network policy. | Check all workspaces, server and browser artifacts, install scripts, and deployed transitive versions of Next.js and `react-server-dom-*`.                                                                    |
| Dart and Flutter                     | Inspect `pubspec.lock`, Pub advisory output from authorized resolution, and GitHub Advisory Database entries for Pub. Use a scanner that supports `pubspec.lock`, such as OSV-Scanner. | Check the effective Dart SDK and Flutter engine against separate upstream advisories. Review git/path overrides and native plugin dependencies separately.                                                    |
| Android, iOS, and macOS dependencies | Use Gradle release dependency resolution, `Podfile.lock`, or `Package.resolved` where applicable, with the platform's advisory sources.                                                | Check transitives, embedded frameworks, vendor SDKs, engine and OS versions, and distro or store-distributed variants as applicable. Confirm scanner compatibility before counting that inventory as covered. |
| Windows and Linux dependencies       | Inspect resolved native dependency manifests and bundled binaries or packages. Compare system packages to distro records or Microsoft advisories.                                      | Include runner DLLs/shared libraries, web runtimes, out-of-band downloads, archive or image decoders, and the updater's resolved artifacts. Account for distro backports.                                     |
| JustUI CLI and CI                    | Use `Cargo.lock`, `cargo deny check`, RustSec, and the repo's `cargo machete` check. Review pinned action SHAs and release artifact provenance.                                        | If reviewing a shipped CLI, inspect the `cargo auditable` dependency inventory and match the exact release target. `cargo machete` checks unused dependencies.                                                |

Use installed tools with their pinned version and documented exit codes.
Check sources and egress before running a networked scanner. For example,
`bun audit` sends package names and versions to the registry and its audit
scope has documented limitations. Check OSV-Scanner's supported artifacts
and offline mode for the installed version. If scanners are unavailable, use
the inventory and verified vendor advisories and state the resulting gaps.

Primary references [OSV-Scanner supported inputs](https://google.github.io/osv-scanner/supported-languages-and-lockfiles/), [Bun audit](https://bun.sh/docs/pm/cli/audit), [Dart Pub advisories](https://dart.dev/tools/pub/security-advisories), [RustSec](https://rustsec.org/), [cargo-deny](https://embarkstudios.github.io/cargo-deny/).

## Triage, fix, and report

- Canonicalize CVE/GHSA/OSV aliases and confirm the ecosystem, package name,
  range, installed version, dependency chain, target, and vulnerable feature.
  Compare repository resolution to the actual artifact or deployment. Use
  vendor notices for fixes and distro backports. Treat missing coverage or
  uncertain applicability as unverified.
- Rank the impact in context: exposed path, required privileges, effect,
  direct or transitive use, runtime versus build exposure, and shipped scope.
  Use CVSS with vendor notes and evidence of exploitation where relevant.
  Apply the current JustUI advisory deadline to eligible framework updates.
- Prefer an approved supported update. Check the reviewable manifest and
  lockfile diff, run affected tests, rerun the audit, and verify the patched
  artifact actually shipped when release work is in scope. Where a patch is
  unavailable, document vendor-backed mitigations, remaining exposure, and
  the decision owner. Preserve enforcement and surface scan errors.
- For a requested SBOM, use the resolved or shipped inventory in CycloneDX or
  SPDX. Record package URLs or identifiers, versions, dependency relationships,
  artifacts/digests, target, tooling, and missing layers. Check license policy
  separately and preserve the requested report format. If exporting SARIF,
  keep locations relative, remove sensitive data, and obtain any required
  authorization before upload. Keep JustUI audit outputs in `.agents/tmp/`.
