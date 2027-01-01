# General internationalization

Use this reference for locale resources or UI support outside the translation
review workflow. For JustUI routing and copy, start from
[Translation sync](translation-sync.md) and the relevant writing skill.

## Locale resources

- Use stable translation keys organized by feature. Check the same key paths
  across locales and define the fallback behavior explicitly.
- Put the whole message under one key so the target locale can reorder
  words, variables, and clauses. Use the app's supported message format.
  For new apps with grammatical plural rules, use a plural-aware format.
- Format numbers, dates, and currencies for display with the platform's
  locale-aware formatters. Keep code values and stored data in their
  expected machine format.
- Exercise short and long text, empty counts, plural forms, and locale
  fallback. Leave room for natural labels and avoid fixed text widths.

## Right-to-left support

Set the text direction at the appropriate document or component boundary.
Use CSS logical properties for inline margins, padding, and text alignment.
Check mixed-direction strings, icons that express direction, and keyboard
navigation in actual layouts.

```css
.message {
  padding-inline: 1rem;
  text-align: start;
}
```

## General scanner

For projects with JSON locale dictionaries, the existing
[Python scanner](../scripts/i18n_checker.py) checks key coverage and reports
possible hardcoded strings. Run it against the intended project path.

```sh
python3 .agents/skills/i18n/scripts/i18n_checker.py <project_path>
```

For JSON paths such as `locales/en/common.json`, the parent folder is the
locale and the filename stem is the namespace. The scanner compares every
discovered locale for every discovered namespace. An unreadable or invalid
JSON dictionary, missing namespace, or missing key fails the check.

For JustUI's TypeScript dictionaries and MDX, use the child checkers and
the semantic review described in [Translation sync](translation-sync.md).
