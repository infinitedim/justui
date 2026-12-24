# Terminology decisions

Treat these entries as starting points. Confirm the nearest usages, locate the
exact English referent, and keep runtime identifiers and published names.

| Concept                         | Chinese usage                                        | Boundary or evidence                                                                                    |
| ------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Component                       | &#x7EC4;&#x4EF6;                                     | See `content/docs/cn/components/button.mdx`. Keep stable names such as `JustButton`.                    |
| Widget, in a type or Dart name  | `Widget`                                             | Preserve the exact API identifier. Translate generic narrative descriptions according to their meaning. |
| Badge                           | &#x5FBD;&#x6807;                                     | See `content/docs/cn/components/badge.mdx`. Preserve `JustBadge` in code references.                    |
| Runner on JustUI landing or 404 | &#x8FD0;&#x884C;&#x5668;                             | See `src/lib/constants/not-found-translations.ts`. Preserve product labels such as `Part 404`.                    |
| Theme preset                    | &#x9884;&#x8BBE;                                     | Keep preset IDs, parameter names, and flag spellings intact.                                            |
| Skeleton masking                | &#x9AA8;&#x67B6;&#x906E;&#x7F69; or &#x906E;&#x7F69; | See `content/docs/cn/components/skeleton.mdx`. Keep the masking relationship when explaining it.        |

Paths in the table are relative to `apps/docs`. Use the
[JustUI profile](justui-profile.md) for locale and encoding rules.
