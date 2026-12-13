# Review edge cases

| Risk | Compare | Decision |
| --- | --- | --- |
| Patient-Theme passive | `The source is copied into lib/widgets/.` vs. `The CLI copies the source into lib/widgets/.` | Keep passive when the copied file is the section Theme (Given-before-New) or when avoiding user blame in errors; prefer active in procedural steps. |
| SDK identifier vs. US spelling | `color: Colors.grey` in Dart vs. `a gray placeholder` in prose | Valid code, prose error if `grey`. Preserve `Colors.grey` verbatim inside fenced code and inline code; use US spelling (`gray`, `color`) in prose. |
| Input verbs across platforms | `clicking the semi-transparent background barrier` vs. `selecting the semi-transparent background barrier` | Real cross-platform issue for Flutter docs (`dialog.mdx`, `switch.mdx`). Prefer input-neutral `select` or `activate`; use `tap` only for touch-specific gestures. |
| Ordinary modals vs. RFC 8174 | `You must provide a tooltip.` vs. `Callers MUST provide a tooltip.` | Use lowercase `must` and `should` in ordinary docs. Reserve uppercase `MUST`, `SHOULD`, and `MAY` strictly for formal RFC 2119/8174 interoperability specifications. |
| Runtime contracts and pluralization | `JustButton widgets` + `<Tabs items={['Code', 'Preview']}>` + `{count}` vs. `[JustAvatar]s` or mismatched `Tab.value` | Write `JustAvatar widgets` (not `[JustAvatar]s` in `just_avatar_group.dart`), keep `Tabs.items` matching `Tab.value`, and preserve `{name}` placeholders verbatim. |
