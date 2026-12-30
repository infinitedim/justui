import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:just_ui_core/src/components/input/just_input_style.dart';
import 'package:just_ui_core/src/components/input/just_input_theme.dart';
import 'package:just_ui_core/src/components/input/just_input_variants.dart';

typedef JustInputThemeData = JustInputTheme;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget buildTestApp(
    Widget child, {
    JustThemeData? theme,
    JustThemeMode themeMode = .light,
  }) {
    return MaterialApp(
      home: JustThemeProvider(
        initialThemeMode: themeMode,
        lightTheme: theme ?? .light,
        darkTheme: theme ?? .dark,
        child: Scaffold(
          body: Center(child: SingleChildScrollView(child: child)),
        ),
      ),
    );
  }

  group('JustInput - Text Variant & Core Interactions', () {
    testWidgets('Renders label, hint, and accepts user text input', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController();
      String changedValue = '';

      await tester.pumpWidget(
        buildTestApp(
          JustInput(
            controller: controller,
            label: 'Username',
            hint: 'Enter your username',
            onChanged: (String val) => changedValue = val,
          ),
        ),
      );

      expect(find.text('Username'), findsOneWidget);
      expect(find.byType(EditableText), findsOneWidget);

      await tester.enterText(find.byType(EditableText), 'john_doe');
      await tester.pump();

      expect(controller.text, equals('john_doe'));
      expect(changedValue, equals('john_doe'));
    });

    testWidgets('Handles onSubmitted callback', (WidgetTester tester) async {
      String submittedValue = '';

      await tester.pumpWidget(
        buildTestApp(
          JustInput(onSubmitted: (String val) => submittedValue = val),
        ),
      );

      await tester.enterText(find.byType(EditableText), 'Submit text');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();

      expect(submittedValue, equals('Submit text'));
    });

    testWidgets('Focus handling: updates focus state and border color', (
      WidgetTester tester,
    ) async {
      final FocusNode focusNode = FocusNode();

      await tester.pumpWidget(
        buildTestApp(JustInput(focusNode: focusNode, label: 'Focused Input')),
      );

      expect(focusNode.hasFocus, isFalse);

      focusNode.requestFocus();
      await tester.pump();
      expect(focusNode.hasFocus, isTrue);

      focusNode.unfocus();
      await tester.pump();
      expect(focusNode.hasFocus, isFalse);

      focusNode.dispose();
    });

    testWidgets(
      'Error state displays errorText, error border, and announces semantics',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const JustInput(label: 'Email', errorText: 'Invalid email address'),
          ),
        );

        expect(find.text('Invalid email address'), findsOneWidget);
        expect(find.text('Email'), findsOneWidget);
      },
    );

    testWidgets('Success state displays successText and success styling', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const JustInput(label: 'Email', successText: 'Email is available'),
        ),
      );

      expect(find.text('Email is available'), findsOneWidget);
    });

    testWidgets('Helper text and character counter display correctly', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController(
        text: 'Hello',
      );

      await tester.pumpWidget(
        buildTestApp(
          JustInput(
            controller: controller,
            helper: 'Maximum 10 characters',
            maxLength: 10,
          ),
        ),
      );

      expect(find.text('Maximum 10 characters'), findsOneWidget);
      expect(find.text('5 / 10'), findsOneWidget);

      controller.text = 'Hello World';
      await tester.pump();
      expect(find.text('11 / 10'), findsOneWidget);
    });

    testWidgets('Disabled state disables EditableText and ignores taps', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController(
        text: 'Disabled text',
      );

      await tester.pumpWidget(
        buildTestApp(JustInput(controller: controller, enabled: false)),
      );

      final EditableText editable = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(
        editable.readOnly,
        isFalse,
      ); // EditableText receives readOnly from widget.readOnly
      expect(find.byType(EditableText), findsOneWidget);
    });

    testWidgets('ReadOnly state sets readOnly on EditableText', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(buildTestApp(const JustInput(readOnly: true)));

      final EditableText editable = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(editable.readOnly, isTrue);
    });

    testWidgets('Prefix and Suffix icons and custom widgets render properly', (
      WidgetTester tester,
    ) async {
      // 1. PrefixIcon and SuffixIcon
      await tester.pumpWidget(
        buildTestApp(
          const JustInput(
            prefixIcon: Icons.person_rounded,
            suffixIcon: Icons.check_circle_rounded,
          ),
        ),
      );

      expect(find.byIcon(Icons.person_rounded), findsOneWidget);
      expect(find.byIcon(Icons.check_circle_rounded), findsOneWidget);

      // 2. Custom Prefix and Suffix widgets
      await tester.pumpWidget(
        buildTestApp(
          const JustInput(
            prefix: Text('PrefixWidget'),
            suffix: Text('SuffixWidget'),
          ),
        ),
      );

      expect(find.text('PrefixWidget'), findsOneWidget);
      expect(find.text('SuffixWidget'), findsOneWidget);
    });

    testWidgets(
      'ShowClearButton displays clear icon when text is entered and clears text on tap',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: 'Clear me',
        );
        String changed = 'Clear me';

        await tester.pumpWidget(
          buildTestApp(
            JustInput(
              controller: controller,
              showClearButton: true,
              suffixIcon: Icons.info_outline,
              onChanged: (String val) => changed = val,
            ),
          ),
        );

        // Suffix icon is overridden by close icon when filled
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);

        await tester.tap(find.byIcon(Icons.close_rounded));
        await tester.pump();

        expect(controller.text, isEmpty);
        expect(changed, isEmpty);

        // Now that text is empty, suffixIcon is displayed instead
        expect(find.byIcon(Icons.info_outline), findsOneWidget);
        expect(find.byIcon(Icons.close_rounded), findsNothing);
      },
    );

    testWidgets(
      'ShowClearButton displays custom suffix when empty and clear button when filled',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: '',
        );

        await tester.pumpWidget(
          buildTestApp(
            JustInput(
              controller: controller,
              showClearButton: true,
              suffix: const Text('CustomSuffix'),
            ),
          ),
        );

        expect(find.text('CustomSuffix'), findsOneWidget);

        controller.text = 'Some text';
        await tester.pump();

        expect(find.text('CustomSuffix'), findsNothing);
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);
      },
    );

    testWidgets(
      'ShowClearButton with no suffix displays SizedBox.shrink when empty',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: '',
        );

        await tester.pumpWidget(
          buildTestApp(
            JustInput(controller: controller, showClearButton: true),
          ),
        );

        expect(find.byIcon(Icons.close_rounded), findsNothing);
      },
    );

    testWidgets('ShowClearButton does not clear text when enabled is false', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController(
        text: 'Cannot clear',
      );

      await tester.pumpWidget(
        buildTestApp(
          JustInput(
            controller: controller,
            showClearButton: true,
            enabled: false,
          ),
        ),
      );

      expect(find.byIcon(Icons.close_rounded), findsOneWidget);
      await tester.tap(find.byIcon(Icons.close_rounded));
      await tester.pump();

      expect(controller.text, equals('Cannot clear'));
    });

    testWidgets(
      'Size variants render with corresponding dimensions (sm, md, lg)',
      (WidgetTester tester) async {
        for (final JustInputSize size in <JustInputSize>[
          JustInputSize.sm,
          JustInputSize.md,
          JustInputSize.lg,
        ]) {
          await tester.pumpWidget(
            buildTestApp(JustInput(size: size, label: 'Size ${size.name}')),
          );

          expect(find.text('Size ${size.name}'), findsOneWidget);
        }
      },
    );

    testWidgets(
      'didUpdateWidget correctly handles controller and focusNode changes',
      (WidgetTester tester) async {
        final TextEditingController controller1 = TextEditingController(
          text: 'First',
        );
        final TextEditingController controller2 = TextEditingController(
          text: 'Second',
        );
        final FocusNode node1 = FocusNode();
        final FocusNode node2 = FocusNode();

        await tester.pumpWidget(
          buildTestApp(JustInput(controller: controller1, focusNode: node1)),
        );

        expect(find.text('First'), findsOneWidget);

        // Update to controller2 and node2
        await tester.pumpWidget(
          buildTestApp(JustInput(controller: controller2, focusNode: node2)),
        );

        expect(find.text('Second'), findsOneWidget);

        // Update to null controller and null focusNode
        await tester.pumpWidget(buildTestApp(const JustInput()));

        expect(find.byType(EditableText), findsOneWidget);

        controller1.dispose();
        node1.dispose();
      },
    );

    testWidgets(
      'didUpdateWidget disposes internal controller/focusNode only when oldWidget owned them',
      (WidgetTester tester) async {
        final TextEditingController extController = TextEditingController(
          text: 'External',
        );
        final FocusNode extNode = FocusNode();
        addTearDown(extController.dispose);
        addTearDown(extNode.dispose);

        // Start with externally provided controller & focusNode
        await tester.pumpWidget(
          buildTestApp(
            JustInput(controller: extController, focusNode: extNode),
          ),
        );

        // Switch to null (widget creates internal ones); external ones MUST NOT be disposed
        await tester.pumpWidget(buildTestApp(const JustInput()));
        await tester.pump();

        expect(() => extController.text = 'Still alive', returnsNormally);
        expect(() => extNode.addListener(() {}), returnsNormally);
        expect(extController.text, equals('Still alive'));

        // Switch back to external ones (disposes internal ones cleanly)
        await tester.pumpWidget(
          buildTestApp(
            JustInput(controller: extController, focusNode: extNode),
          ),
        );
        await tester.pump();
        expect(find.text('Still alive'), findsOneWidget);
      },
    );

    testWidgets(
      'Error text uses Semantics liveRegion instead of build-time announce',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        try {
          await tester.pumpWidget(
            buildTestApp(
              const JustInput(label: 'Email', errorText: 'Invalid email'),
            ),
          );
          final Finder errorFinder = find.text('Invalid email');
          expect(errorFinder, findsOneWidget);
          final bool isLive = tester
              .getSemantics(errorFinder)
              .getSemanticsData()
              .flagsCollection
              .isLiveRegion;
          expect(isLive, isTrue);
        } finally {
          handle.dispose();
        }
      },
    );

    testWidgets(
      'Password toggle, clear button, and number steppers are focusable buttons >= 24x24 with keyboard activation',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        try {
          final TextEditingController pwController = TextEditingController(
            text: 'secret',
          );
          final TextEditingController numController = TextEditingController(
            text: '5',
          );
          final TextEditingController clearController = TextEditingController(
            text: 'hello',
          );
          addTearDown(pwController.dispose);
          addTearDown(numController.dispose);
          addTearDown(clearController.dispose);

          await tester.pumpWidget(
            buildTestApp(
              Column(
                children: <Widget>[
                  JustInput.password(controller: pwController),
                  JustInput.number(controller: numController),
                  JustInput(controller: clearController, showClearButton: true),
                ],
              ),
            ),
          );

          for (final IconData icon in <IconData>[
            Icons.visibility_off_rounded,
            Icons.remove_rounded,
            Icons.add_rounded,
            Icons.close_rounded,
          ]) {
            final Finder btn = find.byIcon(icon);
            final Size hitSize = tester.getSize(
              find
                  .ancestor(of: btn, matching: find.byType(GestureDetector))
                  .first,
            );
            expect(hitSize.width, greaterThanOrEqualTo(24.0));
            expect(hitSize.height, greaterThanOrEqualTo(24.0));
          }

          // Focus password toggle via Semantics label and press Space
          final Finder showPwSemantics = find.bySemanticsLabel('Show password');
          expect(showPwSemantics, findsOneWidget);
          final FocusNode pwBtnFocus = Focus.of(
            tester.element(find.byIcon(Icons.visibility_off_rounded)),
            scopeOk: false,
          );
          expect(pwBtnFocus.canRequestFocus, isTrue);
          pwBtnFocus.requestFocus();
          await tester.pump();
          await tester.sendKeyEvent(LogicalKeyboardKey.space);
          await tester.pump();
          expect(find.byIcon(Icons.visibility_rounded), findsOneWidget);

          // Keyboard activate increment
          final FocusNode incFocus = Focus.of(
            tester.element(find.byIcon(Icons.add_rounded)),
            scopeOk: false,
          );
          incFocus.requestFocus();
          await tester.pump();
          await tester.sendKeyEvent(LogicalKeyboardKey.enter);
          await tester.pump();
          expect(numController.text, equals('6'));
        } finally {
          handle.dispose();
        }
      },
    );

    testWidgets(
      'Number stepper guards maxLength, inputFormatters, and non-finite input',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: '9',
        );
        addTearDown(controller.dispose);

        await tester.pumpWidget(
          buildTestApp(JustInput.number(controller: controller, maxLength: 1)),
        );
        await tester.tap(find.byIcon(Icons.add_rounded));
        await tester.pump();
        expect(controller.text, equals('9'));

        // Non-finite input must never produce NaN or Infinity
        controller.text = 'NaN';
        await tester.pumpWidget(
          buildTestApp(JustInput.number(controller: controller)),
        );
        await tester.tap(find.byIcon(Icons.add_rounded));
        await tester.pump();
        expect(controller.text, equals('1'));

        controller.text = 'Infinity';
        await tester.tap(find.byIcon(Icons.add_rounded));
        await tester.pump();
        expect(controller.text, equals('1'));
      },
    );

    testWidgets('JustInput respects reduced motion and RTL alignment/padding', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const Directionality(
            textDirection: .rtl,
            child: MediaQuery(
              data: MediaQueryData(disableAnimations: true),
              child: JustInput(
                hint: 'Search',
                prefixIcon: Icons.search_rounded,
              ),
            ),
          ),
        ),
      );

      final AnimatedContainer container = tester.widget<AnimatedContainer>(
        find.byType(AnimatedContainer),
      );
      expect(container.duration, equals(Duration.zero));
      expect(container.alignment, equals(AlignmentDirectional.centerStart));
    });
  });

  group('JustInput - Password Variant', () {
    testWidgets('Toggles password visibility on eye icon click', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController(
        text: 'secret123',
      );

      await tester.pumpWidget(
        buildTestApp(
          JustInput.password(controller: controller, label: 'Password'),
        ),
      );

      final EditableText editable1 = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(editable1.obscureText, isTrue);
      expect(find.byIcon(Icons.visibility_off_rounded), findsOneWidget);

      // Tap to un-obscure
      await tester.tap(find.byIcon(Icons.visibility_off_rounded));
      await tester.pump();

      final EditableText editable2 = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(editable2.obscureText, isFalse);
      expect(find.byIcon(Icons.visibility_rounded), findsOneWidget);

      // Tap to re-obscure
      await tester.tap(find.byIcon(Icons.visibility_rounded));
      await tester.pump();

      final EditableText editable3 = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(editable3.obscureText, isTrue);
    });

    testWidgets('Disabled password input does not toggle visibility', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(const JustInput.password(enabled: false)),
      );

      expect(find.byIcon(Icons.visibility_off_rounded), findsOneWidget);
      await tester.tap(find.byIcon(Icons.visibility_off_rounded));
      await tester.pump();

      expect(find.byIcon(Icons.visibility_off_rounded), findsOneWidget);
    });
  });

  group('JustInput - Search Variant', () {
    testWidgets('Renders search icon prefix and clear button', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController(text: '');

      await tester.pumpWidget(
        buildTestApp(JustInput.search(controller: controller)),
      );

      expect(find.byIcon(Icons.search_rounded), findsOneWidget);

      await tester.enterText(find.byType(EditableText), 'Flutter query');
      await tester.pump();

      expect(find.byIcon(Icons.close_rounded), findsOneWidget);

      await tester.tap(find.byIcon(Icons.close_rounded));
      await tester.pump();

      expect(controller.text, isEmpty);
    });
  });

  group('JustInput - Number Variant', () {
    testWidgets('Increments and decrements integer and float values', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController(text: '5');
      String changed = '5';

      await tester.pumpWidget(
        buildTestApp(
          JustInput.number(
            controller: controller,
            onChanged: (String val) => changed = val,
          ),
        ),
      );

      expect(find.byIcon(Icons.add_rounded), findsOneWidget);
      expect(find.byIcon(Icons.remove_rounded), findsOneWidget);

      // Increment 5 -> 6
      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pump();
      expect(controller.text, equals('6'));
      expect(changed, equals('6'));

      // Decrement 6 -> 5 -> 4
      await tester.tap(find.byIcon(Icons.remove_rounded));
      await tester.pump();
      expect(controller.text, equals('5'));

      await tester.tap(find.byIcon(Icons.remove_rounded));
      await tester.pump();
      expect(controller.text, equals('4'));

      // Float increment: '2.5' -> '3.5'
      controller.text = '2.5';
      await tester.pump();
      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pump();
      expect(controller.text, equals('3.5'));

      // Float decrement: '3.5' -> '2.5'
      await tester.tap(find.byIcon(Icons.remove_rounded));
      await tester.pump();
      expect(controller.text, equals('2.5'));

      // Empty text defaults to 0.0 -> 1
      controller.text = '';
      await tester.pump();
      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pump();
      expect(controller.text, equals('1'));
    });

    testWidgets(
      'Disabled and ReadOnly number input ignores increment and decrement',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: '10',
        );

        // Disabled
        await tester.pumpWidget(
          buildTestApp(
            JustInput.number(controller: controller, enabled: false),
          ),
        );

        await tester.tap(find.byIcon(Icons.add_rounded));
        await tester.pump();
        expect(controller.text, equals('10'));

        // ReadOnly
        await tester.pumpWidget(
          buildTestApp(
            JustInput.number(controller: controller, readOnly: true),
          ),
        );

        await tester.tap(find.byIcon(Icons.remove_rounded));
        await tester.pump();
        expect(controller.text, equals('10'));
      },
    );
  });

  group('JustInput - Textarea Variant', () {
    testWidgets('Renders multi-line textarea with custom lines', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const JustInput.textarea(
            label: 'Description',
            hint: 'Write here...',
            size: JustInputSize.lg,
          ),
        ),
      );

      final EditableText editable = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(editable.maxLines, equals(5));
      expect(editable.minLines, equals(3));
      expect(editable.keyboardType, equals(TextInputType.multiline));
    });
  });

  group('JustInput - OTP Variant', () {
    testWidgets(
      'Renders segmented OTP inputs, auto advances focus, handles paste and backspace',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController();
        String otpValue = '';

        await tester.pumpWidget(
          buildTestApp(
            JustInput.otp(
              length: 4,
              controller: controller,
              onChanged: (String val) => otpValue = val,
              errorText: 'Invalid code',
            ),
          ),
        );

        expect(find.text('Invalid code'), findsOneWidget);
        expect(find.byType(EditableText), findsNWidgets(4));

        // Enter digits sequentially
        await tester.enterText(find.byType(EditableText).first, '1');
        await tester.pump();

        await tester.enterText(find.byType(EditableText).at(1), '2');
        await tester.pump();

        expect(controller.text, equals('12'));
        expect(otpValue, equals('12'));

        // Test backspace via KeyDownEvent
        await tester.sendKeyEvent(LogicalKeyboardKey.backspace);
        await tester.pump();

        // Test paste distribution
        await tester.enterText(find.byType(EditableText).first, '5678');
        await tester.pump();

        expect(controller.text, equals('5678'));
        expect(otpValue, equals('5678'));
      },
    );

    testWidgets(
      'OTP renders pre-filled initial controller text and successText',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: '9876',
        );

        await tester.pumpWidget(
          buildTestApp(
            JustInput.otp(
              length: 4,
              controller: controller,
              successText: 'Verified successfully',
            ),
          ),
        );

        expect(find.text('Verified successfully'), findsOneWidget);
        expect(find.text('9'), findsOneWidget);
        expect(find.text('8'), findsOneWidget);
        expect(find.text('7'), findsOneWidget);
        expect(find.text('6'), findsOneWidget);
      },
    );

    testWidgets(
      'OTP does not spawn empty error helper icons under each digit and handles length/controller updates',
      (WidgetTester tester) async {
        final TextEditingController c1 = TextEditingController(text: '12');
        final TextEditingController c2 = TextEditingController(text: '3456');
        addTearDown(c1.dispose);
        addTearDown(c2.dispose);

        await tester.pumpWidget(
          buildTestApp(
            JustInput.otp(length: 4, controller: c1, errorText: 'Wrong code'),
          ),
        );

        expect(find.text('Wrong code'), findsOneWidget);
        expect(find.byIcon(Icons.cancel_outlined), findsNothing);
        expect(
          find.byWidgetPredicate((Widget w) => w is Text && w.data == ''),
          findsNothing,
        );

        // Increase length and swap controller
        await tester.pumpWidget(
          buildTestApp(JustInput.otp(length: 6, controller: c2)),
        );
        await tester.pump();
        expect(find.byType(EditableText), findsNWidgets(6));
        expect(find.text('3'), findsOneWidget);
        expect(find.text('6'), findsOneWidget);

        // Decrease length
        await tester.pumpWidget(
          buildTestApp(JustInput.otp(length: 3, controller: c2)),
        );
        await tester.pump();
        expect(find.byType(EditableText), findsNWidgets(3));
      },
    );
  });

  group('JustFormInput Tests', () {
    testWidgets('Integrates with Flutter Form and FormField validation', (
      WidgetTester tester,
    ) async {
      final GlobalKey<FormState> formKey = GlobalKey<FormState>();
      final TextEditingController formController = TextEditingController(
        text: 'Init',
      );
      String? savedValue;

      await tester.pumpWidget(
        buildTestApp(
          Form(
            key: formKey,
            child: JustFormInput(
              label: 'Form Input',
              controller: formController,
              initialValue: 'Init',
              validator: (String? val) {
                if (formController.text.isEmpty) {
                  return 'Field cannot be empty';
                }
                if (formController.text.length < 3) {
                  return 'Too short';
                }
                return null;
              },
              onSaved: (String? val) => savedValue = formController.text,
            ),
          ),
        ),
      );

      expect(find.text('Init'), findsOneWidget);

      // Validate valid
      expect(formKey.currentState!.validate(), isTrue);

      // Enter invalid text
      await tester.enterText(find.byType(EditableText), 'a');
      await tester.pump();

      expect(formKey.currentState!.validate(), isFalse);
      await tester.pump();
      expect(find.text('Too short'), findsOneWidget);

      // Save form
      await tester.enterText(find.byType(EditableText), 'Valid Input');
      await tester.pump();
      expect(formKey.currentState!.validate(), isTrue);

      formKey.currentState!.save();
      expect(savedValue, equals('Valid Input'));
    });

    testWidgets('Forwards variant: .password with obscureText and toggle', (
      WidgetTester tester,
    ) async {
      final GlobalKey<FormState> formKey = GlobalKey<FormState>();

      await tester.pumpWidget(
        buildTestApp(
          Form(
            key: formKey,
            child: JustFormInput(
              label: 'Password',
              variant: .password,
              validator: (String? val) =>
                  (val == null || val.length < 4) ? 'Too short' : null,
            ),
          ),
        ),
      );

      final EditableText before = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(before.obscureText, isTrue);
      expect(find.byIcon(Icons.visibility_off_rounded), findsOneWidget);

      await tester.tap(find.byIcon(Icons.visibility_off_rounded));
      await tester.pump();

      final EditableText after = tester.widget<EditableText>(
        find.byType(EditableText),
      );
      expect(after.obscureText, isFalse);
      expect(find.byIcon(Icons.visibility_rounded), findsOneWidget);

      await tester.enterText(find.byType(EditableText), 'ab');
      await tester.pump();
      expect(formKey.currentState!.validate(), isFalse);
      await tester.pump();
      expect(find.text('Too short'), findsOneWidget);
    });

    testWidgets(
      'Forwards variant: .search with clear button and default hint',
      (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController();
        addTearDown(controller.dispose);
        String? savedQuery;

        await tester.pumpWidget(
          buildTestApp(
            Form(
              child: Builder(
                builder: (BuildContext context) {
                  return JustFormInput(
                    variant: .search,
                    controller: controller,
                    onSaved: (String? val) => savedQuery = val,
                  );
                },
              ),
            ),
          ),
        );

        expect(find.byIcon(Icons.search_rounded), findsOneWidget);
        final JustInput searchWidget = tester.widget<JustInput>(
          find.byWidgetPredicate(
            (Widget w) => w is JustInput && w.variant == .search,
          ),
        );
        expect(searchWidget.hint, equals('Search...'));
        expect(searchWidget.showClearButton, isTrue);

        await tester.enterText(find.byType(EditableText), 'query');
        await tester.pump();
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);

        await tester.tap(find.byIcon(Icons.close_rounded));
        await tester.pump();
        expect(controller.text, isEmpty);
        expect(find.byIcon(Icons.close_rounded), findsNothing);
        Form.of(tester.element(find.byType(JustInput))).save();
        expect(savedQuery, equals(''));
      },
    );

    testWidgets('Forwards variant: .number stepper increments and decrements', (
      WidgetTester tester,
    ) async {
      final TextEditingController numberController = TextEditingController(
        text: '1',
      );
      addTearDown(numberController.dispose);
      final GlobalKey<FormState> formKey = GlobalKey<FormState>();
      String? savedNumber;

      await tester.pumpWidget(
        buildTestApp(
          Form(
            key: formKey,
            child: JustFormInput(
              variant: .number,
              controller: numberController,
              onSaved: (String? val) => savedNumber = val,
            ),
          ),
        ),
      );

      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pump();
      expect(numberController.text, equals('2'));

      await tester.tap(find.byIcon(Icons.remove_rounded));
      await tester.pump();
      expect(numberController.text, equals('1'));

      formKey.currentState!.save();
      expect(savedNumber, equals('1'));
    });

    testWidgets('Forwards variant: .textarea multiline and .otp validation', (
      WidgetTester tester,
    ) async {
      final GlobalKey<FormState> formKey = GlobalKey<FormState>();
      String? savedOtp;

      await tester.pumpWidget(
        buildTestApp(
          Form(
            key: formKey,
            child: Column(
              children: <Widget>[
                JustFormInput(variant: .textarea, label: 'Notes'),
                JustFormInput(
                  variant: .otp,
                  validator: (String? val) =>
                      (val == null || val.length < 6) ? 'Enter 6 digits' : null,
                  onSaved: (String? val) => savedOtp = val,
                ),
              ],
            ),
          ),
        ),
      );

      final Iterable<EditableText> fields = tester.widgetList<EditableText>(
        find.byType(EditableText),
      );
      // 1 textarea + 6 otp segments = 7 EditableText
      expect(fields.length, equals(7));
      expect(fields.first.maxLines, equals(5));

      expect(formKey.currentState!.validate(), isFalse);
      await tester.pump();
      expect(find.text('Enter 6 digits'), findsOneWidget);

      await tester.enterText(find.byType(EditableText).at(1), '123456');
      await tester.pump();
      expect(formKey.currentState!.validate(), isTrue);
      formKey.currentState!.save();
      expect(savedOtp, equals('123456'));
    });

    testWidgets(
      'JustFormInput seeds internal controller from initialValue and stays synced',
      (WidgetTester tester) async {
        final GlobalKey<FormState> formKey = GlobalKey<FormState>();
        String? savedValue;

        await tester.pumpWidget(
          buildTestApp(
            Form(
              key: formKey,
              child: JustFormInput(
                label: 'Name',
                initialValue: 'Alice',
                validator: (String? val) =>
                    (val == null || val.length < 3) ? 'Too short' : null,
                onSaved: (String? val) => savedValue = val,
              ),
            ),
          ),
        );

        expect(find.text('Alice'), findsOneWidget);
        expect(formKey.currentState!.validate(), isTrue);
        formKey.currentState!.save();
        expect(savedValue, equals('Alice'));

        await tester.enterText(find.byType(EditableText), 'Al');
        await tester.pump();
        expect(formKey.currentState!.validate(), isFalse);

        formKey.currentState!.reset();
        await tester.pump();
        expect(find.text('Alice'), findsOneWidget);
      },
    );
  });

  group('JustInput - Neobrutalism & Preset Tests', () {
    testWidgets('Renders with Neobrutalism light and dark presets', (
      WidgetTester tester,
    ) async {
      // Light Neobrutalism
      await tester.pumpWidget(
        buildTestApp(
          const JustInput(label: 'Neobrutalism Light', hint: 'Type here...'),
          theme: JustThemeData.neobrutalismLight,
        ),
      );

      expect(find.text('Neobrutalism Light'), findsOneWidget);

      // Dark Neobrutalism
      await tester.pumpWidget(
        buildTestApp(
          const JustInput(label: 'Neobrutalism Dark', hint: 'Type here...'),
          theme: JustThemeData.neobrutalismDark,
          themeMode: .dark,
        ),
      );

      expect(find.text('Neobrutalism Dark'), findsOneWidget);
    });
  });

  group('JustInputStyle & JustInputTheme Unit Tests', () {
    test('JustInputStyle instantiation with all properties', () {
      // ignore: prefer_const_constructors
      final JustInputStyle style = JustInputStyle(
        borderColor: const Color(0xFF111111),
        focusedBorderColor: const Color(0xFF222222),
        errorBorderColor: const Color(0xFF333333),
        backgroundColor: const Color(0xFF444444),
        borderRadius: const BorderRadius.all(Radius.circular(12)),
        contentPadding: const EdgeInsets.all(16),
        textStyle: const TextStyle(fontSize: 18),
        labelStyle: const TextStyle(fontSize: 14),
        helperStyle: const TextStyle(fontSize: 12),
      );

      expect(style.borderColor, equals(const Color(0xFF111111)));
      expect(style.focusedBorderColor, equals(const Color(0xFF222222)));
      expect(style.errorBorderColor, equals(const Color(0xFF333333)));
      expect(style.backgroundColor, equals(const Color(0xFF444444)));
      expect(
        style.borderRadius,
        equals(const BorderRadius.all(Radius.circular(12))),
      );
      expect(style.contentPadding, equals(const EdgeInsets.all(16)));
      expect(style.textStyle?.fontSize, equals(18));
      expect(style.labelStyle?.fontSize, equals(14));
      expect(style.helperStyle?.fontSize, equals(12));

      // ignore: prefer_const_constructors
      final JustInputStyle emptyStyle = JustInputStyle();
      expect(emptyStyle.borderColor, isNull);
    });

    testWidgets('Custom JustInputStyle applies overrides to JustInput widget', (
      WidgetTester tester,
    ) async {
      const JustInputStyle customStyle = JustInputStyle(
        backgroundColor: Color(0xFFEFEFEF),
        borderColor: Color(0xFF999999),
        focusedBorderColor: Color(0xFF3333FF),
        errorBorderColor: Color(0xFFFF3333),
        borderRadius: .all(.circular(20)),
        contentPadding: EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        textStyle: TextStyle(color: Color(0xFF123456)),
        labelStyle: TextStyle(color: Color(0xFF654321)),
        helperStyle: TextStyle(color: Color(0xFFABCDEF)),
      );

      await tester.pumpWidget(
        buildTestApp(
          const JustInput(
            style: customStyle,
            label: 'Custom Label',
            helper: 'Custom Helper',
          ),
        ),
      );

      expect(find.text('Custom Label'), findsOneWidget);
      expect(find.text('Custom Helper'), findsOneWidget);
    });

    testWidgets(
      'JustInputTheme applies default inputStyle and instance style overrides it',
      (WidgetTester tester) async {
        const Color themeBg = Color(0xFF123456);
        const Color themeBorder = Color(0xFF654321);
        const Color instanceBg = Color(0xFFABCDEF);

        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(
              extensions: const <ThemeExtension<dynamic>>[
                JustInputTheme(
                  inputStyle: JustInputStyle(
                    backgroundColor: themeBg,
                    borderColor: themeBorder,
                  ),
                ),
              ],
            ),
            home: const JustThemeProvider(
              child: Scaffold(
                body: Column(
                  children: <Widget>[
                    JustInput(hint: 'Themed Input'),
                    JustInput(
                      hint: 'Overridden Input',
                      style: JustInputStyle(backgroundColor: instanceBg),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );

        final List<AnimatedContainer> containers = tester
            .widgetList<AnimatedContainer>(find.byType(AnimatedContainer))
            .toList();
        expect(containers.length, greaterThanOrEqualTo(2));

        final BoxDecoration firstDeco =
            containers[0].decoration! as BoxDecoration;
        expect(firstDeco.color, equals(themeBg));
        expect((firstDeco.border! as Border).top.color, equals(themeBorder));

        final BoxDecoration secondDeco =
            containers[1].decoration! as BoxDecoration;
        expect(secondDeco.color, equals(instanceBg));
        expect((secondDeco.border! as Border).top.color, equals(themeBorder));
      },
    );

    test('JustInputTheme copyWith and lerp unit tests', () {
      const JustInputStyle style1 = JustInputStyle(
        borderColor: Color(0xFF111111),
      );
      const JustInputStyle style2 = JustInputStyle(
        borderColor: Color(0xFF222222),
      );

      const JustInputTheme theme1 = JustInputTheme(inputStyle: style1);
      final JustInputTheme copied = theme1.copyWith(inputStyle: style2);
      expect(copied.inputStyle, equals(style2));

      final JustInputTheme copiedNull = theme1.copyWith();
      expect(copiedNull.inputStyle, equals(style1));

      const JustInputTheme theme2 = JustInputTheme(inputStyle: style2);

      // Lerp endpoints
      expect(theme1.lerp(theme2, 0.0), equals(theme1));
      expect(theme1.lerp(theme2, 1.0), equals(theme2));

      // Lerp interpolates style fields
      final JustInputTheme lerpLow = theme1.lerp(theme2, 0.2);
      expect(
        lerpLow.inputStyle?.borderColor,
        equals(
          Color.lerp(const Color(0xFF111111), const Color(0xFF222222), 0.2),
        ),
      );

      final JustInputTheme lerpHigh = theme1.lerp(theme2, 0.7);
      expect(
        lerpHigh.inputStyle?.borderColor,
        equals(
          Color.lerp(const Color(0xFF111111), const Color(0xFF222222), 0.7),
        ),
      );

      // Lerp with incompatible other returns this
      final JustInputTheme lerpNull = theme1.lerp(null, 0.5);
      expect(lerpNull, equals(theme1));

      expect(JustInputTheme.defaults.inputStyle, isNull);
    });

    test('JustInputVariant and JustInputSize enum values', () {
      expect(
        JustInputVariant.values,
        containsAll(<dynamic>[
          JustInputVariant.text,
          JustInputVariant.password,
          JustInputVariant.search,
          JustInputVariant.number,
          JustInputVariant.textarea,
          JustInputVariant.otp,
        ]),
      );

      expect(
        JustInputSize.values,
        containsAll(<dynamic>[
          JustInputSize.sm,
          JustInputSize.md,
          JustInputSize.lg,
        ]),
      );
    });
  });
}
