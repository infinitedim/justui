# Long Output and Chunking

Large deliverables fail most often near the end of generation when models
compress remaining items into placeholders to stay under a single response
window. Avoid chat-window truncation by writing complete files through tools,
and apply a deterministic pause/resume protocol when multi-turn chat output is
unavoidable.

## Tool-first delivery over chat dumps

When working in a repository with file and shell tools:

1. **Write complete files directly to disk**: use file-creation and edit tools
   to write one complete, verified artifact at a time instead of dumping huge
   multi-file listings into chat.
2. **Avoid redundant chat repetition**: after writing and verifying complete
   files on disk, summarize file paths, symbol changes, and exact check results
   in chat rather than echoing 500-line files unless the user asks for inline
   code.
3. **Never trade tool writes for stubs**: if a multi-file task is large,
   complete each file in full sequentially across tool calls and verify each
   unit before moving to the next.

## Preventing end-of-context panic compression

Watch for early warning signs of context or output-token pressure:

- Shrinking docstrings, comments, or validation in the last files of a batch.
- Collapsing repeated switch arms, translation entries, or test cases into
  `// similar for remaining items`.
- Skipping negative/error test cases after writing happy-path tests.
- Jumping straight to a premature conclusion or "Next steps" list.

When any of these pressures appear, **stop extending the current chunk**, finish
the active structural unit cleanly, and either continue in the next tool call or
pause cleanly at a verified boundary.

## Clean syntactic breakpoints

When chunking a long chat response across multiple turns, stop only at a clean
top-level boundary:

| Artifact type       | Valid breakpoint                                    | Forbidden breakpoint                                  |
| ------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| Multi-file chat out | End of a complete file, after its closing fence     | Halfway through a file with `// rest of file follows` |
| Single large file   | End of a complete top-level class, function, or mod | Inside an unclosed function, brace block, or string   |
| Markdown / docs     | End of a complete section (`## ...`) or table       | Inside an open fenced code block (` ``` ` / `~~~`)    |
| Structured data     | End of a complete JSONL/NDJSON record or file       | Inside an open JSON object `{...` or array `[...`     |

Verify before ending a paused response:

- Every opened code fence (` ``` ` or `~~~`) is closed before the pause line.
- Every emitted function, class, or record in the chunk is syntactically valid
  and free of placeholders.
- No partial line or dangling opening delimiter remains before the marker.

## Deterministic pause and resume protocol

Use this exact plain ASCII marker on its own line at the very end of a paused
chat response (never inside a code fence):

```text
[PAUSED - X of Y complete. Send "continue" to resume from: <next deliverable or section>]
```

Contract rules:

1. **`X` and `Y` integers**: `X` is the exact count of completed ledger items
   (`1 <= X < Y`), and `Y` is the locked total deliverable count.
2. **Concrete resume target**: name the exact next file path, function name, or
   section heading after `resume from:`.
3. **Zero-recap continuation**: when the user replies `"continue"`, start
   immediately at the named target without repeating prior files, restating
   introductions, or re-explaining finished sections.
4. **Idempotent final check**: after chunk `Y of Y` finishes, cross-check all
   `Y` deliverables against the initial ledger and run `check_output.mjs` on the
   assembled output.
