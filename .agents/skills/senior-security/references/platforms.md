# Platform and framework controls

Start with the shared checks and open only the sections for runtimes in scope.
Review the shipped configuration, including generated runners, plugins,
entitlements, sandbox or installer settings, and release build flags.

## Shared application boundaries

- Treat routes and deep links, network replies, IPC, files, clipboard, stored
  values, and platform channel messages as untrusted input. Validate type,
  allowed fields and values, length, and nesting before side effects. Keep
  timeouts and bounds for request bodies, decompression, media, and queues.
- Attach auth and authorization to the operation and resource on the server or
  privileged process. Verify account, tenant, and ownership as applicable. Use
  least privilege for tokens, plugin capabilities, and helper processes.
- Keep secrets server-side where possible. Protect app-held credentials with
  platform storage appropriate to the threat model. Minimize retention and
  check caches, backups, logs, crash reports, screenshots, and temporary data.
- Retain TLS validation. Check the effective trust store on each runtime and
  handle redirects deliberately, including stripping credentials on origin
  changes. Require integrity and publisher verification appropriate to each
  distribution channel, and check that interrupted updates recover safely.

## Web with React and Next.js

- Inspect raw HTML, Markdown, rich text, link and image URL props, DOM sinks,
  and dynamic evaluation. Render ordinary text through React, restrict URL
  schemes, and use approved sanitization where untrusted HTML is a requirement.
