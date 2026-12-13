# Vulnerability references

Use CWE to describe a weakness in code or configuration. Use CVE, GHSA, or
OSV identifiers to track a published vulnerability. Link the source and
connect the finding to a reachable surface and a control the maintainer can
verify. A public advisory needs an affected version and configuration match
before it becomes a finding about JustUI.

## Vulnerability classes and checks

| Class | Where to review and the defensive check | CWE references |
| --- | --- | --- |
| Cross-site scripting and unsafe HTML | React raw HTML, rendered MDX, Flutter Web DOM interop, and WebViews. Render text safely, validate URL schemes, and sanitize required rich HTML. | [CWE-79](https://cwe.mitre.org/data/definitions/79.html) |
| Broken access control and IDOR/BOLA | Route handlers, Server Actions, protected objects, and privileged IPC. Enforce identity and operation-specific authorization at the resource boundary. | [CWE-284](https://cwe.mitre.org/data/definitions/284.html), [CWE-862](https://cwe.mitre.org/data/definitions/862.html), [CWE-639](https://cwe.mitre.org/data/definitions/639.html) |
| Authentication and session weaknesses | Auth checks, cookies and token lifecycle where present. Verify identity on the trusted side and rotate session identifiers on privilege transitions. | [CWE-287](https://cwe.mitre.org/data/definitions/287.html), [CWE-384](https://cwe.mitre.org/data/definitions/384.html), [CWE-614](https://cwe.mitre.org/data/definitions/614.html) |
| Cross-site request forgery and unsafe cross-origin policies | Cookie-authorized writes, credentialed CORS, browser and native bridges. Verify CSRF defenses and an explicit origin and sender policy. | [CWE-352](https://cwe.mitre.org/data/definitions/352.html), [CWE-942](https://cwe.mitre.org/data/definitions/942.html), [CWE-346](https://cwe.mitre.org/data/definitions/346.html) |
| SSRF and open redirects | Fetch proxies, image loading, URL handlers, and installer downloads. Enforce allowed destinations, forwarding policy, and redirect checks. | [CWE-918](https://cwe.mitre.org/data/definitions/918.html), [CWE-601](https://cwe.mitre.org/data/definitions/601.html) |
| SQL and operating system command injection | Database queries where present, install scripts, build helpers, and subprocesses. Bind query arguments. For subprocesses, validate flags and operands and pass them separately to a trusted executable without shell interpretation. | [CWE-89](https://cwe.mitre.org/data/definitions/89.html), [CWE-78](https://cwe.mitre.org/data/definitions/78.html), [CWE-88](https://cwe.mitre.org/data/definitions/88.html) |
| Header injection and prototype pollution | Custom response headers, dynamic HTTP methods, and JS object merges. Constrain identifiers and values and use safe field assignment. | [CWE-113](https://cwe.mitre.org/data/definitions/113.html), [CWE-1321](https://cwe.mitre.org/data/definitions/1321.html) |
| Unsafe deserialization and unexpected fields | RSC dependency entry points, JSON, message channels, and config. Enforce schema allowlists and use supported decoders with bounded input. | [CWE-502](https://cwe.mitre.org/data/definitions/502.html), [CWE-915](https://cwe.mitre.org/data/definitions/915.html) |
| Code injection through evaluated content | MDX, dynamic expressions, and other executable document formats. Restrict compilation and evaluation to trusted sources. | [CWE-94](https://cwe.mitre.org/data/definitions/94.html) |
| Cache poisoning or sensitive caching | CDNs, reverse proxies, Next.js cache, browser caches, and workers. Review cache keys, relevant request variation, and identity isolation. | [CWE-444](https://cwe.mitre.org/data/definitions/444.html) for request interpretation discrepancies, [CWE-524](https://cwe.mitre.org/data/definitions/524.html) for sensitive caching |
| Path traversal, symlinks, and unsafe temp files | Registry extraction, generated writes, updater staging, and filesystem helpers. Keep reads and writes inside their trust root with safe entry handling and race-safe file creation. | [CWE-22](https://cwe.mitre.org/data/definitions/22.html), [CWE-59](https://cwe.mitre.org/data/definitions/59.html), [CWE-367](https://cwe.mitre.org/data/definitions/367.html), [CWE-377](https://cwe.mitre.org/data/definitions/377.html) |
| Untrusted executable or library search paths | Windows DLLs, Linux shared libraries, native plugins, and subprocess startup. Scope loading to trusted locations with the right permissions. | [CWE-426](https://cwe.mitre.org/data/definitions/426.html), [CWE-427](https://cwe.mitre.org/data/definitions/427.html) |
| Excessive privileges and exposed components | Android exported components, iOS/macOS app entitlements, XPC, Windows pipes, and Linux D-Bus. Constrain caller capabilities and verify authorization at the receiver. | [CWE-250](https://cwe.mitre.org/data/definitions/250.html), [CWE-926](https://cwe.mitre.org/data/definitions/926.html), [CWE-732](https://cwe.mitre.org/data/definitions/732.html) |
| Leaked secrets and insecure data storage | Bundles, env, local storage, device backups and logs. Limit collection and exposure, scope Keychain/Keystore access, and redact sensitive data. | [CWE-798](https://cwe.mitre.org/data/definitions/798.html), [CWE-312](https://cwe.mitre.org/data/definitions/312.html), [CWE-532](https://cwe.mitre.org/data/definitions/532.html) |
| Weak TLS, cryptography, and random values | Platform trust stores, custom HTTP clients, signing, and session/token generation. Keep certificate verification and use platform cryptography and secure randomness. | [CWE-295](https://cwe.mitre.org/data/definitions/295.html), [CWE-319](https://cwe.mitre.org/data/definitions/319.html), [CWE-327](https://cwe.mitre.org/data/definitions/327.html), [CWE-330](https://cwe.mitre.org/data/definitions/330.html) |
| Resource exhaustion and regex denial of service | Search, routing, parsers, media, and archive extraction. Check bounds, concurrency, rate limits, and expensive processing on rejection paths. | [CWE-400](https://cwe.mitre.org/data/definitions/400.html), [CWE-1333](https://cwe.mitre.org/data/definitions/1333.html), [CWE-409](https://cwe.mitre.org/data/definitions/409.html) |
| Memory safety | Native codecs, plugins, FFI, and desktop runners. Verify size and lifetime contracts and check the shipped native library version. | [CWE-125](https://cwe.mitre.org/data/definitions/125.html), [CWE-787](https://cwe.mitre.org/data/definitions/787.html), [CWE-416](https://cwe.mitre.org/data/definitions/416.html) |
| Insecure updates and dependency compromise | CLI upgrades, installers, registry assets, CI actions, and native bundles. Verify trust origin, pinned dependencies, checksums, signatures or provenance as applicable, and rollback behavior. | [CWE-494](https://cwe.mitre.org/data/definitions/494.html), [CWE-347](https://cwe.mitre.org/data/definitions/347.html), [CWE-829](https://cwe.mitre.org/data/definitions/829.html) |
| Clickjacking and UI security boundaries | Framed docs, purchase or permission UI where present, and embedded views. Verify frame policy and place privilege checks at the action boundary. | [CWE-1021](https://cwe.mitre.org/data/definitions/1021.html) |

Find additional controls in the [MITRE CWE Top 25](https://cwe.mitre.org/top25/),
[OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/),
[OWASP ASVS](https://asvs.owasp.org/),
[OWASP API Security Top 10](https://api-security.owasp.org/), and
[OWASP Mobile Application Security Weakness Enumeration](https://mas.owasp.org/MASWE/).

## Published advisory examples

Use the current vendor notice for affected and fixed versions. Check its
scope against the deployed server, SDK, native package, OS patch level, or
final application build. These examples are references for review priorities.

| Advisory | Defensive review cue |
| --- | --- |
| [CVE-2025-55182: React Server Components](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components) | Verify the deployed RSC runtime and patch levels, including framework-provided transitive packages. |
| [CVE-2025-55183 and CVE-2025-55184: RSC follow-up advisories](https://react.dev/blog/2025/12/11/denial-of-service-and-source-code-exposure-in-react-server-components) | Check subsequent vendor updates for source exposure and service availability, and keep secrets outside serialized code and bundles. |
| [CVE-2025-29927: Next.js middleware authorization](https://github.com/vercel/next.js/security/advisories/GHSA-f82v-jwr5-mffw) | Verify middleware deployment conditions and independent authorization at protected operations. |
| [GHSA-c8mh-jj22-xg5h: Dart cross-origin redirects](https://github.com/dart-lang/sdk/security/advisories/GHSA-c8mh-jj22-xg5h) | Check SDK version and the handling of credentials on redirects in `dart:io`. |
| [GHSA-frr6-h895-5pxp: Dart TLS trust on Android, Windows, and Linux](https://github.com/dart-lang/sdk/security/advisories/GHSA-frr6-h895-5pxp) | Verify the running or bundled Dart SDK and required platform trust-store updates. |
| [GHSA-q739-79rh-vmvp: Dart Pub archive extraction](https://github.com/dart-lang/sdk/security/advisories/GHSA-q739-79rh-vmvp) | Inventory the SDK used to resolve packages and verify archive extraction stays inside the intended root. |
| [GHSA-3rfv-4jvg-9522: Dart browser XSS](https://github.com/dart-lang/sdk/security/advisories/GHSA-3rfv-4jvg-9522) | Check the browser SDK and sinks that render DOM content. |
| [CVE-2020-35669: Dart http package header injection](https://github.com/advisories/GHSA-4rgh-jx4f-qfcq) | Resolve the transitive Pub package and review input reaching HTTP methods and headers. |
| [CVE-2024-31317: Android Framework privilege escalation](https://source.android.com/docs/security/bulletin/2024-06-01) | Track the actual Android security patch level for supported devices alongside library fixes. |
| [CVE-2023-32409: Apple WebKit sandbox escape](https://support.apple.com/en-ug/106332) | Track Apple OS and WebKit updates for embedded browser surfaces and keep their native bridge capabilities narrow. |
| [CVE-2013-3900: Windows WinVerifyTrust signature verification](https://learn.microsoft.com/en-us/security-updates/securitybulletins/2013/ms13-098) | Verify platform signing guidance and the checks exercised by the actual updater and package format. |
| [CVE-2023-4863: WebP decoder memory safety](https://chromereleases.googleblog.com/2023/09/stable-channel-update-for-desktop_11.html) | Inventory and patch the native image decoder actually shipped, including embedded runtimes where applicable. |
| [CVE-2024-3094: xz supply-chain compromise](https://ubuntu.com/security/CVE-2024-3094) | Confirm distro package provenance and the actual shipped package version. |
| [CVE-2021-4034: Linux polkit privilege escalation](https://access.redhat.com/security/vulnerabilities/RHSB-2022-001) | Limit privileged helper use and compare the installed platform package to the distro's fixed builds. |

## Advisory sources for ongoing review

- OSS matching and prioritization [OSV](https://osv.dev/), [GitHub Advisory Database](https://github.com/advisories), [CVE Program](https://www.cve.org/), [NVD](https://nvd.nist.gov/), [CISA Known Exploited Vulnerabilities catalog](https://github.com/cisagov/kev-data).
- Frameworks and SDKs [React releases and security announcements](https://react.dev/blog), [Next.js security advisories](https://github.com/vercel/next.js/security/advisories), [Dart SDK advisories](https://github.com/dart-lang/sdk/security/advisories), [Flutter advisories](https://github.com/flutter/flutter/security/advisories), [Dart Pub advisory guidance](https://dart.dev/tools/pub/security-advisories), [RustSec](https://rustsec.org/).
- Platform and bundled components [Android security bulletins](https://source.android.com/docs/security/bulletin), [Apple security releases](https://support.apple.com/en-us/100100), [Microsoft Security Update Guide](https://msrc.microsoft.com/update-guide), [Ubuntu CVEs](https://ubuntu.com/security/cves), [Debian Security Tracker](https://security-tracker.debian.org/tracker/), [Red Hat CVE database](https://access.redhat.com/security/security-updates/cve).
