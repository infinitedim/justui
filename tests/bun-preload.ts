import { mock } from "bun:test";
import { createRequire } from "node:module";
import { defineDocs } from "../apps/docs/test/mocks/fumadocs-mdx-macro";

// Match the Fumadocs macro alias in the docs Vitest configuration.
const docsRequire = createRequire(
  new URL("../apps/docs/package.json", import.meta.url),
);
mock.module(docsRequire.resolve("fumadocs-mdx/macro"), () => ({ defineDocs }));

// Keep tests offline unless they install a more specific fetch mock.
Object.defineProperty(globalThis, "fetch", {
  value: mock(async () => new Response("{}", { status: 404 })),
  configurable: true,
  writable: true,
});
