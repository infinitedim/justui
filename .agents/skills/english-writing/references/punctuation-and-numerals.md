# Punctuation and numerals

## Commas, colons, and sentences

Require the serial (Oxford) comma before `and` or `or` in lists of three or
more items (`tokens, components, and themes`). Put a comma after introductory
clauses and before a coordinating conjunction joining two independent clauses
(omit only when both clauses are very short). Never insert a comma inside a
compound predicate (`validates inputs and writes the file`).

Introduce a list or explanation with a colon only after a complete standalone
clause (`Configure these fields:`, not `The fields are:`). Lowercase the word
after a colon unless it opens a full sentence, proper noun, or exact code token.
Avoid semicolons in docs and UI; split long sentences instead. In lists, put
periods on complete sentences and verb-led clauses; omit periods on fragments
of three words or fewer, bare code tokens, or standalone titles.

## Quotes, dashes, hyphens, and links

Use straight ASCII double quotes (`" "`) and straight apostrophes (`'`) only.
Prefer backticks over quotation marks for identifiers, flags, file paths, and
literal tokens. In prose, place commas and periods inside `"..."`; apply the
literal-string exception when quotes mark an exact displayed or typed string by
placing trailing punctuation outside (`Enter "cancel", then select Confirm.`).
Bold UI control names without bolding adjacent punctuation.

Ban Unicode em dashes, en dashes, and Unicode minus signs. Use an unspaced
hyphen `-` for unitless numeric ranges (`8-20 files`, never `from 8-20`), or
repeat the unit with `to` (`12 px to 24 px`). Use commas, parentheses, or
separate sentences for parenthetical breaks, and `-` for negative numbers.

Hyphenate compound modifiers before a noun (`copy-paste workflow`,
`well-designed layout`, `64-bit build`) except `-ly` adverbs and abbreviated
units (`16 px margin`). Leave predicate compounds open after the verb (`The
layout is well designed`), except permanent dictionary forms (`copy-paste`,
`add-on`, `on-premises`). Close common prefixes (`metadata`, `nonempty`,
`reenter`), hyphenating only to prevent ambiguity (`re-sign`, `re-create`),
awkward doubled vowels, or capitalized stems (`non-Dart`).

Write descriptive standalone link text matching the target topic, and place
trailing punctuation outside link syntax (``See the [CLI guide](https://example.com/cli).``).

## Numerals and code protection

Spell out `zero` through `nine` for non-technical counts in general prose,
sentence-leading numbers (`Twelve files changed.`), paired leading modifiers
(`fifteen 20-line files`), and ordinals (`first`, never `firstly`).

Always use digits for: `10` and above, versions (`Flutter 3.50`, `version 1`),
technical counts and measurements (`6 queries per second`, `24 px`, `0.3`),
step/row/page numbers (`step 2`), unspaced percentages (`40%`), unspaced
lowercase dimensions (`24x24`, `48x48`), UI counters (`0 items`), and paired
counts crossing 10 (`6 of 15`). Use US thousands commas at four or more digits
(`2,000`), except four-digit years (`2026`), pixel widths (`1920`), and baud
rates (`9600`).

Protect code fences, inline code, URLs, flags, JSX/MDX attributes, and exact
API tokens (such as `Colors.grey`) from prose punctuation or spelling edits.
Repo-specific encoding rules and checks live in
[the JustUI profile](./justui-profile.md); typography and style sources live in
[the bibliography](./bibliography.md).
