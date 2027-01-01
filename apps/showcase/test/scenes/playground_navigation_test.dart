// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav.dart';
import 'package:just_ui_core/src/components/breadcrumb/just_breadcrumb.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

const Size _previewSize = Size(352, 376);

void main() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    final String combo = comboName(preset, mode);

    testWidgets('bottom-nav playground renders variants ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'bottom-nav',
        preset: preset,
        mode: mode,
        size: _previewSize,
        props: const <String, Object>{
          'variant': 'floating',
          'count': 5,
          'selectedIndex': 4,
          'showLabels': true,
        },
      );
      final JustBottomNav nav = tester.widget<JustBottomNav>(
        find.byType(JustBottomNav),
      );
      expect(nav.variant.name, 'floating');
      expect(nav.items.length, 5);
      expect(nav.selectedIndex, 4);
      expect(nav.showLabels, isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('breadcrumb playground collapses and opens portal ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'breadcrumb',
        preset: preset,
        mode: mode,
        size: _previewSize,
        props: const <String, Object>{
          'separator': 'arrow',
          'count': 5,
          'maxVisible': 3,
          'current': 'tabs',
          'showIcons': true,
        },
      );
      final JustBreadcrumb crumb = tester.widget<JustBreadcrumb>(
        find.byType(JustBreadcrumb),
      );
      expect(crumb.items.length, 5);
      expect(crumb.maxItems, 3);
      expect(find.text('...'), findsOneWidget);
      await tester.tap(find.text('...'));
      await tester.pumpAndSettle();
      expect(find.text('components'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('sidebar playground renders header, footer, variant ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'sidebar',
        preset: preset,
        mode: mode,
        size: _previewSize,
        props: const <String, Object>{
          'variant': 'floating',
          'isCollapsed': false,
          'showHeader': true,
          'showFooter': true,
          'selectedIndex': 2,
          'width': 260,
        },
      );
      final JustSidebar sidebar = tester.widget<JustSidebar>(
        find.byType(JustSidebar),
      );
      expect(sidebar.variant.name, 'floating');
      expect(sidebar.selectedIndex, 2);
      expect(sidebar.width, 260);
      expect(find.text('JustUI'), findsOneWidget);
      expect(find.text('v0.1.0'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('tabs playground renders content, icons, disabled ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'tabs',
        preset: preset,
        mode: mode,
        size: _previewSize,
        props: const <String, Object>{
          'variant': 'vertical',
          'showContent': true,
          'showIcons': true,
          'disableLast': true,
          'initialIndex': 1,
        },
      );
      final JustTabs tabs = tester.widget<JustTabs>(find.byType(JustTabs));
      expect(tabs.variant.name, 'vertical');
      expect(tabs.showContent, isTrue);
      expect(tabs.tabs.last.enabled, isFalse);
      expect(tabs.controller?.index, 1);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('empty props preserve bottom-nav catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'bottom-nav',
      preset: .default_,
      mode: .light,
      size: _previewSize,
    );
    final JustBottomNav nav = tester.widget<JustBottomNav>(
      find.byType(JustBottomNav),
    );
    expect(nav.variant.name, 'fixed');
    expect(nav.items.length, 3);
    expect(nav.selectedIndex, 0);
    expect(nav.showLabels, isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('empty props preserve breadcrumb catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'breadcrumb',
      preset: .default_,
      mode: .light,
      size: _previewSize,
    );
    final JustBreadcrumb crumb = tester.widget<JustBreadcrumb>(
      find.byType(JustBreadcrumb),
    );
    expect(
      crumb.items.map((JustBreadcrumbItem i) => i.label).toList(),
      <String>['lib', 'widgets', 'button'],
    );
    expect(crumb.items.first.onTap, isNull);
    expect(tester.takeException(), isNull);
  });

  testWidgets('empty props preserve sidebar catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'sidebar',
      preset: .default_,
      mode: .light,
      size: _previewSize,
    );
    final JustSidebar sidebar = tester.widget<JustSidebar>(
      find.byType(JustSidebar),
    );
    expect(sidebar.variant.name, 'inset');
    expect(sidebar.width, 220);
    expect(sidebar.selectedIndex, 1);
    expect(sidebar.header, isNull);
    expect(sidebar.footer, isNull);
    expect(tester.takeException(), isNull);
  });

  testWidgets('empty props preserve tabs catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'tabs',
      preset: .default_,
      mode: .light,
      size: _previewSize,
    );
    final JustTabs tabs = tester.widget<JustTabs>(find.byType(JustTabs));
    expect(tabs.variant.name, 'line');
    expect(tabs.showContent, isFalse);
    expect(tabs.tabs.length, 3);
    expect(tester.takeException(), isNull);
  });

  testWidgets('sidebar collapsed and tabs horizontal content fit cleanly', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'sidebar',
      preset: .neobrutalism,
      mode: .dark,
      size: _previewSize,
      props: const <String, Object>{
        'variant': 'inset',
        'isCollapsed': true,
        'showHeader': true,
        'showFooter': true,
      },
    );
    expect(tester.takeException(), isNull);

    await pumpScene(
      tester,
      scene: 'tabs',
      preset: .neobrutalism,
      mode: .dark,
      size: _previewSize,
      props: const <String, Object>{
        'variant': 'pill',
        'showContent': true,
        'showIcons': true,
      },
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('bottom-nav shifting and breadcrumb slash long label fit', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'bottom-nav',
      preset: .neobrutalism,
      mode: .light,
      size: _previewSize,
      props: const <String, Object>{
        'variant': 'shifting',
        'count': 5,
        'showLabels': false,
      },
    );
    expect(tester.takeException(), isNull);

    await pumpScene(
      tester,
      scene: 'breadcrumb',
      preset: .neobrutalism,
      mode: .light,
      size: _previewSize,
      props: <String, Object>{
        'separator': 'slash',
        'count': 4,
        'maxVisible': 5,
        'current': 'W' * 40,
      },
    );
    expect(tester.takeException(), isNull);
  });
}
