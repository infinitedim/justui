# just_ui_tokens

Design system primitives and color engines for JustUI, distributed with the workspace and copied into user projects via the `justui` CLI.

## Features

- **Color engines and schemes**: OKLCH and HSLuv perceptual color engines (`oklch_engine.dart`, `hsluv_engine.dart`), tweens, semantic roles, accessibility contrast utilities, dynamic palette generation, and `JustColorScheme`.
- **Layout and surface scales**: compile-time constants for spacing (`JustSpacing`), border radius (`JustRadius`), breakpoints, and layered elevation shadows.
- **Typography and motion**: type scales, fluid typography helpers, duration constants, and motion curves.
- **Bundled font assets**: `Plus Jakarta Sans` and `IBM Plex Mono` font files under `assets/fonts/` (with OFL license files).

## Requirements

- Dart SDK: `>=3.13.0 <4.0.0`
- Flutter SDK: `>=3.41.0`
- Zero third-party runtime dependencies (Flutter SDK only).

## Usage

Inside the monorepo (`just_ui_core`, `apps/showcase`), import the barrel library:

```dart
import 'package:flutter/widgets.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

final EdgeInsets cardPadding = .all(JustSpacing.lg);
final BorderRadius cardRadius = .all(JustRadius.md);
```

In consumer apps initialized with `justui init`, the CLI copies and adapts token source files into `lib/tokens/`.

## Verification

Run token tests and static analysis from the repo root:

```bash
melos exec --no-flutter --dir-exists="test" -- "dart test"
melos exec --flutter --dir-exists="test" -- "flutter test"
```

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) in the repository root for contribution workflow, coding conventions, and pull request guidelines.
