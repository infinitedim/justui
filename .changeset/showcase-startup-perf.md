---
"docs": patch
---

Speed up live Flutter showcase loading and repeat visits on the docs site: serve `canvaskit/` from a content-hashed immutable path (`canvaskit/<hash8>/`) to avoid Worker double-fetches and repeat revalidation, add low-priority near-viewport Wasm preloading (`preloadEngine`), switch `PreviewStage` width detection to `useLayoutEffect`, and drop unused `IBMPlexMono-Medium.ttf` from the showcase bundle (`-57.5 KiB` brotli).
