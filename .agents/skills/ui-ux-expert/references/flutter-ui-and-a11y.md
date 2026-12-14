# Flutter UI Architecture, Semantics, and Adaptive Accessibility

Portable Flutter 3.x UI ergonomics, accessibility tree, keyboard traversal,
adaptive layout, and widget-test verification contract. This reference
complements `flutter-expert` (which owns rebuild isolation, slivers,
`CustomPainter`/shaders, SIMD, FFI, and Wasm bundle performance) and omits
generic state-management boilerplate (Bloc/Riverpod).

---

## 1. Semantics Tree Control

Standard Flutter controls (`Text`, `FilledButton`, `CheckboxListTile`, `Slider`)
emit native accessibility nodes. Do not wrap already-accessible standard
widgets in redundant `Semantics` nodes; add or prune semantics where custom
composition, `GestureDetector`, or `CustomPaint` breaks screen-reader clarity.

| Widget             | Purpose                                                                                                                                          | Watch-Out                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `Semantics`        | Declares traits (`label`, `hint`, `value`, `button`, `header`, `slider`, `toggled`, `checked`, `selected`, `enabled`, `liveRegion`, `container`) | Include `onTap`/`onIncrease`/`onDecrease` or `enabled` state so AT announces interactivity accurately |
| `MergeSemantics`   | Combines icon + label + status rows into one focusable AT node                                                                                   | Never merge sibling nodes with conflicting traits or actions (e.g., two buttons in one row)           |
| `ExcludeSemantics` | Drops decorative icons, dividers, or duplicated text from the tree                                                                               | Never exclude text or interactive controls without an equivalent accessible sibling                   |
| `BlockSemantics`   | Hides earlier nodes in the same semantic container behind modals/drawers                                                                         | Place immediately under the modal barrier so TalkBack/VoiceOver stays inside the overlay              |

### Composite Control Pattern

- Use `Semantics(container: true, ...)` when grouping distinct sub-elements that
  should form a boundary without merging two unrelated buttons.
- Use `MergeSemantics` for list items or toggle rows pairing a static `Text`
  label with a trailing control or decorative leading icon (with the decorative
  icon itself wrapped in `ExcludeSemantics` if purely ornamental):

```dart
MergeSemantics(
  child: Row(
    children: <Widget>[
      const ExcludeSemantics(child: Icon(Icons.notifications_outlined)),
      const SizedBox(width: 12.0),
      const Expanded(child: Text('Push alerts')),
      Switch(value: enabled, onChanged: onChanged),
    ],
  ),
)
```

---

## 2. Flutter 3.x Deprecation Hygiene

Always target modern Flutter 3.x accessibility and state APIs:

| Deprecated API                                     | Deprecated After  | Modern Replacement                                           | Notes                                                                                                                                                                                                             |
| -------------------------------------------------- | ----------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SemanticsService.announce`                        | `v3.35.0-0.1.pre` | Declarative `Semantics(liveRegion: true)`                    | `SemanticsService.sendAnnouncement(View.of(context), ...)` is platform-limited / web-only (`MediaQuery.supportsAnnounceOf(context)`); Android deprecated raw announcement events due to TalkBack queue disruption |
| `Focus.onKey` / `RawKeyboardListener`              | `v3.18.0-2.0.pre` | `Focus(onKeyEvent: (FocusNode node, KeyEvent event) => ...)` | Return `KeyEventResult.handled` or `KeyEventResult.ignored`; check `event is KeyDownEvent`                                                                                                                        |
| `MaterialState` / `MaterialStateProperty`          | `v3.19.0-0.3.pre` | `WidgetState` / `WidgetStateProperty`                        | Handles `hovered`, `focused`, `pressed`, `dragged`, `selected`, `scrolledUnder`, `disabled`, `error`                                                                                                              |
| `MediaQuery.textScaleFactorOf` / `textScaleFactor` | `v3.12.0-2.0.pre` | `TextScaler` via `MediaQuery.textScalerOf(context)`          | Supports OS nonlinear text scaling; compute sizes with `scaler.scale(fontSize)` or clamp via `MediaQuery.withClampedTextScaling(...)` / `scaler.clamp(...)`                                                       |

### Live Region Example (Cross-Platform)

Prefer a stateful widget or conditional status banner wrapped in
`Semantics(liveRegion: true, container: true)` over imperative announcement calls
so TalkBack, VoiceOver, and web ARIA live regions behave consistently:

```dart
if (statusMessage != null)
  Semantics(
    liveRegion: true,
    container: true,
    child: Text(statusMessage!),
  )
