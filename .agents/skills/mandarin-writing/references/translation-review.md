# Translation review

## Review sequence

1. Read the full English or other source segment with its heading and nearby
   context. For repo copy, check the relevant implementation if the source
   term could denote a user-visible label, code identifier, or state.
2. Compare what the source and target assert. Track actor, affected object,
   polarity, permission or obligation, quantity, scope, cause, sequence, and
   each condition or exception. Compare names, values, routes and placeholders.
3. Review each Chinese segment for clear referents, natural collocation, and
   register. Check repeated subject pronouns, inherited English clause order,
   dense &#x7684; modifiers, and nominalizations. Preserve necessary passive voice,
   conditions, aspect, and focus while smoothing the sentence.
4. Read the translation continuously across the surrounding UI or procedure.
   Check that the same concept keeps the appropriate term and that the user
   can infer the next step. Apply the project's punctuation policy last.

For an ambiguous source, inspect actual behavior and existing terminology. If
the ambiguity remains, retain it or flag the decision for the user.

## Findings

- **Meaning or contract** covers changes in agency, scope, count, modality,
  logical conditions, technical behavior, or preserved syntax. Include the
  location and the source evidence.
- **Editorial** covers cumbersome wording or inconsistent style with the
  intended meaning intact. Include a suggested revision when requested.

Use a manual bilingual review even when the contract checker passes.
[Worked review cases](../examples/review-edge-cases.md)
