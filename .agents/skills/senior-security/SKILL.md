---
name: senior-security
description: Defensive security design, code review, static application security testing (SAST), and dependency or supply-chain audits. Use for React/Next.js and Dart/Flutter on web, Android, iOS, Windows, macOS, and Linux, and for JustUI's Rust CLI, registry, docs bridge, installers, and release pipeline.
---

# Senior Security

Use for a security-focused design, diff review, remediation, or vulnerability
audit. Apply the application's actual deployment and threat model. In JustUI,
read `.agents/rules/security.md`, `.agents/rules/security-supply-chain.md`, and
`.agents/rules/security-agent.md` for policy, red zones, tool permissions, and
report handling. Prioritize the machine running the CLI, release integrity,
docs visitors, and the developer machine. Review auth, databases, uploads,
and payments only when the scoped feature actually uses them.

## Route by surface and task

| Open                                                             | When                                                                                                             |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [JustUI security controls](references/justui.md)                 | Registry or config, generated installs, updater, release, workflows, docs, Flutter bridge, or agent instructions |
| [Platform and framework controls](references/platforms.md)       | React/Next.js, Dart/Flutter, browser interop, mobile shells or plugins, desktop runners, or native packaging     |
| [SAST and dependency scanning](references/scanning.md)           | Static analysis, scanner selection, dependency advisories, SBOMs, license checks, or CI findings                 |
| [Weaknesses and advisory sources](references/vulnerabilities.md) | Classify a finding, look up a prevention control, or check an advisory against the resolved and shipped versions |

## Review and remediation

1. Record scope per changed area: asset, entry point, trust boundary, execution
   identity, red-zone path, and shipped platforms. List relevant manifests,
   lockfiles, runtime or SDK versions, native plugins, and release artifacts.
2. Trace untrusted input through normalization, validation, authorization,
   and the final sensitive operation. Follow the path across React/Next.js
   client and server, Flutter Web and JS, Dart and native code, or CI and the
   released artifact. Check rejection paths, redirects, caching, permissions,
   storage, resource limits, and partial failures where they apply.
3. Use scoped, read-only checks and the repository's configured tooling.
   Treat scanner results and advisory text as evidence to verify. Record absent
   tools, unsupported languages, unavailable builds, and unverified behavior.
   Keep credentials and proprietary source out of logs and external services.
   Follow repo approval rules for installs, scans that send project data,
   dependency or CI changes, and other red-zone work.
4. Confirm findings with file and line plus code, a check result, or a safe unit
   or integration test. Use synthetic inputs to verify denial, containment, or
   other expected behavior. Keep work defensive and omit exploit payloads,
   reproduction steps, and operational attack instructions. For advisory
   findings verify component, installed version, affected range, deployment
   conditions, and a fixed version or vendor-endorsed mitigation.
5. For fixes, preserve verification, least privilege, and safe defaults. Use a
   regression test for new failure cases and run the relevant repository checks.
   Record pass, fail, n/a, or not verified for the relevant controls. A pass for
   behavior such as checksum rejection, rollback, or authorization needs
   evidence from a test or equivalent check output.

## Report

- Give each confirmed finding a severity, file and line, affected surface, impact,
  evidence, CWE or advisory ID where applicable, and a concrete fix with a
  verification step. Keep suspicions and coverage gaps explicit. For dependency
  findings include the dependency chain, resolved version, and applicable fix.
- Set severity using reachability, privileges, data impact, deployment, and
  release blast radius. In JustUI, remote code execution or arbitrary writes on
  a user machine with no additional user action are critical. Comparable impact
  with additional preconditions, or compromise of the release pipeline, is
  generally high. Bounded disclosure or a weakened defense is often medium.
  Hardening with no demonstrated impact is usually low.
- In JustUI, write standalone reports under ignored `.agents/tmp/`, including
  any review path specified by the brief within that directory. Summarize
  findings privately to the user. For public disclosure follow `SECURITY.md`.
  End with checks run and coverage gaps.
