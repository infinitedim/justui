import { constants } from "node:fs";
import { open, stat } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";
import type { BigIntStats } from "node:fs";

function sameSnapshot(first: BigIntStats, second: BigIntStats) {
  return (
    first.dev === second.dev &&
    first.ino === second.ino &&
    first.size === second.size &&
    first.mtimeNs === second.mtimeNs &&
    first.ctimeNs === second.ctimeNs
  );
}

export async function readChunks(
  file: FileHandle,
  size: number,
  consume: (chunk: Buffer) => void,
) {
  const buffer = Buffer.allocUnsafe(Math.min(64 * 1024, Math.max(size, 1)));
  let remaining = size;
  while (remaining > 0) {
    const { bytesRead } = await file.read(
      buffer,
      0,
      Math.min(remaining, buffer.length),
    );
    if (bytesRead === 0) throw new Error("file changed while reading");
    consume(buffer.subarray(0, bytesRead));
    remaining -= bytesRead;
  }
  const { bytesRead } = await file.read(buffer, 0, 1);
  if (bytesRead !== 0) throw new Error("file changed while reading");
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if ("code" in error && error.code != null) return String(error.code);
  return error.message;
}

export async function readRegularFile<T>(
  path: string,
  flag: string,
  inspect: (file: FileHandle, size: number) => Promise<T>,
): Promise<T> {
  try {
    const found = await stat(path, { bigint: true });
    if (!found.isFile()) throw new Error("expected a regular file");

    // A replacement FIFO must not block open on hosts that support this flag.
    const file = await open(
      path,
      constants.O_RDONLY | (constants.O_NONBLOCK ?? 0),
    );
    try {
      const before = await file.stat({ bigint: true });
      if (!before.isFile() || !sameSnapshot(found, before)) {
        throw new Error("file changed before reading");
      }
      const size = Number(before.size);
      if (!Number.isSafeInteger(size))
        throw new Error("file size exceeds the supported integer range");
      const result = await inspect(file, size);
      if (!sameSnapshot(before, await file.stat({ bigint: true }))) {
        throw new Error("file changed while reading");
      }
      return result;
    } finally {
      await file.close();
    }
  } catch (error) {
    throw new Error(`--${flag}: ${errorMessage(error)}`, { cause: error });
  }
}
