# Docs and Chunking Before-After Examples

Compare truncated documentation, missing deliverable counts, and broken chunking
against complete docs tables and deterministic pause/resume handoffs.

## Comparison table

| Case                          | Broken draft behavior                                                                                          | Complete output behavior                                                                                  | Why                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Truncated options table       | Lists 2 flags and finishes row 3 with `\| ... \| ... \|` plus prose `remaining options omitted for brevity`    | Documents every flag, default value, and constraint in uniform table rows                                 | Tables serve as lookup references; dropped rows force readers back into raw source code   |
| Multi-file prompt compression | Writes files 1 and 2 in full, then compresses files 3 and 4 into skeletons with `// implement validation here` | Writes each file sequentially to disk at full quality, or pauses after complete file 2 of 4               | Quality decay across later files silently breaks compilation and downstream callers       |
| Mid-fence chat truncation     | Stops inside an open code fence or follows with `Let me know if you want me to continue`                       | Closes the active file/fence completely and ends with the exact `[PAUSED - X of Y complete...]` marker    | Unclosed fences corrupt Markdown rendering and ambiguous pause lines prevent clean resume |
| Partial deliverable count     | User asks for 5 component specs; response emits 3 and closes with `similarly for the remaining two components` | Locks deliverable count `5` up front, emits all 5 specs or pauses at `3 of 5` with explicit resume target | Silent deliverable drops violate the user contract and fail ledger verification           |
| Duplicate recap on continue   | Repeats file 1 summary and re-explains imports before writing file 3                                           | Starts directly at the named resume target (`file 3`) with zero recap                                     | Eliminates token waste and duplicate headings when concatenating chunked deliverables     |

## Clean paused chat chunk example

When chat output exceeds a single response budget (and disk writes are not the
target), stop only after a complete top-level artifact and outside all fences:

```markdown
### Deliverable 2 of 4: `packages/cli/src/config.rs`

[complete runnable file emitted inside closed fence]

[PAUSED - 2 of 4 complete. Send "continue" to resume from: packages/cli/src/registry.rs]
```

And on `"continue"`, begin immediately with Deliverable 3 of 4 (`packages/cli/src/registry.rs`)
without repeating introductions or already-completed files.

## Complete docs reference table example

| Flag         | Type      | Default | Effect                                                                    |
| ------------ | --------- | ------- | ------------------------------------------------------------------------- |
| `--file`     | `string`  | none    | Inspect an explicit regular file; repeatable for multiple files           |
| `--dir`      | `string`  | none    | Recursively inspect regular text files under a directory                  |
| `--stdin`    | `boolean` | `false` | Read output text from standard input (pair with `--ext` for syntax rules) |
| `--changed`  | `boolean` | `false` | Inspect staged, unstaged, and untracked git worktree files against `HEAD` |
| `--ref`      | `string`  | none    | Inspect tracked blobs from a git commit or ref without touching worktree  |
| `--manifest` | `string`  | none    | Verify expected deliverables, symbols, and JSON keys from a spec file     |
| `--strict`   | `boolean` | `false` | Promote `WARN` findings (such as ticketed `TODO(#123)`) to exit code `1`  |
| `--ascii`    | `boolean` | `false` | Fail on any byte above `0x7F` in addition to hidden Unicode controls      |
| `--json`     | `boolean` | `false` | Emit structured JSON (`schemaVersion: 1`) instead of Markdown             |
