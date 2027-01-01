# CLI, filesystem, and subprocess contracts

Use for CLI behavior, paths, project mutations, file replacement, locks, or
external processes. Identify the supported operating systems and the
guarantee promised to callers before changing code.

## Preserve and verify the command contract

- Keep parsing, execution, and exit mapping separate enough to test. Preserve
  explicit flags, config precedence, diagnostics, and stable machine output.
  Put a command's primary data on stdout and progress on stderr. In JSON
  mode keep stdout parseable and preserve schema and status expectations.
  Apply TTY behavior to the relevant stream.
  [Rust CLI Book](https://rust-cli.github.io/book/)
  [CLI Guidelines](https://clig.dev/)
- Define which reads, fetches, caches, and filesystem effects a dry run may
  perform. Derive the preview and the actual write from the same ordered plan.
  Recheck relevant assumptions before writing. Define identical, locally
  edited, missing, and concurrently modified inputs. Follow local non-TTY
  confirmation policy, including the user's explicit decisions.
- Test exit codes, stream separation, output order, config precedence, repeated
  runs, dry-run filesystem effects, and local edits. Use native runners for
  terminal, path, file replacement, and process contracts.

## Check paths before opening or mutating files

- Treat portable logical names separately from native `Path` and `OsStr`.
  Validate logical path syntax independently of the host. Reject ambiguous
  separators and parent/root/prefix forms required by policy. Account for
  Windows drive-relative, UNC, and reparse-point behavior, case and
  normalization collisions, and reserved destination names. Convert paths to
  display strings only for diagnostics. `Path::join` can replace all or
  part of the base.
  [Rust Path](https://doc.rust-lang.org/std/path/struct.Path.html)
  [Windows naming](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file)
- Match the threat model. Canonicalization is a snapshot and may need an
  existing path. Lexical validation and preflight checks leave a race if a
  parent can change between validation and use. Use authorized handle-relative
  or equivalent OS primitives where required. Prefer a directory with an
  adequate ownership boundary when equivalents are unavailable. Verify via
  benign alias and link fixtures on supported platforms.
  [Linux openat2](https://man7.org/linux/man-pages/man2/openat2.2.html)

## Plan visibility, consistency, and durability

| Operation               | Required reasoning                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a new leaf       | Use `create_new(true)` when no-clobber is the intended contract. Parent traversal needs its own guarantee.                                                                                                                            |
| Publish a single file   | Stage bounded, validated bytes in the destination filesystem. Keep restrictive temp permissions and choose a suitable no-clobber or replacement primitive. Check platform constraints and behavior when destination handles are open. |
| Report crash durability | Handle short writes and propagate flush errors. Apply file sync and any directory-entry sync the platform/filesystem needs for the stated crash contract. A failure after replacement can leave new data visible.                     |
| Commit multiple paths   | Prefer one publish boundary if the layout supports it. Otherwise design for interruption with preconditions, recovery information, and an idempotent recovery path proportionate to the impact.                                       |
| Coordinate writers      | Lock a stable object that remains distinct from replaced files. Check duplicate handles, process and filesystem lock behavior, the compiler floor, and lock ordering. Other writers must cooperate for this coordination to work.     |

Exercise a conflict, a failed final write or sync, interruption around
publication, and a retry after recovery. Cross-compilation only provides
build evidence for this contract.
[OpenOptions](https://doc.rust-lang.org/std/fs/struct.OpenOptions.html)
[File locks](https://doc.rust-lang.org/std/fs/struct.File.html#method.lock)
[rename](https://doc.rust-lang.org/std/fs/fn.rename.html)
[Linux fsync](https://man7.org/linux/man-pages/man2/fsync.2.html)
[Windows ReplaceFile](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-replacefilew)

## Account for the child's full lifetime

Use a trusted executable with a deliberate search path, native argument
strings, controlled working directory, and needed child-specific environment.
Check option handling, especially filenames beginning with hyphens, and batch
or command-interpreter semantics on Windows. Prefer explicit argv with a
receiving program whose parsing is known. Keep secrets out of arguments and
diagnostics. [Command](https://doc.rust-lang.org/std/process/struct.Command.html)
[Process portability](https://doc.rust-lang.org/std/process/index.html#windows-argument-splitting)

Handle spawn failure and exit status separately. Close stdin when the child
expects EOF, drain captured streams concurrently with bounded storage, and
wait/reap on every applicable path. On timeout terminate and then wait.
Descendants can keep a pipe open after direct-child exit. Specify the necessary
process-group or job-object contract and test it with a controlled fixture.
[Child](https://doc.rust-lang.org/std/process/struct.Child.html)
[Windows Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)
