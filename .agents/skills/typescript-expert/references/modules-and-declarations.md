# Modules and declarations

Use this reference for resolution errors, aliases, ESM/CJS, exports,
declaration emit, and consumer compatibility. Begin with the host that
actually resolves an import. The compiler models that host.

## Choose the host before changing config

| Consumer or host               | What to verify                                                                                                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bundled application            | Inspect bundler entry points, aliases, conditions, and TypeScript's `bundler` model. Run the build as well as the checker.                                                       |
| Node running JavaScript output | Use the Node module mode that fits the supported runtime. Check package `type`, `.mjs`/`.cjs`, and exact relative file extensions.                                               |
| Node running TypeScript source | Check the deployed Node version, `.ts`/`.mts`/`.cts` rules, explicit extensions, and erasable syntax. Type stripping alone performs no type-check.                               |
| Published library              | Check the installed artifacts in supported consumers. Node consumers may reject extensionless imports preserved in declarations even when a bundler erased them from JavaScript. |

Use `import type` and `export type` where the symbol has no required runtime
binding. With `verbatimModuleSyntax`, review module format and imports at the
same time. Use a separate side-effect import when loading the module is
intentional. Identify the producer and loader before changing inside-package
imports between ESM and CJS.

## Diagnose one import

1. Reproduce the failure from the package that owns the importing file.
   Record the specifier, file extension, nearest package `type`, selected
   config and host.
2. Inspect compiler resolution, including conditional `exports` or
   `imports`, declaration files and workspace links. Use `--traceResolution`
   only when the selected path is unclear. See [diagnostics](diagnostics-and-performance.md).
3. Verify that the runtime or bundler selects the corresponding JavaScript
   artifact. `paths` influences compiler resolution and leaves emitted
   specifiers intact. A host mapping must exist independently when an alias
   must resolve at runtime. Prefer documented entry points over deep imports.
4. If declaration emit exposes a private or non-portable type, reproduce
   with declaration emission. Export or name the appropriate public type,
   and inspect the generated declaration. A type-only import cannot repair
   a runtime cycle by itself if the edge is still needed as a value.

## Verify a package boundary

- Keep JavaScript, declaration files, and export conditions aligned per entry
  point. Dual ESM/CJS packages may need separate matching declarations
  (_.d.mts and _.d.cts). Inspect the packing output and run a minimal consumer
  for each supported module kind.
- Use `isolatedModules` to flag constructs that are unsafe with single-file
  transpilation. `isolatedDeclarations` asks for export annotations suitable
  for single-file declaration generation. A fast emit path still needs an
  independent type-check.
- Module augmentations describe verified behavior of an existing module.
  When dependencies lack declarations, provide a minimal accurate declaration
  for what the project actually uses. Choose the declaration form that matches
  its real exports. Check that augmentation scope does not replace vendor
  declarations by accident.

[Modules reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html)
| [Choosing compiler options](https://www.typescriptlang.org/docs/handbook/modules/guides/choosing-compiler-options.html)
| [Declaration file templates](https://www.typescriptlang.org/docs/handbook/declaration-files/templates/module-d-ts.html)
| [Node TypeScript support](https://nodejs.org/api/typescript.html)
