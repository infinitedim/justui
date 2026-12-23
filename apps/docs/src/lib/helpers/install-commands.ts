/**
 * Splits a command into display segments. A line may break only between
 * segments: after a space, or after a `/` that does not start `//`. Spaces
 * end a segment, so no wrapped line starts with one. A trailing pipe
 * (`| sh`, `| iex`) stays one segment. Rendered with `white-space: pre`
 * per segment, the joined text equals the command exactly.
 */
export function commandSegments(command: string): readonly string[] {
  const pipe = /\| \w+$/.exec(command);
  const head = pipe ? command.slice(0, pipe.index) : command;
  const segments = head
    .split(/(?<= )|(?<=\/)(?!\/)/)
    .filter((segment) => segment.length > 0);
  return pipe ? [...segments, pipe[0]] : segments;
}
