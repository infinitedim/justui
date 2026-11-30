---
"justui_cli": patch
---

Harden `diff` and `create` path containment, enforce registry trust and SHA-256 verification during `diff`, respect declined `pubDependencies` confirmation in `add` and `diff --accept`, and read `JUSTUI_REGISTRY_SIGNING_SEED` from environment in `sign-registry` instead of embedding a hardcoded signing seed.
