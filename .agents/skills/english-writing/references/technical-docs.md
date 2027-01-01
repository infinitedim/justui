# Developer documentation

## Document modes (Diataxis)

Keep the four documentation modes separate so intent and lookup stay clear.

| Mode         | Focus                  | Write                                        |
| ------------ | ---------------------- | -------------------------------------------- |
| Tutorial     | Learning by doing      | Guided steps with safe, repeatable outcomes  |
| How-to guide | Solving a real task    | Goal-driven steps for a working practitioner |
| Reference    | Consulting facts       | Austere, neutral API, CLI, or token specs    |
| Explanation  | Building understanding | Context, trade-offs, and architecture why    |

Mixing tutorials with how-to guides overwhelms learners with edge-case choices
and slows practitioners down. Mixing reference with explanation scatters
conceptual reasoning and obscures lookup facts.

## Procedures

Introduce every list or procedure with a complete sentence. End the lead-in
with `:` when the list follows immediately, or `.` when a note sits between
them. Use numbered steps (`1.`, `2.`, with `a.`, `b.` sub-steps) for sequences
and bullets for nonsequential options or prerequisites. Avoid single-item lists
except single-step procedures, which take prose or one bullet instead of `1.`.

State the condition, location, or prerequisite before the action (`On the
Design tab, select...`). Give each step one actor and one main action, and
clarify whether the user or system runs follow-up work. Use input-neutral verbs
(`Select`, `Choose`, `Open`, `Close`, `Go to`, `Clear`, `Select and hold`). Use
`Tap` only for mobile-specific touch gestures, and ban `Click` on
multi-platform controls. Keep sentences short and paragraphs at most 150 words.

Preserve copyable commands, flags, paths, and identifiers in inline code. Bold
exact UI control names in procedural instructions without extra trailing
punctuation. Keep code sample literals in their source language unless the
product explicitly treats them as localizable.

## Headings

Use sentence case and one unique H1 per document; do not repeat the page
`title` as `# Title` inside the body when the host framework renders it. Start task headings
with a bare imperative verb (`Set up`, `Add`, `Create`, not `Setup`, `Adding`,
or `Creating`). Use non-`-ing` noun phrases for conceptual headings (`Token
resolution`, not `Resolving tokens`), and prefix optional sections with
`Optional:`.

Omit trailing `:` and `.` on headings. Keep sibling headings grammatically
parallel. Include at least two subheadings under a parent section or none at
all, and put introductory text between consecutive headings.

## API descriptions

Begin reference pages with a 5-20 line runnable example. Open member and
method descriptions with the symbol role in third-person singular present
(`Creates...`, `Returns...`, `Controls...`), followed by behavior, constraints,
defaults, and named actors for callbacks or affected children.

Explicitly distinguish optional vs required, absent vs `null`, enabled vs
available, and `can` vs `must`. Never pluralize raw class identifiers (`Widget
objects`, not `Widgets` when referring to type instances). Keep uncontracted
forms (`does not`, `cannot`) across technical docs and API specs. Use callouts
sparingly and never stack adjacent or nested notices.

Check [the glossary](./glossary.md) for canonical terms and
[worked docs examples](../examples/docs-before-after.md) for rewrites.
