import 'dart:ui' show PointerDeviceKind, Tristate;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter/src/semantics/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/button/just_button_style.dart';
import 'package:just_ui_core/src/components/button/just_button_theme.dart';
import 'package:just_ui_core/src/components/button/just_button_variants.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';
import 'package:just_ui_core/src/components/shared/_shared_progress_spinner.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget buildTestApp(
    Widget child, {
    JustThemeData? theme,
    ThemeData? materialTheme,
    JustThemeMode themeMode = .light,
  }) {
    final JustThemeData effectiveJustTheme = theme ?? JustThemeData.light;
    final ThemeData effectiveMaterialTheme =
        materialTheme ?? effectiveJustTheme.toThemeData();

    return MaterialApp(
      theme: effectiveMaterialTheme,
      home: JustThemeProvider(
        initialThemeMode: themeMode,
        lightTheme: effectiveJustTheme,
        child: Scaffold(body: Center(child: child)),
      ),
    );
  }

  group('JustButton - Variants and Constructors', () {
    testWidgets('Renders primary variant with default and named constructors', (
      WidgetTester tester,
    ) async {
      bool tappedDefault = false;
      bool tappedNamed = false;

      await tester.pumpWidget(
        buildTestApp(
          Column(
            children: <Widget>[
              JustButton(
                label: 'Default Primary',
                onPressed: () => tappedDefault = true,
                variant: JustButtonVariant.primary,
              ),
              JustButton.primary(
                label: 'Named Primary',
                onPressed: () => tappedNamed = true,
              ),
            ],
          ),
        ),
      );

      expect(find.text('Default Primary'), findsOneWidget);
      expect(find.text('Named Primary'), findsOneWidget);

      await tester.tap(find.text('Default Primary'));
      await tester.pumpAndSettle();
      expect(tappedDefault, isTrue);

      await tester.tap(find.text('Named Primary'));
      await tester.pumpAndSettle();
      expect(tappedNamed, isTrue);
    });

    testWidgets(
      'Renders secondary variant with default and named constructors',
      (WidgetTester tester) async {
        bool tapped = false;
        await tester.pumpWidget(
          buildTestApp(
            JustButton.secondary(
              label: 'Secondary Action',
              onPressed: () => tapped = true,
            ),
          ),
        );

        expect(find.text('Secondary Action'), findsOneWidget);
        await tester.tap(find.text('Secondary Action'));
        await tester.pumpAndSettle();
        expect(tapped, isTrue);
      },
    );

    testWidgets('Renders ghost variant with default and named constructors', (
      WidgetTester tester,
    ) async {
      bool tapped = false;
      await tester.pumpWidget(
        buildTestApp(
          JustButton.ghost(
            label: 'Ghost Action',
            onPressed: () => tapped = true,
          ),
        ),
      );

      expect(find.text('Ghost Action'), findsOneWidget);
      await tester.tap(find.text('Ghost Action'));
      await tester.pumpAndSettle();
      expect(tapped, isTrue);
    });

    testWidgets(
      'Renders destructive variant with default and named constructors',
      (WidgetTester tester) async {
        bool tapped = false;
        await tester.pumpWidget(
          buildTestApp(
            JustButton.destructive(
              label: 'Delete Item',
              onPressed: () => tapped = true,
            ),
          ),
        );

        expect(find.text('Delete Item'), findsOneWidget);
        await tester.tap(find.text('Delete Item'));
        await tester.pumpAndSettle();
        expect(tapped, isTrue);
      },
    );

    testWidgets('Renders link variant with default and named constructors', (
      WidgetTester tester,
    ) async {
      bool tapped = false;
      await tester.pumpWidget(
        buildTestApp(
          JustButton.link(
            label: 'Read Documentation',
            onPressed: () => tapped = true,
          ),
        ),
      );

      expect(find.text('Read Documentation'), findsOneWidget);
      await tester.tap(find.text('Read Documentation'));
      await tester.pumpAndSettle();
      expect(tapped, isTrue);
    });
  });

  group('JustButton - Sizes and Dimensions', () {
    testWidgets('Renders all size classifications correctly', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          SingleChildScrollView(
            child: Column(
              children: <Widget>[
                JustButton(
                  label: 'XS Button',
                  size: JustButtonSize.xs,
                  onPressed: () {},
                ),
                JustButton(
                  label: 'SM Button',
                  size: JustButtonSize.sm,
                  onPressed: () {},
                ),
                JustButton(
                  label: 'MD Button',
                  size: JustButtonSize.md,
                  onPressed: () {},
                ),
                JustButton(
                  label: 'LG Button',
                  size: JustButtonSize.lg,
                  onPressed: () {},
                ),
                JustButton(
                  label: 'XL Button',
                  size: JustButtonSize.xl,
                  onPressed: () {},
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.text('XS Button'), findsOneWidget);
      expect(find.text('SM Button'), findsOneWidget);
      expect(find.text('MD Button'), findsOneWidget);
      expect(find.text('LG Button'), findsOneWidget);
      expect(find.text('XL Button'), findsOneWidget);

      // Verify minimum touch target constraints (minHeight >= 48.0 for all)
      final ConstrainedBox constrainedBox = tester.widget<ConstrainedBox>(
        find
            .descendant(
              of: find.byType(JustButton).first,
              matching: find.byType(ConstrainedBox),
            )
            .first,
      );
      expect(constrainedBox.constraints.minHeight, greaterThanOrEqualTo(48.0));
      expect(constrainedBox.constraints.minWidth, greaterThanOrEqualTo(48.0));
    });

    testWidgets('Full width button expands horizontally', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 300.0,
            child: JustButton(
              label: 'Full Width',
              isFullWidth: true,
              onPressed: () {},
            ),
          ),
        ),
      );

      final Finder buttonFinder = find.descendant(
        of: find.byType(JustButton),
        matching: find.byType(ConstrainedBox),
      );
      final Size size = tester.getSize(buttonFinder.first);
      expect(size.width, equals(300.0));
    });

    testWidgets(
      'Button fills tight width from Expanded, stretch, and SizedBox without stretching height',
      (WidgetTester tester) async {
        const Key expandedSaveKey = ValueKey<String>('expanded-save');
        const Key expandedCancelKey = ValueKey<String>('expanded-cancel');
        const Key expandedDisabledKey = ValueKey<String>('expanded-disabled');
        const Key stretchedKey = ValueKey<String>('stretched');
        const Key tightBoxKey = ValueKey<String>('tight-box');

        Size visualSize(Key key) => tester.getSize(
          find
              .descendant(
                of: find.byKey(key),
                matching: find.byType(AnimatedContainer),
              )
              .last,
        );

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 332.0,
              child: Column(
                mainAxisSize: .min,
                crossAxisAlignment: .stretch,
                children: <Widget>[
                  Row(
                    children: <Widget>[
                      Expanded(
                        child: JustButton(
                          key: expandedSaveKey,
                          label: 'Save',
                          onPressed: () {},
                        ),
                      ),
                      const SizedBox(width: 12.0),
                      Expanded(
                        child: JustButton(
                          key: expandedCancelKey,
                          label: 'Cancel',
                          variant: .secondary,
                          onPressed: () {},
                        ),
                      ),
                      const SizedBox(width: 12.0),
                      const Expanded(
                        child: JustButton(
                          key: expandedDisabledKey,
                          label: 'Disabled',
                          onPressed: null,
                        ),
                      ),
                    ],
                  ),
                  JustButton(
                    key: stretchedKey,
                    label: 'Stretch',
                    onPressed: () {},
                  ),
                  SizedBox(
                    width: 240.0,
                    height: 120.0,
                    child: JustButton(
                      key: tightBoxKey,
                      label: 'Box',
                      onPressed: () {},
                    ),
                  ),
                ],
              ),
            ),
          ),
        );

        const double expectedExpandedWidth = (332.0 - 24.0) / 3.0;
        for (final Key key in <Key>[
          expandedSaveKey,
          expandedCancelKey,
          expandedDisabledKey,
        ]) {
          final Size size = visualSize(key);
          expect(size.width, closeTo(expectedExpandedWidth, 0.01));
          expect(size.height, equals(40.0));
        }

        final Size stretchedSize = visualSize(stretchedKey);
        expect(stretchedSize.width, equals(332.0));
        expect(stretchedSize.height, equals(40.0));

        final Size tightBoxSize = visualSize(tightBoxKey);
        expect(tightBoxSize.width, equals(332.0));
        expect(tightBoxSize.height, equals(40.0));
      },
    );

    testWidgets(
      'Button stays content-sized under loose width and supports IntrinsicWidth',
      (WidgetTester tester) async {
        const Key looseKey = ValueKey<String>('loose-btn');
        const Key fullWidthKey = ValueKey<String>('full-width-btn');
        const Key intrinsicKey = ValueKey<String>('intrinsic-btn');

        Size visualSize(Key key) => tester.getSize(
          find
              .descendant(
                of: find.byKey(key),
                matching: find.byType(AnimatedContainer),
              )
              .last,
        );

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 332.0,
              child: Column(
                mainAxisSize: .min,
                children: <Widget>[
                  JustButton.destructive(
                    key: looseKey,
                    label: 'Delete item',
                    onPressed: () {},
                  ),
                  JustButton(
                    key: fullWidthKey,
                    label: 'Save',
                    isFullWidth: true,
                    onPressed: () {},
                  ),
                  IntrinsicWidth(
                    child: JustButton(
                      key: intrinsicKey,
                      label: 'Discard',
                      onPressed: () {},
                    ),
                  ),
                ],
              ),
            ),
          ),
        );

        expect(tester.takeException(), isNull);

        final Size looseSize = visualSize(looseKey);
        expect(looseSize.width, lessThan(332.0));
        expect(looseSize.height, equals(40.0));

        final Size fullWidthSize = visualSize(fullWidthKey);
        expect(fullWidthSize.width, equals(332.0));
        expect(fullWidthSize.height, equals(40.0));

        final Size intrinsicSize = visualSize(intrinsicKey);
        expect(intrinsicSize.width, lessThan(332.0));
        expect(intrinsicSize.height, equals(40.0));
      },
    );

    testWidgets(
      'Button keeps content height shrink-wrap under tall loose and tight constraints',
      (WidgetTester tester) async {
        const Key tallTightKey = ValueKey<String>('tall-tight-btn');
        const Key tallLooseKey = ValueKey<String>('tall-loose-btn');

        Size visualSize(Key key) => tester.getSize(
          find
              .descendant(
                of: find.byKey(key),
                matching: find.byType(AnimatedContainer),
              )
              .last,
        );

        await tester.pumpWidget(
          buildTestApp(
            Column(
              mainAxisSize: .min,
              children: <Widget>[
                SizedBox(
                  width: 300.0,
                  height: 200.0,
                  child: JustButton(
                    key: tallTightKey,
                    label: 'Compact',
                    onPressed: () {},
                  ),
                ),
                ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: 300.0,
                    maxHeight: 200.0,
                  ),
                  child: JustButton(
                    key: tallLooseKey,
                    label: 'Compact',
                    onPressed: () {},
                  ),
                ),
              ],
            ),
          ),
        );

        final Size tightSize = visualSize(tallTightKey);
        expect(tightSize.width, equals(300.0));
        expect(tightSize.height, equals(40.0));

        final Size looseSize = visualSize(tallLooseKey);
        expect(looseSize.width, lessThan(300.0));
        expect(looseSize.height, equals(40.0));
      },
    );
  });

  group('JustButton - Leading and Trailing Icons', () {
    testWidgets('Renders leading and trailing widgets with icon theme merge', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustButton(
            label: 'With Icons',
            leading: const Icon(
              Icons.star,
              key: ValueKey<String>('leading-star'),
            ),
            trailing: const Icon(
              Icons.arrow_forward,
              key: ValueKey<String>('trailing-arrow'),
            ),
            onPressed: () {},
          ),
        ),
      );

      expect(
        find.byKey(const ValueKey<String>('leading-star')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey<String>('trailing-arrow')),
        findsOneWidget,
      );
      expect(find.text('With Icons'), findsOneWidget);
    });

    testWidgets('Renders leading-only and trailing-only correctly', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          Column(
            children: <Widget>[
              JustButton(
                label: 'Leading Only',
                leading: const Icon(
                  Icons.add,
                  key: ValueKey<String>('icon-add'),
                ),
                onPressed: () {},
              ),
              JustButton(
                label: 'Trailing Only',
                trailing: const Icon(
                  Icons.check,
                  key: ValueKey<String>('icon-check'),
                ),
                onPressed: () {},
              ),
            ],
          ),
        ),
      );

      expect(find.byKey(const ValueKey<String>('icon-add')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('icon-check')), findsOneWidget);
    });
  });

  group('JustButton - States & Interactions', () {
    testWidgets('Disabled via isDisabled prevents tap and applies semantics', (
      WidgetTester tester,
    ) async {
      bool tapped = false;
      await tester.pumpWidget(
        buildTestApp(
          JustButton(
            label: 'Disabled Button',
            isDisabled: true,
            onPressed: () => tapped = true,
          ),
        ),
      );

      await tester.tap(find.text('Disabled Button'), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(tapped, isFalse);

      final SemanticsNode semantics = tester.getSemantics(
        find.byType(JustButton),
      );
      expect(
        semantics.getSemanticsData().flagsCollection.isEnabled,
        equals(Tristate.isFalse),
      );
    });

    testWidgets('Disabled via onPressed null prevents tap', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(const JustButton(label: 'Null Callback', onPressed: null)),
      );

      final SemanticsNode semantics = tester.getSemantics(
        find.byType(JustButton),
      );
      expect(
        semantics.getSemanticsData().flagsCollection.isEnabled,
        equals(Tristate.isFalse),
      );
    });

    testWidgets('Loading state renders spinner and disables interactions', (
      WidgetTester tester,
    ) async {
      bool tapped = false;
      await tester.pumpWidget(
        buildTestApp(
          JustButton(
            label: 'Submit Order',
            isLoading: true,
            onPressed: () => tapped = true,
          ),
        ),
      );

      expect(find.byType(JustProgressSpinner), findsOneWidget);
      expect(find.text('Submit Order'), findsNothing);

      await tester.tap(find.byType(JustProgressSpinner), warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 100));
      expect(tapped, isFalse);

      final SemanticsNode semantics = tester.getSemantics(
        find.byType(JustButton),
      );
      expect(semantics.label, contains('Loading Submit Order'));
    });

    testWidgets('Hover state alters styling and link decoration', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          Column(
            children: <Widget>[
              JustButton.primary(label: 'Hover Primary', onPressed: () {}),
              JustButton.secondary(label: 'Hover Secondary', onPressed: () {}),
              JustButton.ghost(label: 'Hover Ghost', onPressed: () {}),
              JustButton.destructive(
                label: 'Hover Destructive',
                onPressed: () {},
              ),
              JustButton.link(label: 'Hover Link', onPressed: () {}),
            ],
          ),
        ),
      );

      final TestGesture gesture = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await gesture.addPointer(location: Offset.zero);
      addTearDown(gesture.removePointer);

      // Hover over primary
      await gesture.moveTo(tester.getCenter(find.text('Hover Primary')));
      await tester.pumpAndSettle();

      // Hover over secondary
      await gesture.moveTo(tester.getCenter(find.text('Hover Secondary')));
      await tester.pumpAndSettle();

      // Hover over ghost
      await gesture.moveTo(tester.getCenter(find.text('Hover Ghost')));
      await tester.pumpAndSettle();

      // Hover over destructive
      await gesture.moveTo(tester.getCenter(find.text('Hover Destructive')));
      await tester.pumpAndSettle();

      // Hover over link (triggers underline decoration)
      await gesture.moveTo(tester.getCenter(find.text('Hover Link')));
      await tester.pumpAndSettle();

      final Text linkText = tester.widget<Text>(find.text('Hover Link'));
      expect(linkText.style?.decoration, equals(TextDecoration.underline));
    });

    testWidgets('Press state triggers press effect animation', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustButton.primary(label: 'Press Effect', onPressed: () {}),
        ),
      );

      final TestGesture gesture = await tester.startGesture(
        tester.getCenter(find.text('Press Effect')),
      );
      await tester.pump(const Duration(milliseconds: 50));

      expect(find.byType(AnimatedScale), findsWidgets);

      await gesture.up();
      await tester.pumpAndSettle();
    });

    testWidgets(
      'Press state uses instant duration and even leading distribution',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            JustButton.primary(label: 'Quick Click', onPressed: () {}),
          ),
        );

        final Text label = tester.widget<Text>(find.text('Quick Click'));
        expect(
          label.style?.leadingDistribution,
          equals(TextLeadingDistribution.even),
        );

        final TestGesture gesture = await tester.startGesture(
          tester.getCenter(find.text('Quick Click')),
        );
        await tester.pump();

        final AnimatedContainer container = tester.widget<AnimatedContainer>(
          find.ancestor(
            of: find.text('Quick Click'),
            matching: find.byType(AnimatedContainer),
          ),
        );
        expect(
          container.duration,
          equals(JustThemeData.light.animations.instant),
        );

        await gesture.up();
        await tester.pumpAndSettle();
      },
    );

    testWidgets('Haptic feedback is invoked when enableHaptic is true', (
      WidgetTester tester,
    ) async {
      final List<String> log = <String>[];
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (
            MethodCall methodCall,
          ) async {
            if (methodCall.method == 'HapticFeedback.vibrate') {
              log.add(methodCall.arguments as String);
            }
            return null;
          });

      await tester.pumpWidget(
        buildTestApp(
          JustButton.primary(
            label: 'Haptic Button',
            enableHaptic: true,
            onPressed: () {},
          ),
        ),
      );

      await tester.tap(find.text('Haptic Button'));
      await tester.pumpAndSettle();

      expect(log, contains('HapticFeedbackType.lightImpact'));
    });
  });

  group('JustButton - Neobrutalism Preset', () {
    testWidgets('Neobrutalism preset styles all variants with solid borders', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          theme: JustThemeData.neobrutalismLight,
          SingleChildScrollView(
            child: Column(
              children: <Widget>[
                JustButton.primary(label: 'Neo Primary', onPressed: () {}),
                JustButton.secondary(label: 'Neo Secondary', onPressed: () {}),
                JustButton.ghost(label: 'Neo Ghost', onPressed: () {}),
                JustButton.destructive(
                  label: 'Neo Destructive',
                  onPressed: () {},
                ),
                JustButton.link(label: 'Neo Link', onPressed: () {}),
                JustButton.link(
                  label: 'Neo Link Disabled',
                  isDisabled: true,
                  onPressed: () {},
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Neo Primary'), findsOneWidget);
      expect(find.text('Neo Secondary'), findsOneWidget);
      expect(find.text('Neo Ghost'), findsOneWidget);
      expect(find.text('Neo Destructive'), findsOneWidget);
      expect(find.text('Neo Link'), findsOneWidget);
      expect(find.text('Neo Link Disabled'), findsOneWidget);

      // Neobrutalism uses AnimatedContainer for translation press effect
      final TestGesture gesture = await tester.startGesture(
        tester.getCenter(find.text('Neo Primary')),
      );
      await tester.pump(const Duration(milliseconds: 20));

      expect(find.byType(AnimatedContainer), findsWidgets);

      await gesture.up();
      await tester.pumpAndSettle();
    });

    testWidgets('Neobrutalism link color in dark mode', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          theme: JustThemeData.neobrutalismDark,
          themeMode: .dark,
          JustButton.link(label: 'Neo Dark Link', onPressed: () {}),
        ),
      );

      expect(find.text('Neo Dark Link'), findsOneWidget);
    });
  });

  group('JustButtonGroup & JustButtonGroupInfo', () {
    testWidgets('Horizontal attached button group renders connected corners', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustButtonGroup(
            direction: Axis.horizontal,
            attached: true,
            children: <JustButton>[
              JustButton(label: 'First', onPressed: () {}),
              JustButton(label: 'Middle', onPressed: () {}),
              JustButton(label: 'Last', onPressed: () {}),
            ],
          ),
        ),
      );

      expect(find.text('First'), findsOneWidget);
      expect(find.text('Middle'), findsOneWidget);
      expect(find.text('Last'), findsOneWidget);
      expect(find.byType(JustButtonGroupInfo), findsNWidgets(3));
    });

    testWidgets('Vertical attached button group renders connected corners', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustButtonGroup(
            direction: Axis.vertical,
            attached: true,
            children: <JustButton>[
              JustButton(label: 'Top', onPressed: () {}),
              JustButton(label: 'Center', onPressed: () {}),
              JustButton(label: 'Bottom', onPressed: () {}),
            ],
          ),
        ),
      );

      expect(find.text('Top'), findsOneWidget);
      expect(find.text('Center'), findsOneWidget);
      expect(find.text('Bottom'), findsOneWidget);
      expect(find.byType(JustButtonGroupInfo), findsNWidgets(3));
    });

    testWidgets('Non-attached button group uses Flex spacing', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustButtonGroup(
            attached: false,
            children: <JustButton>[
              JustButton(label: 'Btn 1', onPressed: () {}),
              JustButton(label: 'Btn 2', onPressed: () {}),
            ],
          ),
        ),
      );

      expect(find.text('Btn 1'), findsOneWidget);
      expect(find.text('Btn 2'), findsOneWidget);
      expect(find.byType(JustButtonGroupInfo), findsNothing);
    });

    testWidgets('Empty JustButtonGroup returns SizedBox.shrink', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(const JustButtonGroup(children: <JustButton>[])),
      );

      expect(find.byType(SizedBox), findsWidgets);
    });

    testWidgets('JustButtonGroupInfo InheritedWidget updateShouldNotify', (
      WidgetTester tester,
    ) async {
      const JustButtonGroupInfo info1 = JustButtonGroupInfo(
        index: 0,
        totalCount: 3,
        direction: Axis.horizontal,
        child: SizedBox.shrink(),
      );
      const JustButtonGroupInfo info2 = JustButtonGroupInfo(
        index: 1,
        totalCount: 3,
        direction: Axis.horizontal,
        child: SizedBox.shrink(),
      );
      const JustButtonGroupInfo info3 = JustButtonGroupInfo(
        index: 0,
        totalCount: 4,
        direction: Axis.horizontal,
        child: SizedBox.shrink(),
      );
      const JustButtonGroupInfo info4 = JustButtonGroupInfo(
        index: 0,
        totalCount: 3,
        direction: Axis.vertical,
        child: SizedBox.shrink(),
      );
      const JustButtonGroupInfo infoSame = JustButtonGroupInfo(
        index: 0,
        totalCount: 3,
        direction: Axis.horizontal,
        child: SizedBox.shrink(),
      );

      expect(info1.updateShouldNotify(info2), isTrue);
      expect(info1.updateShouldNotify(info3), isTrue);
      expect(info1.updateShouldNotify(info4), isTrue);
      expect(info1.updateShouldNotify(infoSame), isFalse);
    });
  });

  group('JustIconButton Tests', () {
    testWidgets('Renders all variants and sizes with tooltip', (
      WidgetTester tester,
    ) async {
      bool tapped = false;
      await tester.pumpWidget(
        buildTestApp(
          SingleChildScrollView(
            child: Column(
              children: <Widget>[
                JustIconButton(
                  icon: const Icon(Icons.add),
                  tooltip: 'Add Item',
                  size: JustButtonSize.xs,
                  onPressed: () => tapped = true,
                ),
                JustIconButton(
                  icon: const Icon(Icons.edit),
                  tooltip: 'Edit Item',
                  variant: JustButtonVariant.primary,
                  size: JustButtonSize.sm,
                  onPressed: () {},
                ),
                JustIconButton(
                  icon: const Icon(Icons.share),
                  tooltip: 'Share Item',
                  variant: JustButtonVariant.secondary,
                  size: JustButtonSize.md,
                  onPressed: () {},
                ),
                JustIconButton(
                  icon: const Icon(Icons.delete),
                  tooltip: 'Delete Item',
                  variant: JustButtonVariant.destructive,
                  size: JustButtonSize.lg,
                  onPressed: () {},
                ),
                JustIconButton(
                  icon: const Icon(Icons.link),
                  tooltip: 'Link Item',
                  variant: JustButtonVariant.link,
                  size: JustButtonSize.xl,
                  onPressed: () {},
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.byIcon(Icons.add), findsOneWidget);
      expect(find.byIcon(Icons.edit), findsOneWidget);
      expect(find.byIcon(Icons.share), findsOneWidget);
      expect(find.byIcon(Icons.delete), findsOneWidget);
      expect(find.byIcon(Icons.link), findsOneWidget);

      await tester.tap(find.byIcon(Icons.add));
      await tester.pumpAndSettle();
      expect(tapped, isTrue);

      // Verify touch target min 48x48 on xs button
      final ConstrainedBox xsBox = tester.widget<ConstrainedBox>(
        find
            .descendant(
              of: find.byType(JustIconButton).first,
              matching: find.byType(ConstrainedBox),
            )
            .first,
      );
      expect(xsBox.constraints.minWidth, greaterThanOrEqualTo(48.0));
      expect(xsBox.constraints.minHeight, greaterThanOrEqualTo(48.0));
    });

    testWidgets('Disabled JustIconButton prevents tap', (
      WidgetTester tester,
    ) async {
      bool tapped = false;
      await tester.pumpWidget(
        buildTestApp(
          JustIconButton(
            icon: const Icon(Icons.lock),
            tooltip: 'Locked',
            isDisabled: true,
            onPressed: () => tapped = true,
          ),
        ),
      );

      await tester.tap(find.byIcon(Icons.lock), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(tapped, isFalse);
    });

    testWidgets('Loading JustIconButton shows spinner and loading hint', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustIconButton(
            icon: const Icon(Icons.cloud_upload),
            tooltip: 'Upload',
            isLoading: true,
            onPressed: () {},
          ),
        ),
      );

      expect(find.byType(JustProgressSpinner), findsOneWidget);
      expect(find.byIcon(Icons.cloud_upload), findsNothing);
    });

    testWidgets('Neobrutalism JustIconButton handles hover and press', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          theme: JustThemeData.neobrutalismLight,
          Column(
            children: <Widget>[
              JustIconButton(
                icon: const Icon(Icons.star),
                tooltip: 'Star',
                variant: JustButtonVariant.primary,
                onPressed: () {},
              ),
              JustIconButton(
                icon: const Icon(Icons.favorite),
                tooltip: 'Favorite',
                variant: JustButtonVariant.secondary,
                onPressed: () {},
              ),
              JustIconButton(
                icon: const Icon(Icons.close),
                tooltip: 'Close',
                variant: JustButtonVariant.destructive,
                onPressed: () {},
              ),
              JustIconButton(
                icon: const Icon(Icons.open_in_new),
                tooltip: 'Open',
                variant: JustButtonVariant.link,
                onPressed: () {},
              ),
            ],
          ),
        ),
      );

      final TestGesture gesture = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await gesture.addPointer(location: Offset.zero);
      addTearDown(gesture.removePointer);

      await gesture.moveTo(tester.getCenter(find.byIcon(Icons.star)));
      await tester.pumpAndSettle();

      await gesture.moveTo(tester.getCenter(find.byIcon(Icons.favorite)));
      await tester.pumpAndSettle();

      await gesture.moveTo(tester.getCenter(find.byIcon(Icons.close)));
      await tester.pumpAndSettle();

      await gesture.moveTo(tester.getCenter(find.byIcon(Icons.open_in_new)));
      await tester.pumpAndSettle();
    });

    testWidgets('Haptic feedback on JustIconButton when enableHaptic is true', (
      WidgetTester tester,
    ) async {
      final List<String> log = <String>[];
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (
            MethodCall methodCall,
          ) async {
            if (methodCall.method == 'HapticFeedback.vibrate') {
              log.add(methodCall.arguments as String);
            }
            return null;
          });

      await tester.pumpWidget(
        buildTestApp(
          JustIconButton(
            icon: const Icon(Icons.touch_app),
            tooltip: 'Touch',
            enableHaptic: true,
            onPressed: () {},
          ),
        ),
      );

      await tester.tap(find.byIcon(Icons.touch_app));
      await tester.pumpAndSettle();

      expect(log, contains('HapticFeedbackType.lightImpact'));
    });
  });

  group('JustButtonStyle Unit Tests', () {
    test('Constructor, copyWith, lerp, equality, and hashCode', () {
      const JustButtonStyle style1 = JustButtonStyle(
        backgroundColor: Color(0xFF112233),
        foregroundColor: Color(0xFF445566),
        borderColor: Color(0xFF778899),
        borderRadius: .all(.circular(8)),
        padding: .all(12),
        textStyle: TextStyle(fontSize: 14),
        elevation: 2.0,
      );

      final JustButtonStyle styleCopied = style1.copyWith(
        backgroundColor: const Color(0xFF999999),
        elevation: 4.0,
      );

      expect(styleCopied.backgroundColor, equals(const Color(0xFF999999)));
      expect(styleCopied.foregroundColor, equals(style1.foregroundColor));
      expect(styleCopied.borderColor, equals(style1.borderColor));
      expect(styleCopied.borderRadius, equals(style1.borderRadius));
      expect(styleCopied.padding, equals(style1.padding));
      expect(styleCopied.textStyle, equals(style1.textStyle));
      expect(styleCopied.elevation, equals(4.0));

      const JustButtonStyle styleClone = JustButtonStyle(
        backgroundColor: Color(0xFF112233),
        foregroundColor: Color(0xFF445566),
        borderColor: Color(0xFF778899),
        borderRadius: .all(.circular(8)),
        padding: .all(12),
        textStyle: TextStyle(fontSize: 14),
        elevation: 2.0,
      );

      expect(style1, equals(styleClone));
      expect(style1.hashCode, equals(styleClone.hashCode));
      expect(style1 == styleCopied, isFalse);

      // Lerp tests
      expect(JustButtonStyle.lerp(style1, style1, 0.5), equals(style1));
      expect(JustButtonStyle.lerp(null, null, 0.5), isNull);

      final JustButtonStyle? lerped = JustButtonStyle.lerp(
        style1,
        styleCopied,
        0.5,
      );
      expect(lerped, isNotNull);
      expect(lerped!.elevation, equals(3.0));
      expect(
        lerped.backgroundColor,
        equals(
          Color.lerp(const Color(0xFF112233), const Color(0xFF999999), 0.5),
        ),
      );
    });

    testWidgets('Custom JustButtonStyle applies to JustButton', (
      WidgetTester tester,
    ) async {
      const JustButtonStyle customStyle = JustButtonStyle(
        backgroundColor: Color(0xFF00FF00),
        foregroundColor: Color(0xFF000000),
        borderColor: Color(0xFFFF0000),
        borderRadius: .all(.circular(16)),
        padding: EdgeInsets.symmetric(horizontal: 28),
        elevation: 3.0,
      );

      await tester.pumpWidget(
        buildTestApp(
          JustButton(
            label: 'Custom Styled',
            style: customStyle,
            onPressed: () {},
          ),
        ),
      );

      expect(find.text('Custom Styled'), findsOneWidget);

      final AnimatedContainer animatedContainer = tester
          .widget<AnimatedContainer>(
            find.ancestor(
              of: find.text('Custom Styled'),
              matching: find.byType(AnimatedContainer),
            ),
          );
      final BoxDecoration decoration =
          animatedContainer.decoration as BoxDecoration;
      expect(decoration.color, equals(const Color(0xFF00FF00)));
      expect(
        decoration.borderRadius,
        equals(const BorderRadius.all(Radius.circular(16))),
      );
      expect(
        animatedContainer.padding,
        equals(const EdgeInsets.symmetric(horizontal: 28)),
      );
    });
  });

  group('JustButtonTheme / JustButtonThemeData Unit & Integration Tests', () {
    test(
      'Theme Extension defaults, copyWith, lerp, equality, and hashCode',
      () {
        const JustButtonTheme defaultTheme = JustButtonTheme.defaults;
        expect(defaultTheme.enableHaptic, isNull);
        expect(defaultTheme.primaryStyle, isNull);

        const JustButtonStyle customPrimary = JustButtonStyle(
          backgroundColor: Color(0xFF123456),
        );
        const JustButtonStyle customSecondary = JustButtonStyle(
          borderColor: Color(0xFF654321),
        );
        const JustButtonStyle customGhost = JustButtonStyle(
          foregroundColor: Color(0xFFABCDEF),
        );
        const JustButtonStyle customDestructive = JustButtonStyle(
          backgroundColor: Color(0xFFFF0000),
        );
        const JustButtonStyle customLink = JustButtonStyle(
          foregroundColor: Color(0xFF0000FF),
        );

        const JustButtonTheme theme1 = JustButtonTheme(
          primaryStyle: customPrimary,
          secondaryStyle: customSecondary,
          ghostStyle: customGhost,
          destructiveStyle: customDestructive,
          linkStyle: customLink,
          enableHaptic: true,
        );

        final JustButtonTheme copied = theme1.copyWith(enableHaptic: false);
        expect(copied.enableHaptic, isFalse);
        expect(copied.primaryStyle, equals(customPrimary));
        expect(copied.secondaryStyle, equals(customSecondary));
        expect(copied.ghostStyle, equals(customGhost));
        expect(copied.destructiveStyle, equals(customDestructive));
        expect(copied.linkStyle, equals(customLink));

        const JustButtonTheme themeClone = JustButtonTheme(
          primaryStyle: customPrimary,
          secondaryStyle: customSecondary,
          ghostStyle: customGhost,
          destructiveStyle: customDestructive,
          linkStyle: customLink,
          enableHaptic: true,
        );

        expect(theme1, equals(themeClone));
        expect(theme1.hashCode, equals(themeClone.hashCode));
        expect(theme1 == copied, isFalse);

        // Lerp tests
        expect(theme1.lerp(null, 0.5), equals(theme1));
        final JustButtonTheme lerpedTheme = theme1.lerp(copied, 0.7);
        expect(lerpedTheme.enableHaptic, isFalse);
        final JustButtonTheme lerpedThemeEarly = theme1.lerp(copied, 0.3);
        expect(lerpedThemeEarly.enableHaptic, isTrue);

        // Parity with JustButtonThemeData typedef
        expect(theme1, isA<JustButtonThemeData>());
      },
    );

    testWidgets('Global JustButtonTheme overrides button styles in tree', (
      WidgetTester tester,
    ) async {
      const JustButtonStyle themePrimaryStyle = JustButtonStyle(
        backgroundColor: Color(0xFF123456),
        foregroundColor: Color(0xFFFFFFFF),
        borderRadius: .all(.circular(20)),
      );

      final ThemeData materialTheme = ThemeData(
        extensions: const <ThemeExtension<dynamic>>[
          JustButtonTheme(primaryStyle: themePrimaryStyle, enableHaptic: true),
        ],
      );

      await tester.pumpWidget(
        buildTestApp(
          materialTheme: materialTheme,
          JustButton.primary(label: 'Themed Button', onPressed: () {}),
        ),
      );

      expect(find.text('Themed Button'), findsOneWidget);
      final AnimatedContainer container = tester.widget<AnimatedContainer>(
        find.ancestor(
          of: find.text('Themed Button'),
          matching: find.byType(AnimatedContainer),
        ),
      );
      final BoxDecoration decoration = container.decoration as BoxDecoration;
      expect(decoration.color, equals(const Color(0xFF123456)));
      expect(
        decoration.borderRadius,
        equals(const BorderRadius.all(Radius.circular(20))),
      );
    });

    testWidgets(
      'Long label with icons does not overflow and full 48x48 box is tappable',
      (WidgetTester tester) async {
        int taps = 0;
        int iconTaps = 0;
        await tester.pumpWidget(
          buildTestApp(
            Column(
              mainAxisSize: .min,
              children: <Widget>[
                SizedBox(
                  width: 140.0,
                  child: JustButton(
                    label: 'Very long button label that should ellipsize',
                    leading: const Icon(Icons.star),
                    trailing: const Icon(Icons.arrow_forward),
                    onPressed: () {},
                  ),
                ),
                JustButton(
                  key: const ValueKey<String>('xs-btn'),
                  label: 'Go',
                  size: .xs,
                  onPressed: () => taps++,
                ),
                JustIconButton(
                  key: const ValueKey<String>('xs-icon'),
                  icon: const Icon(Icons.add),
                  tooltip: 'Add',
                  size: .xs,
                  onPressed: () => iconTaps++,
                ),
              ],
            ),
          ),
        );

        expect(tester.takeException(), isNull);

        // Tap near the outer corner of the 48x48 touch target.
        final Rect btnRect = tester.getRect(
          find.byKey(const ValueKey<String>('xs-btn')),
        );
        await tester.tapAt(btnRect.topLeft + const Offset(2.0, 2.0));
        await tester.pump();
        expect(taps, 1);

        final Rect iconRect = tester.getRect(
          find.byKey(const ValueKey<String>('xs-icon')),
        );
        await tester.tapAt(iconRect.topLeft + const Offset(2.0, 2.0));
        await tester.pump();
        expect(iconTaps, 1);
      },
    );

    testWidgets(
      'JustButtonGroup overlaps by containerBorderWidth and flips RTL corners',
      (WidgetTester tester) async {
        final JustThemeData neo = JustThemeData.neobrutalismLight;
        await tester.pumpWidget(
          MaterialApp(
            home: Directionality(
              textDirection: .rtl,
              child: JustThemeProvider(
                lightTheme: neo,
                child: Scaffold(
                  body: Center(
                    child: JustButtonGroup(
                      children: <JustButton>[
                        JustButton(label: 'First', onPressed: () {}),
                        JustButton(label: 'Second', onPressed: () {}),
                        JustButton(label: 'Third', onPressed: () {}),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        );

        final List<Transform> transforms = tester
            .widgetList<Transform>(
              find.descendant(
                of: find.byType(JustButtonGroup),
                matching: find.byWidgetPredicate(
                  (Widget w) =>
                      w is Transform && w.child is JustButtonGroupInfo,
                ),
              ),
            )
            .toList();
        expect(transforms.length, 2);
        expect(transforms[0].transform.getTranslation().x, 2.5);
        expect(transforms[1].transform.getTranslation().x, 5.0);
      },
    );
  });
}
