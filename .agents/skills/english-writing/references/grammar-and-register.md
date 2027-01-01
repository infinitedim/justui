# Grammar and register

Choose register by audience and communicative purpose.

| Deliverable    | Register defaults                                                         |
| -------------- | ------------------------------------------------------------------------- |
| Developer docs | Neutral instructional prose, concrete verbs, active default, uncontracted |
| Product UI     | Short direct actions and states, consistent contractions per screen/dict  |
| Normative spec | Explicit actors, RFC 2119/8174 modal caps, uncontracted                   |

## Information flow and clause complexity

Apply Halliday Theme/Rheme and Given-before-New: place known context (`Given`)
at the start of the sentence (`Theme`), and put the new action, constraint, or
result (`New`) in the `Rheme`. Unpack nominalizations into direct verbs
(`Stolterfoht 2010`: `perform validation of` -> `validate`, `make a
configuration of` -> `configure`) so actors and causes stay explicit.

Minimize working-memory load (`Martinez, Mollica & Gibson 2022`). Center-embedded
clauses inflict the steepest comprehension and recall penalty, so aim for one
idea and one primary verb per sentence. Put conditions before the main action
(`If the check fails, ...`), split stacked `if` or exception chains, and avoid
noun stacks longer than three words.

## Voice, tense, and modals

Default to active voice in procedures and feature descriptions. Use passive
voice intentionally when: (1) the patient or component is the Given discourse
Theme (`The preset is written to disk.`), (2) errors or warnings must avoid
blaming users (`The path cannot be resolved.`), or (3) the actor is irrelevant
(`Ferreira 2021`, `Minton 2015`). Ban hollow expletives and false passives
(`is designed to`, `can be used to`, `is used for`).

Use present simple for timeless system behavior, synchronous API calls, and
immediate UI updates (`The CLI writes...`, `Selecting opens...`). Reserve
future `will` strictly for genuinely delayed or asynchronous outcomes; never
use `will` for static facts and ban hypothetical `would`. Use lowercase `must`,
`can`, `should`, and `may` in ordinary prose; reserve ALL-CAPS `MUST`,
`MUST NOT`, `SHOULD`, and `MAY` strictly for formal RFC 2119/8174 contracts.

Negation imposes processing overhead unless licensed by discourse informativity
or an active Question Under Discussion (`Xiang 2020`). Default to affirmative
constraints (`Set timeout > 0`), reserving negative forms for critical
prohibitions or violated expectations (`Does not modify existing files.`). Avoid
double negatives.

## Pronouns, word choice, and L1 interference

Address developer readers as `you`/`your` or with bare imperatives; reserve
`user` for end users of the built software. Ban `Let's` and corporate
`we`/`our`/`us` in docs; restrict `I`/`me`/`my` to interactive UI consent
controls.

Cut filler, hype, and Latin abbreviations: `simply`, `easily`, `seamlessly`,
`premium`, `maximum performance`, `please note`, `at this time`, `in order to`
(use `to`), `allows you to` (use `lets you`), `and/or`, `e.g.` (`for example`
or `such as`), `i.e.` (`that is`), and `etc.`.

Guard against Indonesian (`id` -> `en`) L1 transfer:

- Use `Set up` as a verb (`Setup` is only a noun or prenominal modifier).
- Check missing or wrong articles (`a`, `an`, `the`), number `-s`, and copula +
  bare verb errors (`Septiana 2020`, `Putriani 2020`).
- Resolve `which`/`who`/`that` mismatches from invariant _yang_ (`Kusdianty
2017`): `who` for people, `which`/`that` for things, comma before
  non-restrictive `which`.

See [the bibliography](./bibliography.md) for empirical linguistics and style
sources.
