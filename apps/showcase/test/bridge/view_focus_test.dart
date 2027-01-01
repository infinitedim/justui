// ignore_for_file: implementation_imports
import 'dart:ui'
    show PointerDeviceKind, ViewFocusDirection, ViewFocusEvent, ViewFocusState;

import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:showcase/bridge/bridge.dart';
import 'package:showcase/bridge/view_host.dart';

import '../support/fake_bridge.dart';
import '../support/fake_view.dart';

Map<String, Object?> _config(String scene) => <String, Object?>{
  'scene': scene,
  'preset': 'default',
  'theme': 'light',
  'locale': 'en',
};

/// The docs 404 shows several live parts. Each view's route takes the
/// startup autofocus in turn, so the last view mounted holds the primary
/// focus; Tab into an earlier view must still land on its first control,
/// not on an empty scope (DOM focus would stay on the flutter-view).
void main() {
  tearDown(() => debugBridgePlatform = null);

  Future<int> pumpTwoViews(WidgetTester tester) async {
    final int buttonView = tester.view.viewId;
    debugBridgePlatform = FakeBridgePlatform(<int, Object?>{
      buttonView: _config('button'),
      100: _config('badge'),
    });
    await tester.pumpWidget(
      ViewCollection(
        views: <Widget>[
          View(
            view: tester.view,
            child: ViewHost(viewId: buttonView),
          ),
          View(view: FakeView(tester.view), child: const ViewHost(viewId: 100)),
        ],
      ),
      wrapWithView: false,
    );
    await tester.pumpAndSettle();
    return buttonView;
  }

  Future<void> focusView(
    WidgetTester tester,
    int viewId,
    ViewFocusDirection direction,
  ) async {
    tester.binding.handleViewFocusChanged(
      ViewFocusEvent(
        viewId: viewId,
        state: ViewFocusState.focused,
        direction: direction,
      ),
    );
    await tester.pumpAndSettle();
  }

  bool onButton() {
    final FocusNode? primary = FocusManager.instance.primaryFocus;
    return primary is! FocusScopeNode &&
        primary?.context?.findAncestorWidgetOfExactType<JustButton>() != null;
  }

  for (final ViewFocusDirection direction in <ViewFocusDirection>[
    .forward,
    .backward,
  ]) {
    testWidgets('Tab into a view lands on its control ($direction)', (
      WidgetTester tester,
    ) async {
      final int buttonView = await pumpTwoViews(tester);
      await focusView(tester, buttonView, direction);
      expect(
        onButton(),
        isTrue,
        reason: '${FocusManager.instance.primaryFocus}',
      );
    });
  }

  testWidgets(
    'mouse click hides focus ring while keyboard navigation shows it',
    (WidgetTester tester) async {
      await pumpTwoViews(tester);

      // Simulate a desktop mouse click (which normally sets traditional mode).
      final Offset center = tester.getCenter(find.byType(JustButton));
      final TestGesture mouse = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await mouse.down(center);
      await mouse.up();
      await tester.pump();
      expect(FocusManager.instance.highlightMode, FocusHighlightMode.touch);

      // Keyboard navigation switches highlightMode to traditional (ring visible).
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(
        FocusManager.instance.highlightMode,
        FocusHighlightMode.traditional,
      );

      // Clicking with a mouse again hides the ring immediately.
      await mouse.down(center);
      await mouse.up();
      await tester.pump();
      expect(FocusManager.instance.highlightMode, FocusHighlightMode.touch);
    },
  );

  testWidgets(
    'mounting a sibling view does not steal primary focus from a focused control',
    (WidgetTester tester) async {
      final int buttonView = tester.view.viewId;
      debugBridgePlatform = FakeBridgePlatform(<int, Object?>{
        buttonView: _config('button'),
        100: _config('badge'),
      });
      await tester.pumpWidget(
        ViewCollection(
          views: <Widget>[
            View(
              view: tester.view,
              child: ViewHost(viewId: buttonView),
            ),
          ],
        ),
        wrapWithView: false,
      );
      await tester.pumpAndSettle();
      await focusView(tester, buttonView, .forward);
      expect(onButton(), isTrue);

      // A sibling view entering the page while the user interacts with buttonView
      // must not steal Flutter's global primary focus away from the control.
      await tester.pumpWidget(
        ViewCollection(
          views: <Widget>[
            View(
              view: tester.view,
              child: ViewHost(viewId: buttonView),
            ),
            View(
              view: FakeView(tester.view),
              child: const ViewHost(viewId: 100),
            ),
          ],
        ),
        wrapWithView: false,
      );
      await tester.pumpAndSettle();
      expect(
        onButton(),
        isTrue,
        reason: 'focus stolen by: ${FocusManager.instance.primaryFocus}',
      );
    },
  );

  testWidgets(
    'mounting views without user focus parks primary focus on rootScope',
    (WidgetTester tester) async {
      await pumpTwoViews(tester);
      expect(
        FocusManager.instance.primaryFocus,
        same(FocusManager.instance.rootScope),
        reason:
            'startup focus leaked to: ${FocusManager.instance.primaryFocus}',
      );
      final bool handled = await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(
        handled,
        isFalse,
        reason: 'Tab from the host page must not be intercepted by Flutter',
      );
    },
  );
}
