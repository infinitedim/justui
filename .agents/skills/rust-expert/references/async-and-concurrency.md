# Async and concurrency

Use when scheduling I/O or CPU work, changing task ownership, coordinating
shared state, or designing a cancellable API.

## Choose the execution model from the workload

| Workload                                          | Practical default                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Naturally serial command with no overlapping work | Keep existing blocking I/O if it fits the responsiveness contract.                                                                    |
| Independent I/O that benefits from overlap        | Use the project's runtime, bounded concurrency, and explicit operation deadlines.                                                     |
| Sustained CPU work                                | Use a measured, bounded pool or the project's CPU scheduler. Keep CPU-heavy work off async executor workers.                          |
| Finite blocking API in an async path              | Use the runtime's blocking adapter. Bound work before submitting it. Keep stop and result handling explicit for already started work. |
| Long-lived resource that serializes operations    | Give it one owner and use a bounded queue with an explicit full/shutdown policy.                                                      |

Scope synchronous lock guards to short nonawaiting sections. Move I/O outside
the guard or assign resource ownership to a task. Use an async lock when a
genuinely suspending critical section requires it and the contention model is
acceptable. Establish lock order. Avoid waiting for work that needs a permit
held by the current unit. Bound task, queue, and byte counts to fit the
resources involved.
[Tokio runtime](https://docs.rs/tokio/latest/tokio/runtime/)
[Tokio mutex](https://docs.rs/tokio/latest/tokio/sync/struct.Mutex.html)
[Tokio semaphore](https://docs.rs/tokio/latest/tokio/sync/struct.Semaphore.html)

## Give in-flight work an owner

- Define who spawns, joins, and reports errors. A dropped Tokio
  `JoinHandle` detaches the task. A running `spawn_blocking` closure
  generally survives a task abort. Carry a stop token or other cooperative
  boundary when work must terminate. On shutdown stop admissions, signal
  owners, finish or discard buffered work according to the contract, and
  observe task completion.
  [JoinHandle](https://docs.rs/tokio/latest/tokio/task/struct.JoinHandle.html)
  [spawn_blocking](https://docs.rs/tokio/latest/tokio/task/fn.spawn_blocking.html)
  [Graceful shutdown](https://tokio.rs/tokio/topics/shutdown)
- Check the specific API's cancellation contract and the operation's own
  commit point. `select!` can drop losing branch futures after they make
  progress. Restarting `write_all` from the original slice after partial
  progress can repeat bytes. Retain a caller-owned offset or use a documented
  progress-preserving API such as `write_all_buf` with the same retained
  buffer cursor. For a staged file, define when cancellation is still
  accepted relative to publication.
  [Tokio select](https://docs.rs/tokio/latest/tokio/macro.select.html)
  [AsyncWriteExt](https://docs.rs/tokio/latest/tokio/io/trait.AsyncWriteExt.html)
- Describe fairness, ordering, and atomicity guarantees only as required.
  Choose ownership transfer or a mutex before a custom atomic protocol.
  For an atomic flag or counter, check target atomic widths and what state
  the ordering must publish. `Relaxed` operations provide atomicity for
  that atomic's state and impose no ordering on unrelated memory.
  [Atomic portability](https://doc.rust-lang.org/std/sync/atomic/)
  [Atomic ordering](https://doc.rust-lang.org/std/sync/atomic/enum.Ordering.html)

## Verify public and runtime behavior

Match async trait syntax to MSRV and decide independently whether the
returned future must be `Send` and whether callers need dynamic dispatch.
`tokio::spawn` requires its future and output to meet `Send + 'static`
bounds on either runtime flavor. Move owned data where appropriate.
Use local tasks for non-`Send` work. Choose static dispatch or a
dyn-compatible boxed future according to the API's needs.
[Async in traits](https://blog.rust-lang.org/2023/12/21/async-fn-rpit-in-traits/)
[Tokio spawn](https://docs.rs/tokio/latest/tokio/task/fn.spawn.html)

Compile the actual caller form. Drive a deterministic short or pending
write, then cancel and assert the exact final bytes after retry. Test queue
pressure, capacity return, active work at shutdown, and error propagation
from the owner. An acceptance test should detect detached work or
publication beyond the promised boundary.
