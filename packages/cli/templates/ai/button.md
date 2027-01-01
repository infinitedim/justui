### Button after justui add button

Inside a widget below JustThemeProvider, with an onSave callback:

```dart
import 'package:flutter/widgets.dart';
import 'package:{package}/core/just_ui_core.dart';
import '{button}';

Widget saveButton(BuildContext context, VoidCallback onSave) {
  final JustSpacingScheme spacing = context.justSpacing;
  return Padding(
    padding: .all(spacing.md),
    child: JustButton(
      label: 'Save',
      variant: .primary,
      size: .md,
      onPressed: onSave,
    ),
  );
}
```