```

---

## 3. Focus, Keyboard Traversal, and Shortcuts

### Focus Rings Are Not Automatic

Unlike browser `:focus-visible`, raw `Focus` and `FocusNode` do **not** paint a
visual focus indicator. For custom interactive widgets, use
`FocusableActionDetector` (`onShowFocusHighlight`, `onShowHoverHighlight`,
`onFocusChange`, `shortcuts`, `actions`) and draw an explicit focus ring when
`FocusManager.instance.highlightMode == FocusHighlightMode.traditional` (or when
`onShowFocusHighlight` reports `true`).

### Traversal Order & Modal Scoping

- Wrap dialogs, bottom sheets, and side drawers in `FocusScope` (with
  `autofocus: true` on the primary or dismiss control) paired with
  `BlockSemantics` on the backdrop so `Tab` / `Shift+Tab` stays inside the
  overlay and returns to the invoking node on `Navigator.pop`.
- Control reading order inside complex grids, toolbars, or responsive split
  panes with `FocusTraversalGroup`:
  - `ReadingOrderTraversalPolicy` (default; follows ambient `Directionality`
    for LTR/RTL)
  - `WidgetOrderTraversalPolicy` (strictly widget-tree order when visual
    layout reorders columns)
  - `OrderedTraversalPolicy` + `FocusTraversalOrder(order: NumericFocusOrder(n))`
    (never mix incomparable `FocusOrder` subclasses inside the same group).

### Scoped Shortcuts & Actions

Prefer `Shortcuts` + `Actions` (`CallbackAction<Intent>`) or `CallbackShortcuts`
attached via `Focus` / `FocusableActionDetector` rather than registering global
`HardwareKeyboard.instance.addHandler` listeners. Scoped shortcuts respect the
focused subtree and will not hijack keystrokes while a user types in `TextField`.

```dart
FocusableActionDetector(
  enabled: enabled,
  shortcuts: const <ShortcutActivator, Intent>{
    SingleActivator(LogicalKeyboardKey.enter): ActivateIntent(),
    SingleActivator(LogicalKeyboardKey.space): ActivateIntent(),
  },
  actions: <Type, Action<Intent>>{
    ActivateIntent: CallbackAction<ActivateIntent>(
      onInvoke: (ActivateIntent intent) => onPressed?.call(),
    ),
  },
  onShowFocusHighlight: (bool show) => setState(() => _showFocus = show),
  child: ...,
)
```

Always `dispose()` every owned `FocusNode` and `FocusScopeNode` in
`State.dispose()`.

---

## 4. Touch Targets, Insets, and Adaptive Layout

### Target Sizes & Safe Areas

- **Material default**: `MaterialTapTargetSize.padded` guarantees `48x48` dp
  (`kMinInteractiveDimension = 48.0`), matching Android Accessibility Scanner.
  Keep touch-first controls at that size when customizing tap targets.
- **Cupertino floor**: `44x44` pt (`kMinInteractiveDimensionCupertino = 44.0`).
- On Flutter Web, assess pointer target areas in CSS px. Measure rendered hit
  areas and check the geometry for any undersized target using the spacing
  exception. See [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- Wrap screen edges, bottom toolbars, and floating action bars in `SafeArea`
  (or read `MediaQuery.paddingOf(context)` / `viewInsetsOf(context)`) to prevent
  notch clipping and bezel overshoot on edge gestures.
- Use `EdgeInsetsDirectional`, `BorderRadiusDirectional`, and
  `AlignmentDirectional` for automatic RTL mirroring.

### Aspect-Scoped MediaQuery Reads

Never call monolithic `MediaQuery.of(context)` inside widgets; subscribe only to
the property needed:

- Layout & insets: `MediaQuery.sizeOf(context)`, `paddingOf(context)`,
  `viewInsetsOf(context)`
- Accessibility & user prefs: `MediaQuery.textScalerOf(context)`,
  `disableAnimationsOf(context)`, `platformBrightnessOf(context)`,
  `highContrastOf(context)`, `boldTextOf(context)`,
  `accessibleNavigationOf(context)`, `supportsAnnounceOf(context)`

### Adaptive Breakpoints Without Portrait Locks

- Branch layout structure using `LayoutBuilder` constraints (preferred for
  reusable panes) or `MediaQuery.sizeOf(context)` at Material `600` logical px:
  - Compact (`< 600` dp): single column, bottom `NavigationBar`, modal sheets.
  - Medium/Expanded (`>= 600` dp): `NavigationRail` / `NavigationDrawer`,
    two-pane list-detail.
- Never lock orientation or branch root navigation with `OrientationBuilder`
  alone; foldables, tablets, and desktop windows resize across arbitrary aspect
  ratios regardless of physical orientation.
- Preserve scroll offsets and tab state across breakpoint transitions using
  `PageStorageKey` or hoisted state, and test bottom `NavigationBar` layouts at
  `1.3x-2.0x` text scale because `NavigationBar` does not automatically expand
  height with `VisualDensity` or `TextScaler`.

### Motion Safety

Check `MediaQuery.disableAnimationsOf(context)` in custom `AnimationController`
or implicit animation wrappers: collapse spatial slides/scales to `Duration.zero`
or opacity crossfades while preserving visual state change feedback.

---

## 5. Flutter Web Semantics and Widget Test Verification

### Enabling Semantics on Flutter Web

Flutter Web (`CanvasKit` / `Skwasm`) keeps the shadow semantic DOM disabled by
default until the user triggers the invisible `aria-label="Enable accessibility"`
button. For web apps, embeds, or automated Playwright / axe-core audits, call:

```dart
if (kIsWeb) {
  SemanticsBinding.instance.ensureSemantics();
}
```

### Widget Test A11y Guidelines & Assertions

Always pair widget tests with explicit semantics checks:

```dart
testWidgets('custom button meets semantics and tap target guidelines', (
  WidgetTester tester,
) async {
  final SemanticsHandle handle = tester.ensureSemantics();
  addTearDown(handle.dispose);

  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: Center(
          child: MyActionButton(label: 'Save', onPressed: () {}),
        ),
      ),
    ),
  );

  await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
  await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
  await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
  await expectLater(tester, meetsGuideline(textContrastGuideline));

  expect(
    tester.getSemantics(find.byType(MyActionButton)),
    matchesSemantics(
      label: 'Save',
      isButton: true,
      hasEnabledState: true,
      isEnabled: true,
      hasTapAction: true,
      isFocusable: true,
      hasFocusAction: true,
    ),
  );

  // Verify keyboard Tab traversal and Space/Enter activation
  await tester.sendKeyEvent(LogicalKeyboardKey.tab);
  await tester.pump();
  await tester.sendKeyEvent(LogicalKeyboardKey.enter);
  await tester.pump();
});
```

- **Important `textContrastGuideline` limit**: Flutter's built-in
  `textContrastGuideline` partitions sampled bounding-box pixels into simple
  light/dark buckets; verify text placed over gradients, photos, translucent
  overlays, or custom `CustomPainter` backgrounds manually or with exact
  contrast ratio helpers.
- Test extreme scaling by pumping widgets under
  `MediaQuery(data: MediaQueryData(textScaler: TextScaler.linear(2.0)), child: ...)`
  and confirming zero `RenderFlex` overflow errors.
