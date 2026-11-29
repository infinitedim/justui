import 'package:flutter/foundation.dart' show DebugPrintCallback;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/radio/just_radio_group.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Aspect-scoped theme isolation', () {
    testWidgets(
      'spacing-only widget and JustRadioGroup do not rebuild on colors or animations change',
      (WidgetTester tester) async {
        final GlobalKey<JustThemeProviderState> providerKey =
            GlobalKey<JustThemeProviderState>();
        int spacingBuilds = 0;
        int colorBuilds = 0;

        await tester.pumpWidget(
          JustThemeProvider(
            key: providerKey,
            lightTheme: .light,
            darkTheme: .dark,
            initialThemeMode: .light,
            child: Directionality(
              textDirection: .ltr,
              child: Column(
                children: <Widget>[
                  Builder(
                    builder: (BuildContext context) {
                      spacingBuilds++;
                      final double gap = context.justSpacing.md;
                      return SizedBox(height: gap);
                    },
                  ),
                  Builder(
                    builder: (BuildContext context) {
                      colorBuilds++;
                      final Color bg = context.justColors.background;
                      return ColoredBox(color: bg, child: const SizedBox());
                    },
                  ),
                  JustRadioGroup<String>(
                    value: 'a',
                    onChanged: (_) {},
                    options: const <JustRadioOption<String>>[
                      JustRadioOption<String>(value: 'a', label: Text('A')),
                      JustRadioOption<String>(value: 'b', label: Text('B')),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );

        expect(spacingBuilds, equals(1));
        expect(colorBuilds, equals(1));

        // Capture rebuilt widget names while changing only colors + animations.
        final List<String> rebuiltLines = <String>[];
        final DebugPrintCallback originalDebugPrint = debugPrint;
        debugPrint = (String? message, {int? wrapWidth}) {
          if (message != null) {
            rebuiltLines.add(message);
          }
        };
        debugPrintRebuildDirtyWidgets = true;
        try {
          providerKey.currentState!.applyTheme(
            light: JustThemeData.light.copyWith(
              colors: JustColors.dark(),
              animations: .reduced,
            ),
          );
          await tester.pump();
        } finally {
          debugPrintRebuildDirtyWidgets = false;
          debugPrint = originalDebugPrint;
        }

        // Spacing-only builder must stay at 1; color builder rebuilds to 2.
        expect(spacingBuilds, equals(1));
        expect(colorBuilds, equals(2));
        expect(
          rebuiltLines.any((String line) => line.contains('JustRadioGroup')),
          isFalse,
        );

        // Changing spacing MUST rebuild both the spacing builder and JustRadioGroup.
        rebuiltLines.clear();
        debugPrint = (String? message, {int? wrapWidth}) {
          if (message != null) {
            rebuiltLines.add(message);
          }
        };
        debugPrintRebuildDirtyWidgets = true;
        try {
          providerKey.currentState!.applyTheme(
            light: JustThemeData.light.copyWith(
              spacing: const FluidSpacingScheme(width: 640.0),
            ),
          );
          await tester.pump();
        } finally {
          debugPrintRebuildDirtyWidgets = false;
          debugPrint = originalDebugPrint;
        }

        expect(spacingBuilds, equals(2));
        expect(
          rebuiltLines.any((String line) => line.contains('JustRadioGroup')),
          isTrue,
        );
      },
    );

    testWidgets(
      'FocusIndicator and JustSkeleton react only to their subscribed aspects',
      (WidgetTester tester) async {
        final GlobalKey<JustThemeProviderState> providerKey =
            GlobalKey<JustThemeProviderState>();

        await tester.pumpWidget(
          JustThemeProvider(
            key: providerKey,
            lightTheme: .light,
            darkTheme: .dark,
            initialThemeMode: .light,
            child: const Directionality(
              textDirection: .ltr,
              child: Column(
                children: <Widget>[
                  FocusIndicator(
                    isFocused: true,
                    borderRadius: .zero,
                    child: SizedBox(width: 24, height: 24),
                  ),
                  JustSkeleton.rect(width: 80, height: 16),
                ],
              ),
            ),
          ),
        );

        final List<String> rebuiltLines = <String>[];
        final DebugPrintCallback originalDebugPrint = debugPrint;
        debugPrint = (String? message, {int? wrapWidth}) {
          if (message != null) {
            rebuiltLines.add(message);
          }
        };
        debugPrintRebuildDirtyWidgets = true;
        try {
          // Updating spacing should rebuild neither FocusIndicator nor JustSkeleton.
          providerKey.currentState!.applyTheme(
            light: JustThemeData.light.copyWith(
              spacing: const FluidSpacingScheme(width: 640.0),
            ),
          );
          await tester.pump();
        } finally {
          debugPrintRebuildDirtyWidgets = false;
          debugPrint = originalDebugPrint;
        }

        expect(
          rebuiltLines.any((String line) => line.contains('FocusIndicator')),
          isFalse,
        );
        expect(
          rebuiltLines.any((String line) => line.contains('JustSkeleton')),
          isFalse,
        );
      },
    );

    testWidgets(
      'readTheme() inside callback returns fresh theme without subscribing widget to rebuilds',
      (WidgetTester tester) async {
        final GlobalKey<JustThemeProviderState> providerKey =
            GlobalKey<JustThemeProviderState>();
        int probeBuilds = 0;
        Color? readPrimary;

        await tester.pumpWidget(
          JustThemeProvider(
            key: providerKey,
            lightTheme: .light,
            darkTheme: .dark,
            initialThemeMode: .light,
            child: Directionality(
              textDirection: .ltr,
              child: Center(
                child: Builder(
                  builder: (BuildContext context) {
                    probeBuilds++;
                    return GestureDetector(
                      key: const Key('read_probe'),
                      behavior: .opaque,
                      onTap: () {
                        readPrimary = context.readTheme().colors.textPrimary;
                      },
                      child: const SizedBox(width: 48, height: 48),
                    );
                  },
                ),
              ),
            ),
          ),
        );

        expect(probeBuilds, equals(1));

        providerKey.currentState!.applyTheme(
          light: JustThemeData.light.copyWith(colors: JustColors.dark()),
        );
        await tester.pump();

        expect(probeBuilds, equals(1));

        await tester.tap(find.byKey(const Key('read_probe')));
        expect(readPrimary, equals(JustColors.dark().textPrimary));
      },
    );
  });
}
