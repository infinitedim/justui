# Network and artifact distribution

Use for HTTP clients, downloads, metadata trust, self-update, archives, or
failures that could corrupt an installed artifact.

## Treat request behavior as part of the contract

- Check the exact client version and features for TLS, DNS, proxy, redirect,
  timeout, body, and retry behavior. Reuse a pooling client for compatible
  requests. Reqwest 0.12.28 already shares its async client internals.
  Check a method's own feature requirements before using it.
  [Reqwest client source](https://github.com/seanmonstar/reqwest/blob/v0.12.28/src/async_impl/client.rs)
  [ClientBuilder](https://docs.rs/reqwest/0.12.28/reqwest/struct.ClientBuilder.html)
- Distinguish connection and read limits from the overall deadline across
  attempts and backoff. A read timer that resets after progress can leave an
  operation active much longer than expected. Check status before processing
  a successful body. Count actual streamed bytes in the representation your
  policy limits. Plan separately for compression, decompression, entries,
  total extracted bytes, and staging disk use. Content-Length is a hint
  about an HTTP representation and can be absent.
  [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html)
- Map retries to operation semantics, allowed transient failures, request
  body replayability, and the available time budget. Respect applicable
  `Retry-After`, backoff, and jitter. Handle partial transfers deliberately.
  Keep integrity failures terminal. Bound redirects and enforce scheme and
  origin policy before sending credentials. Keep TLS verification and
  secret redaction active.
  [RFC 9110 idempotent methods](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2)
  [Reqwest redirects](https://docs.rs/reqwest/0.12.28/reqwest/redirect/index.html)

## Preserve trust through installation

1. Resolve the trusted source, channel, keys or signed metadata, and
   authorization defined by project policy. A digest establishes whether
   bytes match an expected value. Publisher authenticity depends on where
   that expectation comes from. Check freshness and rollback rules
   separately from integrity.
2. Stream bounded bytes into a staging area with scoped permissions.
   Check the authenticated length and digest, expected artifact identity,
   and supported format and target as applicable. Keep state that records
   which staged bytes passed validation. Permit a commit only after
   verification succeeds.
3. If extracting, validate each logical path and resolved destination under
   the filesystem threat model. Apply the project's link and file-type
   policy, handle normalized-name collisions, and enforce resource bounds
   over the whole operation. Install only verified staged data. Define
   cleanup, retry, and recovery when publication fails or is interrupted.
4. For caches and updates, define cache keys and validity using the relevant
   artifact identity and policy. Keep rollback, freeze, and mixed-metadata
   cases visible in the design when the trust model includes them.

Use TUF's threat model and specification when reasoning about update metadata.
Adopt mechanisms through the project's actual approval and dependency process.
[TUF specification](https://theupdateframework.github.io/specification/latest/)
[HTTP caching](https://www.rfc-editor.org/rfc/rfc9111.html)
[Filesystem publication](cli-and-filesystem.md)

## Verify failure paths

Use a local controlled HTTP endpoint for status and retry policy, redirects,
stalled reads, oversized bodies, and truncated downloads. Use synthetic
metadata and archives for stale, mismatched, unsupported, and conflicting
entries. Assert the installed state and staging cleanup. Confirm that
diagnostics and machine output omit credentials and that a failed
verification cannot take the success path.