- Compile and evaluate MDX only from trusted sources. For untrusted rich text,
  use a Markdown pipeline that treats input as data and applies HTML controls
  at rendering. [MDX evaluation API](https://mdxjs.com/packages/mdx/#evaluatefile-options).
- Treat every Server Action, Route Handler, API route, and data access layer
  operation as a security boundary. Enforce authorization there and return
  minimal data. Keep secrets out of Client Components, hydration/RSC payloads,
  public environment variables, and static output. Treat Proxy/Middleware
  decisions as preliminary checks.
- Protect state changes against CSRF where cookies provide credentials. Check
  `HttpOnly`, `Secure`, and `SameSite` for sensitive cookies. Verify explicit
  origins and credential behavior for CORS. Restrict cache keys and storage to
  the appropriate identity and prevent shared caching of private responses.
- Trace outbound URL consumers such as image optimization, fetch proxies, and
  webhooks for SSRF. Constrain destinations and redirects, avoid forwarding
  credentials, enforce resource bounds, and review the effective egress policy.
- Check CSP, framing restrictions, HSTS as applicable, MIME and cache headers,
  and third-party scripts. For `postMessage`, validate origin, expected sender,
  and schema, and set an explicit `targetOrigin` for sensitive messages.

Primary references [OWASP ASVS](https://asvs.owasp.org/), [OWASP API Security Top 10](https://api-security.owasp.org/), [Next.js data security](https://nextjs.org/docs/app/guides/data-security), [Next.js CSP](https://nextjs.org/docs/app/guides/content-security-policy).

## Dart and Flutter across targets

- Trace `MethodChannel`, `EventChannel`, Pigeon, JS interop, and FFI in both
  directions. Check schema, length limits, caller trust across external
  boundaries, and least-privilege native methods. Review pointer ownership,
  lengths, lifetimes, and dynamic library loading for FFI.
- Review `dart:io` clients for TLS validation, credential scoping, and redirect
  handling. Check file APIs for path containment and race-safe writes.
- Prefer platform APIs for system operations. When spawning a process, use a
  trusted executable path, avoid shell interpretation, and validate flags and
  operands for that command before passing an explicit argument array. Keep
  untrusted input out of Windows `.bat` and `.cmd` invocations because the OS
  can interpret them in a shell even when `runInShell` is `false`.
  [Dart Process.start](https://api.dart.dev/dart-io/Process/start.html).
- Inspect package plugins and each platform implementation. Inspect release
  builds for bundled secrets, debug behavior, permissive network settings, and
  embedded environment data. Treat obfuscation as a symbol protection measure.

Primary references [Flutter security](https://docs.flutter.dev/security), [Flutter platform channels](https://docs.flutter.dev/platform-integration/platform-channels), [Dart obfuscation](https://docs.flutter.dev/deployment/obfuscate).

### Flutter Web

- Review custom HTML views, JS bridge functions, and DOM interop as browser
  sinks. Keep global APIs narrow and validate both directions of interop.
- Inspect `web/index.html`, service workers where present, Wasm and worker
  loaders, and cache policy. Check worker and asset origins against CSP. Review
  interop for state leakage across instances, clients, and origins. Keep tokens
  and personal data out of public bundles and shared browser storage or caches.

### Android

- Inspect the merged release `AndroidManifest.xml` and network security config.
  Review exported activities, receivers, services and providers. Limit intent
  routing, validate inbound extras, constrain URI grants, use verified App Links
  where appropriate, and verify required permissions at the receiving component.
- Review WebView origins, navigations, JS bridges, file/content access, and
  cleartext policy. Keep signing and release flags deliberate. Check Android
  Keystore use and backup/data-extraction settings for app-held sensitive data.

Primary references [Android app risks](https://developer.android.com/privacy-and-security/risks), [Android WebView native bridges](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges), [Android Keystore](https://developer.android.com/privacy-and-security/keystore), [OWASP MASVS](https://mas.owasp.org/MASVS/), [OWASP Mobile Application Security Testing Guide](https://mas.owasp.org/MASTG/).

### iOS

- Check `Info.plist`, signed entitlements, associated domains, and URL handlers.
  Validate deep-link parameters even for verified Universal Links. Review ATS
  exceptions, WKWebView navigation and message handlers, permission descriptions,
  and app group boundaries. Use scoped Keychain access and accessibility for
  sensitive credentials. Apply data protection and backup rules to app files.

Primary references [App Transport Security](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity), [Associated domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains), [Keychain services](https://developer.apple.com/documentation/security/keychain-services), [OWASP MASVS](https://mas.owasp.org/MASVS/).

### Windows

- Inspect C++ runner and plugin DLL resolution, installer settings, and updater.
  Require trusted DLL locations and check ACLs, reparse points, and UNC paths
  for privileged operations. Restrict named pipe access and verify peer identity
  as applicable. Keep privileges scoped to the action and verify package or
  binary publisher identity at installation and update.

Primary references [DLL security](https://learn.microsoft.com/en-us/windows/win32/dlls/dynamic-link-library-security), [Named pipe security](https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights), [MSIX signing](https://learn.microsoft.com/en-us/windows/msix/package/signing-package-overview).

### macOS

- Inspect signed entitlements, App Sandbox where used, hardened runtime
  exceptions, signing/notarization for the distribution channel, and helper
  identity checks. Review XPC authorization and input schemas. Check Keychain
  access groups, file bookmarks, and privacy permissions where the app uses
  them. Keep update trust consistent with the signed publisher and package.

Primary references [App Sandbox](https://developer.apple.com/documentation/security/app-sandbox), [Hardened Runtime](https://developer.apple.com/documentation/security/hardened-runtime), [Notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).

### Linux

- Inspect the runner, shared library loading, `.desktop` launchers, D-Bus
  methods, package scripts, and file permissions. Review writable library and
  executable search paths, symlink escapes, unsafe temporary files, and trust
  of environment variables when a helper is privileged. Use narrow sandbox
  permissions and portals where supported. Check package provenance and patch
  status against the distro's security advisories for system libraries.

Primary references [Flatpak permissions](https://docs.flatpak.org/en/latest/sandbox-permissions.html), [Desktop Entry `Exec`](https://specifications.freedesktop.org/desktop-entry/latest/exec-variables.html), [Ubuntu security CVEs](https://ubuntu.com/security/cves).
