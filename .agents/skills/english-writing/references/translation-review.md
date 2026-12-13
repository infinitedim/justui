# Translation and editorial review

## Review sequence

1. **Source and context**: Read the full source segment (draft English or
   non-English source) with its heading, UI surface, and surrounding section.
   For product copy, inspect the relevant code or widget behavior when a term
   denotes a control label, CLI flag, or runtime state.
2. **Logical, modal, actor, and identifier audit**: Compare source and target
   assertions. Verify actor vs patient, polarity (negation), obligation vs
   capability (`must`/`can`/`should`, RFC `MUST`/`MAY`), quantity and CLDR
   plural rules, scope, causality, temporal order, conditions, routes,
   placeholder names/counts, and code identifiers.
3. **English syntax, L1-calque, and translationese audit**: Inspect Theme/Rheme
   flow, clause depth, natural collocation, and register. Unpack nominalizations
   and fix translationese or L1 calques while preserving necessary passive
   focus, conditions, and technical precision.
4. **Continuous UX and punctuation pass**: Read the full procedure, error
   summary plus inline message, or screen end-to-end. Confirm one-term-per-concept
   consistency, uniform contractions within the screen or dictionary, clear
   next actions, and the ASCII punctuation and numeral rules.

If the source itself is ambiguous, verify actual runtime behavior and existing
terminology first. If ambiguity remains, keep it intact or flag the decision
rather than guessing.

## Translationese and calque signals

Watch for predictable machine-translation and bilingual transfer patterns:

- **Translation universals & MT smoothing** (`Baker 1993`, `Vanmassenhove
  2021`): over-explicit transitions (`moreover`, `furthermore`), generic
  high-frequency phrasing replacing exact terms, and flattened registers.
- **Syntactic translationese** (`Kunilovskaya 2026`): overused coordinating
  conjunctions, excessive copulas (`is`, `are`, `be`), epistemic hedges
  (`perhaps`, `at least`), and sprawling prepositional phrases where English
  prefers compact noun-noun compounds (`configuration file`) or direct verbs.
- **Indonesian (`id` -> `en`) L1 calques** (`Putriani 2020`, `Septiana 2020`,
  `Kusdianty 2017`): omitted or wrong articles (`a`/`an`/`the`), false
  passives (`is designed to`, `is used to`), timeless `will` on constant
  behavior, `Setup` used as a verb, plural `-s` omissions, and `which`/`who`
  slips from *yang*.
- **Fragmented UI strings**: concatenated translation keys that split one
  sentence across fragments or hide spaces; flag the key split for refactoring
  instead of forcing broken word order.

## Findings

Separate review comments into two explicit buckets:

- **Meaning or contract**: Changes in agency, scope, count, plural rule,
  polarity, modality, logical conditions, technical behavior, placeholder
  integrity, or source encoding/syntax rules. Cite file location and source
  or code evidence.
- **Editorial**: Awkward phrasing, L1 calques, filler, mixed contractions, or
  inconsistent style with intended meaning intact. Supply a concrete rewrite
  when requested.

Run a manual contextual review even when automated copy checks pass. See
[review edge cases](../examples/review-edge-cases.md) for borderline decisions.
