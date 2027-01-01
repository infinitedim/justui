---
"justui_cli": patch
---

Fix `justui add --overwrite` to overwrite locally modified files after saving a `.bak` backup, keep `-y` alone skipping locally modified files (including files without metadata), require `--all` when `-y` or `--overwrite` is passed with no component names (exit code 2), scope `diff --accept` overwrite to the root component only, implement `justui view --raw` with trust/checksum checks and TTY sanitization, emit validated app-scoped imports and non-deprecated color roles in `justui create`, reject unsupported Windows ARM64 upgrades/installs with x64 guidance, honor `JUSTUI_OFFLINE` in `upgrade`, and route version-check requests through the shared HTTP client with a 10s timeout and `Policy::none()`.
