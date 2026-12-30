import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/resizable/just_resizable.dart';

Widget buildTestApp(
  Widget child, {
  JustThemeData? theme,
  ThemeData? materialTheme,
}) {
  return MaterialApp(
    theme: materialTheme,
    home: JustThemeProvider(
      lightTheme: theme ?? .light,
      child: Scaffold(body: child),
    ),
  );
}

class _StatefulTestWidget extends StatefulWidget {
  final String label;

  const _StatefulTestWidget({super.key, required this.label});

  @override
  State<_StatefulTestWidget> createState() => _StatefulTestWidgetState();
}

class _StatefulTestWidgetState extends State<_StatefulTestWidget> {
  int counter = 0;

  void increment() {
    setState(() => counter++);
  }

  @override
  Widget build(BuildContext context) {
    return Text('${widget.label}: $counter');
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('JustResizableEngine - Fraction Normalization & Available Space', () {
    test('normalizeFractions returns empty for count <= 0', () {
      expect(JustResizableEngine.normalizeFractions(<double?>[], 0), isEmpty);
      expect(JustResizableEngine.normalizeFractions(<double?>[], -1), isEmpty);
    });

    test('normalizeFractions returns [1.0] for count == 1', () {
      expect(
        JustResizableEngine.normalizeFractions(<double?>[null], 1),
        equals(<double>[1.0]),
      );
      expect(
        JustResizableEngine.normalizeFractions(<double?>[0.5], 1),
        equals(<double>[1.0]),
      );
    });

    test(
      'normalizeFractions handles all null initial sizes by equal distribution',
      () {
        final List<double> fractions = JustResizableEngine.normalizeFractions(
          <double?>[null, null, null],
          3,
        );
        expect(fractions.length, equals(3));
        for (final double f in fractions) {
          expect(f, closeTo(1.0 / 3.0, 0.0001));
        }
        expect(
          fractions.reduce((double a, double b) => a + b),
          closeTo(1.0, 0.0001),
        );
      },
    );

    test('normalizeFractions normalizes custom proportions', () {
      final List<double> fractions = JustResizableEngine.normalizeFractions(
        <double?>[20.0, 80.0],
        2,
      );
      expect(fractions[0], closeTo(0.2, 0.0001));
      expect(fractions[1], closeTo(0.8, 0.0001));
      expect(
        fractions.reduce((double a, double b) => a + b),
        closeTo(1.0, 0.0001),
      );
    });

    test('normalizeFractions handles mixed null and non-null sizes', () {
      final List<double> fractions = JustResizableEngine.normalizeFractions(
        <double?>[0.5, null],
        2,
      );
      expect(fractions.length, equals(2));
      expect(
        fractions.reduce((double a, double b) => a + b),
        closeTo(1.0, 0.0001),
      );
    });

    test('computeAvailableSpace deducts divider space correctly', () {
      expect(
        JustResizableEngine.computeAvailableSpace(1000.0, 1, 2.0),
        equals(1000.0),
      );
      expect(
        JustResizableEngine.computeAvailableSpace(1000.0, 3, 2.0),
        equals(996.0),
      );
      expect(
        JustResizableEngine.computeAvailableSpace(10.0, 5, 5.0),
        equals(0.0),
      );
    });
  });

  group('JustResizableEngine - Bresenham Remainder Distribution', () {
    test('Anti-subpixel drift guarantees exact availableSpace sum', () {
      const double availableSpace = 1000.0;
      final List<double> fractions = <double>[1.0 / 3.0, 1.0 / 3.0, 1.0 / 3.0];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(3, 0.0);

      JustResizableEngine.distributePixelSizes(
        availableSpace: availableSpace,
        fractions: fractions,
        panels: panels,
        output: output,
      );

      final double totalAllocated = output.reduce(
        (double a, double b) => a + b,
      );
      expect(totalAllocated, equals(availableSpace));
    });

    test('minSize clamping is respected', () {
      const double availableSpace = 500.0;
      final List<double> fractions = <double>[0.1, 0.9];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(minSize: 150.0, child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      JustResizableEngine.distributePixelSizes(
        availableSpace: availableSpace,
        fractions: fractions,
        panels: panels,
        output: output,
      );

      expect(output[0], equals(150.0));
      expect(output[1], equals(350.0));
      expect(
        output.reduce((double a, double b) => a + b),
        equals(availableSpace),
      );
    });

    test('maxSize clamping is respected', () {
      const double availableSpace = 500.0;
      final List<double> fractions = <double>[0.8, 0.2];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(maxSize: 200.0, child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      JustResizableEngine.distributePixelSizes(
        availableSpace: availableSpace,
        fractions: fractions,
        panels: panels,
        output: output,
      );

      expect(output[0], equals(200.0));
      expect(output[1], equals(300.0));
    });

    test('Collapsed panel allocates 0.0 space', () {
      const double availableSpace = 600.0;
      final List<double> fractions = <double>[0.0, 1.0];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(collapsible: true, child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      JustResizableEngine.distributePixelSizes(
        availableSpace: availableSpace,
        fractions: fractions,
        panels: panels,
        output: output,
      );

      expect(output[0], equals(0.0));
      expect(output[1], equals(600.0));
    });
  });

  group('JustResizableEngine - Isolated Splitter Drag Math', () {
    test('Isolated splitter drag only mutates adjacent panels and preserves sum', () {
      const double availableSpace = 1000.0;
      final List<double> currentFractions = <double>[0.2, 0.5, 0.3];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(3, 0.0);

      // Drag splitter 0 (between panel 0 and panel 1) by +100px (+0.1 fraction)
      JustResizableEngine.applySplitterDrag(
        splitterIndex: 0,
        deltaPixels: 100.0,
        availableSpace: availableSpace,
        currentFractions: currentFractions,
        panels: panels,
        outputFractions: output,
      );

      expect(output[0], closeTo(0.3, 0.0001));
      expect(output[1], closeTo(0.4, 0.0001));
      expect(output[2], closeTo(0.3, 0.0001)); // Panel 2 completely unaffected!
      expect(
        output.reduce((double a, double b) => a + b),
        closeTo(1.0, 0.0001),
      );
    });

    test(
      'Locked splitter when resizable is false preserves current fractions',
      () {
        const double availableSpace = 1000.0;
        final List<double> currentFractions = <double>[0.5, 0.5];
        final List<JustResizablePanel> panels = <JustResizablePanel>[
          const JustResizablePanel(resizable: false, child: SizedBox.shrink()),
          const JustResizablePanel(child: SizedBox.shrink()),
        ];
        final List<double> output = List<double>.filled(2, 0.0);

        JustResizableEngine.applySplitterDrag(
          splitterIndex: 0,
          deltaPixels: 100.0,
          availableSpace: availableSpace,
          currentFractions: currentFractions,
          panels: panels,
          outputFractions: output,
        );

        // Current fractions MUST be preserved!
        expect(output[0], equals(0.5));
        expect(output[1], equals(0.5));
      },
    );

    test('Snapping must NOT violate neighbor panel constraints', () {
      const double availableSpace = 1000.0;
      final List<double> currentFractions = <double>[0.80, 0.20];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(
          snapPoints: <double>[0.90],
          snapThreshold: 0.05,
          child: SizedBox.shrink(),
        ),
        const JustResizablePanel(
          minSize: 200.0, // minFraction = 0.20!
          child: SizedBox.shrink(),
        ),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      // Drag by +80px: raw fraction = 0.88, near snap point 0.90.
      // But snapping to 0.90 would force panel B to 0.10, which violates B's minSize of 200.0 (0.20).
      // So panel A must NOT snap to 0.90!
      JustResizableEngine.applySplitterDrag(
        splitterIndex: 0,
        deltaPixels: 80.0,
        availableSpace: availableSpace,
        currentFractions: currentFractions,
        panels: panels,
        outputFractions: output,
      );

      expect(output[0], lessThanOrEqualTo(0.80001));
      expect(output[1], greaterThanOrEqualTo(0.19999));
    });

    test('Collapsible panel collapses to 0.0 below threshold', () {
      const double availableSpace = 1000.0;
      final List<double> currentFractions = <double>[0.15, 0.85];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(
          minSize: 100.0, // 0.10
          collapsible: true,
          collapseThreshold: 50.0, // 0.05
          child: SizedBox.shrink(),
        ),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      // Drag left by -120px: target fraction = 0.15 - 0.12 = 0.03 (< collapseThreshold 0.05)
      JustResizableEngine.applySplitterDrag(
        splitterIndex: 0,
        deltaPixels: -120.0,
        availableSpace: availableSpace,
        currentFractions: currentFractions,
        panels: panels,
        outputFractions: output,
      );

      expect(output[0], equals(0.0)); // Collapsed!
      expect(output[1], closeTo(1.0, 0.0001));
    });

    test('Collapsible panel clamps to minSize when above threshold but below minSize', () {
      const double availableSpace = 1000.0;
      final List<double> currentFractions = <double>[0.15, 0.85];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(
          minSize: 100.0, // 0.10
          collapsible: true,
          collapseThreshold: 50.0, // 0.05
          child: SizedBox.shrink(),
        ),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      // Drag left by -70px: target fraction = 0.15 - 0.07 = 0.08 (between 0.05 and 0.10)
      JustResizableEngine.applySplitterDrag(
        splitterIndex: 0,
        deltaPixels: -70.0,
        availableSpace: availableSpace,
        currentFractions: currentFractions,
        panels: panels,
        outputFractions: output,
      );

      expect(output[0], closeTo(0.10, 0.0001)); // Clamped to minSize!
      expect(output[1], closeTo(0.90, 0.0001));
    });

    test('Magnetic snapping to snapPoints within snapThreshold', () {
      const double availableSpace = 1000.0;
      final List<double> currentFractions = <double>[0.20, 0.80];
      final List<JustResizablePanel> panels = <JustResizablePanel>[
        const JustResizablePanel(
          snapPoints: <double>[0.25, 0.50],
          snapThreshold: 0.03,
          child: SizedBox.shrink(),
        ),
        const JustResizablePanel(child: SizedBox.shrink()),
      ];
      final List<double> output = List<double>.filled(2, 0.0);

      // Drag by +40px: raw fraction = 0.20 + 0.04 = 0.24.
      // |0.24 - 0.25| = 0.01 <= snapThreshold 0.03 -> snaps to 0.25!
      JustResizableEngine.applySplitterDrag(
        splitterIndex: 0,
        deltaPixels: 40.0,
        availableSpace: availableSpace,
        currentFractions: currentFractions,
        panels: panels,
        outputFractions: output,
      );

      expect(output[0], closeTo(0.25, 0.0001));
      expect(output[1], closeTo(0.75, 0.0001));
    });
  });

  group('JustResizableController', () {
    test('Initializes fractions correctly and provides unmodifiable view', () {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.3, 0.7],
      );
      expect(controller.fractions.length, equals(2));
      expect(controller.fractions[0], closeTo(0.3, 0.0001));
      expect(controller.fractions[1], closeTo(0.7, 0.0001));

      expect(
        () => controller.fractions[0] = 0.5,
        throwsA(isA<UnsupportedError>()),
      );
    });

    test('setFractions normalizes values and notifies listeners', () {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );
      int notifyCount = 0;
      controller.addListener(() => notifyCount++);

      controller.setFractions(<double>[25.0, 75.0]);
      expect(notifyCount, equals(1));
      expect(controller.fractions[0], closeTo(0.25, 0.0001));
      expect(controller.fractions[1], closeTo(0.75, 0.0001));
    });

    test('collapse transfers fraction to adjacent panel', () {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.4, 0.6],
      );
      expect(controller.isCollapsed(0), isFalse);

      controller.collapse(0);
      expect(controller.isCollapsed(0), isTrue);
      expect(controller.fractions[0], equals(0.0));
      expect(controller.fractions[1], closeTo(1.0, 0.0001));

      // Collapse the last panel
      final JustResizableController controller3 = JustResizableController(
        initialFractions: <double>[0.3, 0.3, 0.4],
      );
      controller3.collapse(2);
      expect(controller3.isCollapsed(2), isTrue);
      expect(controller3.fractions[2], equals(0.0));
      expect(controller3.fractions[1], closeTo(0.7, 0.0001));
    });

    test('expand restores panel to saved pre-collapse fraction', () {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.3, 0.7],
      );
      controller.collapse(0);
      expect(controller.isCollapsed(0), isTrue);

      controller.expand(0);
      expect(controller.isCollapsed(0), isFalse);
      expect(controller.fractions[0], closeTo(0.3, 0.0001));
      expect(controller.fractions[1], closeTo(0.7, 0.0001));
    });

    test('toggle alternates between collapse and expand', () {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );
      controller.toggle(0);
      expect(controller.isCollapsed(0), isTrue);

      controller.toggle(0);
      expect(controller.isCollapsed(0), isFalse);
      expect(controller.fractions[0], closeTo(0.5, 0.0001));
    });

    test(
      'collapse and expand across multiple panels avoids dead panel lock',
      () {
        final JustResizableController controller = JustResizableController(
          initialFractions: <double>[0.33, 0.33, 0.34],
        );
        // Collapse middle panel (1) -> space transferred to panel 2
        controller.collapse(1);
        expect(controller.isCollapsed(1), isTrue);
        expect(controller.isCollapsed(0), isFalse);
        expect(controller.isCollapsed(2), isFalse);

        // Collapse panel 0 -> must transfer to active panel 2, NOT collapsed panel 1
        controller.collapse(0);
        expect(controller.isCollapsed(0), isTrue);
        expect(controller.isCollapsed(1), isTrue);
        expect(controller.isCollapsed(2), isFalse);
        expect(controller.fractions[2], closeTo(1.0, 0.0001));

        // Expand panel 0 -> reclaims space from active panel 2, panel 1 remains collapsed
        controller.expand(0);
        expect(controller.isCollapsed(0), isFalse);
        expect(controller.isCollapsed(1), isTrue);
        expect(controller.fractions[0], closeTo(0.33, 0.01));

        // Expand panel 1
        controller.expand(1);
        expect(controller.isCollapsed(1), isFalse);
      },
    );

    test('reset restores initial fractions', () {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.2, 0.8],
      );
      controller.setFractions(<double>[0.6, 0.4]);
      expect(controller.fractions[0], closeTo(0.6, 0.0001));

      controller.reset();
      expect(controller.fractions[0], closeTo(0.2, 0.0001));
      expect(controller.fractions[1], closeTo(0.8, 0.0001));
    });
  });

  group('JustResizableStyle & JustResizableTheme', () {
    test('JustResizableTheme.defaults properties verified', () {
      const JustResizableTheme theme = JustResizableTheme.defaults;
      expect(theme.dividerThickness, equals(1.0));
      expect(theme.handleHitSize, equals(24.0));
      expect(theme.handleVariant, equals(JustResizableHandleVariant.line));
      expect(theme.style, isNull);
    });

    test('copyWith overrides requested properties', () {
      const JustResizableTheme base = JustResizableTheme.defaults;
      final JustResizableTheme modified = base.copyWith(
        dividerThickness: 3.0,
        handleHitSize: 12.0,
        handleVariant: JustResizableHandleVariant.grip,
      );

      expect(modified.dividerThickness, equals(3.0));
      expect(modified.handleHitSize, equals(12.0));
      expect(modified.handleVariant, equals(JustResizableHandleVariant.grip));
    });

    test('lerp interpolates theme values', () {
      const JustResizableTheme t1 = JustResizableTheme(
        dividerThickness: 2.0,
        handleHitSize: 10.0,
      );
      const JustResizableTheme t2 = JustResizableTheme(
        dividerThickness: 4.0,
        handleHitSize: 20.0,
      );

      final JustResizableTheme lerped = t1.lerp(t2, 0.5);
      expect(lerped.dividerThickness, closeTo(3.0, 0.0001));
      expect(lerped.handleHitSize, closeTo(15.0, 0.0001));
    });

    test('JustResizableStyle copyWith and lerp', () {
      const JustResizableStyle s1 = JustResizableStyle(
        dividerThickness: 1.0,
        dividerColor: Color(0xFF000000),
      );
      const JustResizableStyle s2 = JustResizableStyle(
        dividerThickness: 3.0,
        dividerColor: Color(0xFFFFFFFF),
      );

      final JustResizableStyle? lerped = JustResizableStyle.lerp(s1, s2, 0.5);
      expect(lerped?.dividerThickness, closeTo(2.0, 0.0001));
      expect(lerped?.dividerColor, isNotNull);

      final JustResizableStyle copied = s1.copyWith(dividerThickness: 5.0);
      expect(copied.dividerThickness, equals(5.0));
      expect(copied.dividerColor, equals(const Color(0xFF000000)));
    });

    test('Theme equality and hashCode', () {
      const JustResizableTheme t1 = JustResizableTheme(dividerThickness: 2.0);
      const JustResizableTheme t2 = JustResizableTheme(dividerThickness: 2.0);
      const JustResizableTheme t3 = JustResizableTheme(dividerThickness: 3.0);

      expect(t1 == t2, isTrue);
      expect(t1 == t3, isFalse);
      expect(t1.hashCode, equals(t2.hashCode));
    });
  });

  group('JustResizable Widget Integration', () {
    testWidgets('Renders horizontal panels with correct initial sizes', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 800.0,
            height: 400.0,
            child: JustResizable(
              direction: Axis.horizontal,
              dividerThickness: 2.0,
              children: <JustResizablePanel>[
                JustResizablePanel(initialSize: 0.25, child: Text('Panel A')),
                JustResizablePanel(initialSize: 0.75, child: Text('Panel B')),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Panel A'), findsOneWidget);
      expect(find.text('Panel B'), findsOneWidget);

      final Size sizeA = tester.getSize(find.text('Panel A'));
      expect(sizeA.width, greaterThan(0));
    });

    testWidgets('Renders vertical panels with correct initial sizes', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 400.0,
            height: 600.0,
            child: JustResizable(
              direction: Axis.vertical,
              dividerThickness: 2.0,
              children: <JustResizablePanel>[
                JustResizablePanel(initialSize: 0.5, child: Text('Top Panel')),
                JustResizablePanel(
                  initialSize: 0.5,
                  child: Text('Bottom Panel'),
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Top Panel'), findsOneWidget);
      expect(find.text('Bottom Panel'), findsOneWidget);
    });

    testWidgets('Offstage preserves child state when panel is collapsed', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );
      final GlobalKey<_StatefulTestWidgetState> statefulKey =
          GlobalKey<_StatefulTestWidgetState>();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              children: <JustResizablePanel>[
                JustResizablePanel(
                  collapsible: true,
                  child: _StatefulTestWidget(
                    key: statefulKey,
                    label: 'PreservedPanel',
                  ),
                ),
                const JustResizablePanel(child: Text('OtherPanel')),
              ],
            ),
          ),
        ),
      );

      expect(find.text('PreservedPanel: 0'), findsOneWidget);

      // Increment internal state counter
      statefulKey.currentState?.increment();
      await tester.pump();
      expect(find.text('PreservedPanel: 1'), findsOneWidget);

      // Collapse the panel
      controller.collapse(0);
      await tester.pump();

      // State is preserved in memory while offstage is true
      expect(statefulKey.currentState?.counter, equals(1));

      // Expand the panel back
      controller.expand(0);
      await tester.pump();

      // Counter remains 1!
      expect(find.text('PreservedPanel: 1'), findsOneWidget);
    });

    testWidgets('Double-tap on splitter toggles collapse', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              children: const <JustResizablePanel>[
                JustResizablePanel(collapsible: true, child: Text('Panel 1')),
                JustResizablePanel(child: Text('Panel 2')),
              ],
            ),
          ),
        ),
      );

      expect(controller.isCollapsed(0), isFalse);

      // Double-tap the splitter
      final Finder splitterFinder = find.byType(GestureDetector).first;
      await tester.tap(splitterFinder);
      await tester.pump(const Duration(milliseconds: 50));
      await tester.tap(splitterFinder);
      await tester.pumpAndSettle();

      expect(controller.isCollapsed(0), isTrue);
    });

    testWidgets('Grip handle variant renders grip dots', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              handleVariant: JustResizableHandleVariant.grip,
              children: <JustResizablePanel>[
                JustResizablePanel(child: Text('Left')),
                JustResizablePanel(child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Left'), findsOneWidget);
      expect(find.text('Right'), findsOneWidget);
    });

    testWidgets(
      'Layout does not overflow when handleHitSize > dividerThickness',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 600.0,
              height: 400.0,
              child: JustResizable(
                handleHitSize: 16.0,
                dividerThickness: 2.0,
                children: <JustResizablePanel>[
                  JustResizablePanel(child: Text('Col 1')),
                  JustResizablePanel(child: Text('Col 2')),
                  JustResizablePanel(child: Text('Col 3')),
                ],
              ),
            ),
          ),
        );

        expect(tester.takeException(), isNull);
        expect(find.text('Col 1'), findsOneWidget);
        expect(find.text('Col 2'), findsOneWidget);
        expect(find.text('Col 3'), findsOneWidget);
      },
    );

    testWidgets('Double-tap behavior reset restores initial fractions', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.3, 0.7],
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              doubleTapBehavior: JustResizableDoubleTapBehavior.reset,
              children: const <JustResizablePanel>[
                JustResizablePanel(child: Text('Left')),
                JustResizablePanel(child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      // Mutate fractions
      controller.setFractions(<double>[0.6, 0.4]);
      await tester.pumpAndSettle();
      expect(controller.fractions[0], closeTo(0.6, 0.01));

      // Double-tap splitter
      final Finder splitterFinder = find.byType(GestureDetector).first;
      await tester.tap(splitterFinder);
      await tester.pump(const Duration(milliseconds: 50));
      await tester.tap(splitterFinder);
      await tester.pumpAndSettle();

      // Restored!
      expect(controller.fractions[0], closeTo(0.3, 0.01));
      expect(controller.fractions[1], closeTo(0.7, 0.01));
    });

    testWidgets('Double-tap behavior none ignores double-taps', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              doubleTapBehavior: JustResizableDoubleTapBehavior.none,
              children: const <JustResizablePanel>[
                JustResizablePanel(collapsible: true, child: Text('Left')),
                JustResizablePanel(child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      final Finder splitterFinder = find.byType(GestureDetector).first;
      await tester.tap(splitterFinder);
      await tester.pump(const Duration(milliseconds: 50));
      await tester.tap(splitterFinder);
      await tester.pumpAndSettle();

      // Did not collapse
      expect(controller.isCollapsed(0), isFalse);
    });

    testWidgets('Keyboard arrow keys adjust panel fractions', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              keyboardStep: 20.0,
              children: const <JustResizablePanel>[
                JustResizablePanel(child: Text('Left')),
                JustResizablePanel(child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      // Focus the splitter Focus widget
      final Finder focusFinder = find.descendant(
        of: find.byType(JustResizable),
        matching: find.byType(Focus),
      );
      final Focus focusWidget = tester.widget<Focus>(focusFinder.first);
      focusWidget.focusNode?.requestFocus();
      await tester.pumpAndSettle();

      // Send ArrowRight
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();

      // Total available space is 600 - 1.0 = 599.0
      // Moving right by 20.0px increases panel 0 fraction
      expect(controller.fractions[0], greaterThan(0.5));

      // Send ArrowLeft
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(controller.fractions[0], closeTo(0.5, 0.01));
    });

    testWidgets('Keyboard Home and End snap to limits', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              children: const <JustResizablePanel>[
                JustResizablePanel(minSize: 100.0, child: Text('Left')),
                JustResizablePanel(minSize: 100.0, child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      final Finder focusFinder = find.descendant(
        of: find.byType(JustResizable),
        matching: find.byType(Focus),
      );
      final Focus focusWidget = tester.widget<Focus>(focusFinder.first);
      focusWidget.focusNode?.requestFocus();
      await tester.pumpAndSettle();

      // Send Home key -> snaps to min
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pumpAndSettle();
      expect(controller.fractions[0], closeTo(100.0 / 599.0, 0.01));

      // Send End key -> snaps to max
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pumpAndSettle();
      expect(controller.fractions[1], closeTo(100.0 / 599.0, 0.01));
    });

    testWidgets('Keyboard Enter/Space triggers double-tap collapse toggle', (
      WidgetTester tester,
    ) async {
      final JustResizableController controller = JustResizableController(
        initialFractions: <double>[0.5, 0.5],
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              controller: controller,
              children: const <JustResizablePanel>[
                JustResizablePanel(collapsible: true, child: Text('Left')),
                JustResizablePanel(child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      final Finder focusFinder = find.descendant(
        of: find.byType(JustResizable),
        matching: find.byType(Focus),
      );
      final Focus focusWidget = tester.widget<Focus>(focusFinder.first);
      focusWidget.focusNode?.requestFocus();
      await tester.pumpAndSettle();

      // Press Enter -> collapse
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(controller.isCollapsed(0), isTrue);

      // Press Space -> expand
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pumpAndSettle();
      expect(controller.isCollapsed(0), isFalse);
    });

    testWidgets('Splitter renders with accessibility Semantics slider', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 600.0,
            height: 400.0,
            child: JustResizable(
              children: <JustResizablePanel>[
                JustResizablePanel(child: Text('Left')),
                JustResizablePanel(child: Text('Right')),
              ],
            ),
          ),
        ),
      );

      final Finder semanticsFinder = find.byWidgetPredicate(
        (Widget widget) =>
            widget is Semantics &&
            widget.properties.slider == true &&
            (widget.properties.label?.contains('Splitter divider') ?? false),
      );
      expect(semanticsFinder, findsOneWidget);
    });

    testWidgets(
      'Custom handleBuilder renders custom widget with interaction states',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 600.0,
              height: 400.0,
              child: JustResizable(
                handleBuilder:
                    (
                      BuildContext context,
                      int index,
                      bool isDragging,
                      bool isHovered,
                    ) {
                      return Container(
                        key: const ValueKey<String>('custom_handle'),
                        color: Colors.red,
                        child: const Text('CUSTOM'),
                      );
                    },
                children: const <JustResizablePanel>[
                  JustResizablePanel(child: Text('Left')),
                  JustResizablePanel(child: Text('Right')),
                ],
              ),
            ),
          ),
        );

        expect(
          find.byKey(const ValueKey<String>('custom_handle')),
          findsOneWidget,
        );
        expect(find.text('CUSTOM'), findsOneWidget);
      },
    );

    testWidgets('Uses the preset divider width without a style override', (
      WidgetTester tester,
    ) async {
      final JustThemeData theme = JustThemeData.neobrutalismLight;
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 300,
            height: 100,
            child: JustResizable(
              children: <JustResizablePanel>[
                JustResizablePanel(initialSize: 0.4, child: Text('Files')),
                JustResizablePanel(initialSize: 0.6, child: Text('Editor')),
              ],
            ),
          ),
          theme: theme,
        ),
      );
      final Finder divider = find.descendant(
        of: find.byType(JustResizable),
        matching: find.byWidgetPredicate(
          (Widget widget) =>
              widget is Container && widget.color == theme.colors.textPrimary,
        ),
      );
      expect(divider, findsOneWidget);
      expect(tester.getSize(divider).width, 2.5);
    });

    testWidgets(
      'Grip handle variant renders pill at full 12x22 dimensions without being crushed by 1px divider',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 300.0,
              height: 100.0,
              child: JustResizable(
                dividerThickness: 1.0,
                handleVariant: JustResizableHandleVariant.grip,
                children: <JustResizablePanel>[
                  JustResizablePanel(initialSize: 0.4, child: Text('Files')),
                  JustResizablePanel(initialSize: 0.6, child: Text('Editor')),
                ],
              ),
            ),
          ),
        );

        final Finder gripPillFinder = find.descendant(
          of: find.byType(JustResizable),
          matching: find.byWidgetPredicate(
            (Widget w) =>
                w is Container &&
                w.decoration is BoxDecoration &&
                (w.decoration! as BoxDecoration).border != null,
          ),
        );
        expect(gripPillFinder, findsOneWidget);
        expect(tester.getSize(gripPillFinder), equals(const Size(12.0, 22.0)));
      },
    );

    testWidgets(
      'Locked splitter sets Semantics enabled to false and clears increase/decrease actions',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 300.0,
              height: 100.0,
              child: JustResizable(
                children: <JustResizablePanel>[
                  JustResizablePanel(resizable: false, child: Text('Locked')),
                  JustResizablePanel(child: Text('Other')),
                ],
              ),
            ),
          ),
        );

        final Semantics splitterSemantics = tester.widget<Semantics>(
          find.descendant(
            of: find.byType(JustResizable),
            matching: find.byWidgetPredicate(
              (Widget w) => w is Semantics && w.properties.slider == true,
            ),
          ),
        );
        expect(splitterSemantics.properties.enabled, isFalse);
        expect(splitterSemantics.properties.increasedValue, isNull);
        expect(splitterSemantics.properties.decreasedValue, isNull);
        expect(splitterSemantics.properties.onIncrease, isNull);
        expect(splitterSemantics.properties.onDecrease, isNull);
      },
    );

    testWidgets(
      'Splitter paints and receives drags above the following panel across full handleHitSize',
      (WidgetTester tester) async {
        final JustResizableController controller = JustResizableController(
          initialFractions: <double>[0.4, 0.6],
        );

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 300.0,
              height: 100.0,
              child: JustResizable(
                controller: controller,
                handleVariant: JustResizableHandleVariant.grip,
                handleHitSize: 24.0,
                children: const <JustResizablePanel>[
                  JustResizablePanel(child: ColoredBox(color: Colors.white)),
                  JustResizablePanel(child: ColoredBox(color: Colors.grey)),
                ],
              ),
            ),
          ),
        );

        // Start drag 6 px to the right of the divider center (inside the 24 px
        // hit box, overlapping the second panel) and move right by 30 px.
        final Offset topLeft = tester.getTopLeft(find.byType(JustResizable));
        final Offset rightHalfOfHitBox = Offset(
          topLeft.dx + 120.0 + 6.0,
          topLeft.dy + 50.0,
        );
        await tester.dragFrom(rightHalfOfHitBox, const Offset(60.0, 0.0));
        await tester.pumpAndSettle();

        expect(controller.fractions[0], greaterThan(0.45));
      },
    );

    testWidgets(
      'JustResizable applies JustResizableTheme.style gripColor and gripRadius',
      (WidgetTester tester) async {
        const Color expectedColor = Color(0xFF151412);
        const BorderRadius expectedRadius = BorderRadius.all(
          Radius.circular(4.0),
        );
        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 300.0,
              height: 100.0,
              child: JustResizable(
                handleVariant: JustResizableHandleVariant.grip,
                children: <JustResizablePanel>[
                  JustResizablePanel(child: ColoredBox(color: Colors.white)),
                  JustResizablePanel(child: ColoredBox(color: Colors.grey)),
                ],
              ),
            ),
            materialTheme: ThemeData().copyWith(
              extensions: <ThemeExtension<dynamic>>[
                const JustResizableTheme(
                  style: JustResizableStyle(
                    gripColor: expectedColor,
                    gripRadius: expectedRadius,
                  ),
                ),
              ],
            ),
          ),
        );

        final Container pill = tester.widget<Container>(
          find.descendant(
            of: find.byType(JustResizable),
            matching: find.byWidgetPredicate(
              (Widget w) =>
                  w is Container &&
                  w.decoration is BoxDecoration &&
                  (w.decoration! as BoxDecoration).border != null,
            ),
          ),
        );
        final BoxDecoration box = pill.decoration! as BoxDecoration;
        expect(box.color, equals(expectedColor));
        expect(box.borderRadius, equals(expectedRadius));
      },
    );

    testWidgets(
      'RTL aligns horizontal splitter hit-box with Flex gap and reverses arrow keys',
      (WidgetTester tester) async {
        final JustResizableController controller = JustResizableController(
          initialFractions: <double>[0.25, 0.75],
        );

        await tester.pumpWidget(
          buildTestApp(
            Directionality(
              textDirection: .rtl,
              child: SizedBox(
                width: 400.0,
                height: 120.0,
                child: JustResizable(
                  controller: controller,
                  keyboardStep: 20.0,
                  children: const <JustResizablePanel>[
                    JustResizablePanel(child: Text('First')),
                    JustResizablePanel(child: Text('Second')),
                  ],
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          const JustResizable(children: <JustResizablePanel>[]).handleHitSize,
          equals(24.0),
        );

        // In RTL, panel 0 (25% = ~100px) is on the right side, so the splitter
        // sits near x = 300.
        final Offset topLeft = tester.getTopLeft(find.byType(JustResizable));
        final Offset rtlSplitter = Offset(
          topLeft.dx + 300.0,
          topLeft.dy + 60.0,
        );
        await tester.dragFrom(rtlSplitter, const Offset(-40.0, 0.0));
        await tester.pumpAndSettle();
        expect(controller.fractions[0], greaterThan(0.3));

        // ArrowLeft grows panel 0 in RTL; ArrowRight shrinks it.
        final double beforeKeys = controller.fractions[0];
        final Focus focusWidget = tester.widget<Focus>(
          find
              .descendant(
                of: find.byType(JustResizable),
                matching: find.byType(Focus),
              )
              .first,
        );
        focusWidget.focusNode?.requestFocus();
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        expect(controller.fractions[0], greaterThan(beforeKeys));
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(controller.fractions[0], closeTo(beforeKeys, 0.01));
      },
    );
  });
}
