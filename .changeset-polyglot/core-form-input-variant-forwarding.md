---
"just_ui_core": patch
---

Fix `JustFormInput` failing to forward its `variant` parameter so `.password`, `.search`, `.number`, `.textarea`, and `.otp` render their matching `JustInput` constructors inside `Form`.
