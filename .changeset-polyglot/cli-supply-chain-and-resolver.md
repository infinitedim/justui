---
"justui_cli": patch
---

Upgrade serde_json to 1.0.157 to resolve RUSTSEC-2026-0649 and RUSTSEC-2026-0650, replace syntect with a zero-dependency Dart syntax highlighter (removing bincode and RUSTSEC-2025-0141 ignores from deny.toml and .cargo/audit.toml), and switch the Cargo workspace to resolver 3.
