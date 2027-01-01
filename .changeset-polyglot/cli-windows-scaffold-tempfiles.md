---
"justui_cli": patch
---

Close temporary scaffold and formatter file handles before Dart formatting or atomic replacement, preventing access-denied errors when initializing projects on Windows.
