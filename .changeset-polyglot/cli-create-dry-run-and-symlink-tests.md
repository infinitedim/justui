---
"justui_cli": patch
---

Align `justui create --dry-run` target path resolution with `snake_name` and `ProjectRelPath`/`safe_join` validation (rejecting path escapes and symlinks without writing to disk), and propagate local file read errors in `justui diff`.
