# Punctuation and numerals

## Punctuation

Follow the destination's editorial and encoding policy. In Mandarin prose use
the appropriate sentence terminator and use a Mandarin comma for a clause
boundary. Use &#x987F;&#x53F7; for a compact enumeration of coordinated items when the
enumeration calls for it. Use a colon to introduce an actual explanation,
list, or quotation in Mandarin copy where the destination allows it.
Chinese title marks delimit the titles that the chosen editorial standard
treats that way. Keep quote nesting consistent.

Protect code punctuation, decimals, CLI flags, URLs, YAML structure, JSX
attributes, and exact UI literals. Where the repo restricts some characters,
use the form the locale already uses or rephrase. JustUI's rules and tests
are in the [profile](justui-profile.md).

## Numerals and ranges

Use Arabic numbers for measurements, statistics, and precise technical
values. Use Han numerals in fixed phrases and suitable colloquial estimates
such as &#x4E09;&#x56DB;&#x6B21;. Pick a consistent representation for numbers with the same
function. In Han numerals, &#x96F6; serves quantities and &#x3007; serves numbering
positions such as the zero in a year written digit by digit. Preserve versions,
units, percentages, and API values exactly. Make both bounds of a range clear,
for example 10% &#x81F3; 20% when appropriate.

## Mixed scripts

Treat spacing in source and in rendered text as separate decisions. Follow
local spacing conventions around a Latin term in running prose. Keep
identifiers and numeric formats copyable. A number immediately before a
classifier, such as 3&#x6761;, can be idiomatic. Review it in context. CSS
`text-autospace` concerns layout and is not a reason to add spaces inside
technical tokens. [Standards and typography sources](bibliography.md)
