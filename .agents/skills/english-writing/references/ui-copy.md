# UI copy

| Surface             | Write                                                                   |
| ------------------- | ----------------------------------------------------------------------- |
| Button or menu item | Short imperative verb and object when context needs it (`Save changes`) |
| Status              | Current or completed state with the affected object (`Copied token`)    |
| Error               | What failed plus a concrete recovery or expected format                 |
| Accessible name     | Control purpose plus context that distinguishes it from peers           |
| Empty state         | What is missing plus a supported next action when one exists            |
| Tooltip or banner   | Brief helper text; period only on full sentences                        |

## Controls, errors, and forms

Write in sentence case. Omit trailing `.`, `:`, and `...` on buttons, menu
items, field labels, checkboxes, and headings. End tooltips, banners, empty
states, and error descriptions with a period only when they form complete
sentences; omit periods on fragments of three words or fewer.

Use input-neutral verbs (`Select`, `Open`, `Clear`) on shared controls; use
`Tap` only for touch-only UIs and never `Click` on cross-platform controls. Keep
terminology identical across the control, tooltip, status, error, and docs.

In errors and validation summaries, state what went wrong and how to fix it
(`Enter an ID using letters and numbers.`). Mirror field labels and wording
across top error summaries and inline field errors, and preserve entered user
input. Ban `Please`, `Sorry`, `Oops`, `Invalid...`, and `This field is
required`.

For accessible names and links, name the specific action or destination
(`Copy installation command`); ban `click here`, `this page`, and visual-only
cues (`above`, `red button`). Place form-wide hints before `<form>`, bind field
rules with `<label>` or `aria-describedby`, and never use `placeholder` as a
field label.

## Contractions and person

Product UI, landing pages, and 404 copy may use common contractions (`don't`,
`isn't`, `can't`, `you're`) only when consistent across the entire screen or
translation dictionary. Never mix contracted and uncontracted variants (such as
`isn't` with `is not`) in one screen or dictionary, and never contract a noun
with a verb (`the CLI's copying`). Keep uncontracted forms in technical docs
and API specs.

Use `I`, `me`, or `my` only inside interactive user-consent or preference labels
(`Remember my choice`, `Notify me`, `I agree`), never in docs or error messages.

## Plurals and placeholders

Follow CLDR English plural categories:

- **Cardinal**: `one` covers exact integer `1` (`1 item`); `other` covers
  everything else, including `0` and all decimals (`0 items`, `0.5 seconds`,
  `1.0 inches`, `2 items`).
- **Ordinal**: `one` (`1st`, `21st`), `two` (`2nd`, `22nd`), `few` (`3rd`,
  `23rd`), `other` (`0th`, `4th`-`20th`).

Avoid brittle strings such as `1 item(s)` when runtime plural rules apply.
Preserve placeholder names and counts, keep intentional spaces when adjacent
keys depend on them (or flag concatenated fragments for refactoring), and test
both short and realistic long substitutions for overflow.

See [worked UI examples](../examples/ui-before-after.md) for concrete fixes.
