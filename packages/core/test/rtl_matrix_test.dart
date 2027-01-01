import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_group.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav.dart';
import 'package:just_ui_core/src/components/breadcrumb/just_breadcrumb.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/carousel/just_carousel.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:just_ui_core/src/components/radio/just_radio_group.dart';
import 'package:just_ui_core/src/components/resizable/just_resizable.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/separator/just_separator.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar.dart';
import 'package:just_ui_core/src/components/slider/just_slider.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:just_ui_core/src/components/table/just_table.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker.dart';
import 'package:just_ui_core/src/components/toast/just_toast.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle_group.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip.dart';
import 'package:material_ui/material_ui.dart' show Icons, MaterialApp, Scaffold;

Widget _rtlApp(Widget child, {JustThemeData? theme}) {
  final JustThemeData resolved = theme ?? JustThemeData.light;
  return JustThemeProvider(
    lightTheme: resolved,
    darkTheme: resolved,
    initialThemeMode: .light,
    child: MaterialApp(
      theme: resolved.toThemeData(),
      home: Directionality(
        textDirection: .rtl,
        child: Scaffold(
          body: Align(alignment: .topCenter, child: child),
        ),
      ),
    ),
  );
}

void main() {
  testWidgets('JustButton mirrors leading and trailing icons in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        JustButton(
          label: 'Save',
          leading: const Icon(Icons.check, key: ValueKey<String>('lead')),
          trailing: const Icon(
            Icons.arrow_forward,
            key: ValueKey<String>('trail'),
          ),
          onPressed: () {},
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final double leadX = tester
        .getCenter(find.byKey(const ValueKey<String>('lead')))
        .dx;
    final double labelX = tester.getCenter(find.text('Save')).dx;
    final double trailX = tester
        .getCenter(find.byKey(const ValueKey<String>('trail')))
        .dx;
    expect(leadX, greaterThan(labelX));
    expect(labelX, greaterThan(trailX));
  });

  testWidgets('JustButtonGroup orders buttons right to left in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        JustButtonGroup(
          children: <JustButton>[
            JustButton(label: 'First', onPressed: () {}),
            JustButton(label: 'Second', onPressed: () {}),
            JustButton(label: 'Third', onPressed: () {}),
          ],
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final double firstX = tester.getCenter(find.text('First')).dx;
    final double secondX = tester.getCenter(find.text('Second')).dx;
    final double thirdX = tester.getCenter(find.text('Third')).dx;
    expect(firstX, greaterThan(secondX));
    expect(secondX, greaterThan(thirdX));
  });

  testWidgets('JustInput mirrors prefix, trailing, clear, and password', (
    WidgetTester tester,
  ) async {
    final TextEditingController clearCtrl = TextEditingController(text: 'abc');
    final TextEditingController pwdCtrl = TextEditingController(text: 'secret');
    addTearDown(clearCtrl.dispose);
    addTearDown(pwdCtrl.dispose);

    await tester.pumpWidget(
      _rtlApp(
        SizedBox(
          width: 320.0,
          child: Column(
            children: <Widget>[
              const JustInput(
                prefixIcon: Icons.search,
                suffixIcon: Icons.info_outline,
              ),
              JustInput(
                controller: clearCtrl,
                prefixIcon: Icons.edit_outlined,
                showClearButton: true,
              ),
              JustInput.password(
                controller: pwdCtrl,
                prefixIcon: Icons.lock_outline,
                showClearButton: true,
              ),
            ],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final double searchX = tester.getCenter(find.byIcon(Icons.search)).dx;
    final double infoX = tester.getCenter(find.byIcon(Icons.info_outline)).dx;
    final double editX = tester.getCenter(find.byIcon(Icons.edit_outlined)).dx;
    final double clearX = tester
        .getCenter(find.byIcon(Icons.close_rounded).first)
        .dx;
    expect(searchX, greaterThan(infoX));
    expect(editX, greaterThan(clearX));

    final double lockX = tester.getCenter(find.byIcon(Icons.lock_outline)).dx;
    final double eyeX = tester
        .getCenter(find.byIcon(Icons.visibility_off_rounded))
        .dx;
    expect(lockX, greaterThan(eyeX));
  });

  testWidgets('JustSelect mirrors trigger icon and chevron in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        SizedBox(
          width: 280.0,
          child: JustSelect<String>(
            value: 'a',
            prefixIcon: const Icon(Icons.language),
            options: const <JustSelectOption<String>>[
              JustSelectOption<String>(value: 'a', label: 'Alpha'),
              JustSelectOption<String>(value: 'b', label: 'Beta'),
            ],
            onChanged: (_) {},
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final double prefixX = tester.getCenter(find.byIcon(Icons.language)).dx;
    final double labelX = tester.getCenter(find.text('Alpha')).dx;
    final double chevronX = tester.getCenter(find.byIcon(Icons.expand_more)).dx;
    expect(prefixX, greaterThan(labelX));
    expect(labelX, greaterThan(chevronX));
  });

  testWidgets('JustSwitch, JustCheckbox, and JustRadioGroup mirror in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        Column(
          crossAxisAlignment: .start,
          children: <Widget>[
            JustSwitch(
              value: true,
              label: const Text('Alerts'),
              onChanged: (_) {},
            ),
            JustCheckbox(
              value: true,
              label: const Text('Accept'),
              onChanged: (_) {},
            ),
            JustRadioGroup<String>(
              value: 'one',
              direction: .horizontal,
              options: const <JustRadioOption<String>>[
                JustRadioOption<String>(value: 'one', label: Text('One')),
                JustRadioOption<String>(value: 'two', label: Text('Two')),
              ],
              onChanged: (_) {},
            ),
          ],
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(
      tester.getCenter(find.text('One')).dx,
      greaterThan(tester.getCenter(find.text('Two')).dx),
    );
    final Rect switchRect = tester.getRect(find.byType(JustSwitch));
    expect(
      tester.getCenter(find.text('Alerts')).dx,
      lessThan(switchRect.right),
    );
    final Rect checkboxRect = tester.getRect(find.byType(JustCheckbox));
    expect(
      tester.getCenter(find.text('Accept')).dx,
      lessThan(checkboxRect.right),
    );
  });

  testWidgets('JustToggleGroup orders items right to left in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        JustToggleGroup(
          selectedIndices: const <int>{0},
          onChanged: (_) {},
          items: const <JustToggleGroupItem>[
            JustToggleGroupItem(child: Text('LeftOpt')),
            JustToggleGroupItem(child: Text('RightOpt')),
          ],
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(
      tester.getCenter(find.text('LeftOpt')).dx,
      greaterThan(tester.getCenter(find.text('RightOpt')).dx),
    );
  });

  testWidgets('JustSlider maps tap on right to min in RTL', (
    WidgetTester tester,
  ) async {
    double latest = 0.5;
    await tester.pumpWidget(
      _rtlApp(
        SizedBox(
          width: 300.0,
          child: JustSlider(value: latest, onChanged: (double v) => latest = v),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final Rect rect = tester.getRect(find.byType(JustSlider));
    await tester.tapAt(Offset(rect.right - 20.0, rect.center.dy));
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(latest, lessThan(0.25));
  });

  testWidgets('JustTabs and JustBreadcrumb order items right to left', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        SizedBox(
          width: 400.0,
          child: Column(
            children: <Widget>[
              const SizedBox(
                height: 180.0,
                child: JustTabs(
                  tabs: <JustTab>[
                    JustTab(label: 'TabA', content: Text('Body A')),
                    JustTab(label: 'TabB', content: Text('Body B')),
                  ],
                ),
              ),
              JustBreadcrumb(
                items: <JustBreadcrumbItem>[
                  JustBreadcrumbItem(label: 'Home', onTap: () {}),
                  const JustBreadcrumbItem(label: 'Docs'),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(
      tester.getCenter(find.text('TabA').first).dx,
      greaterThan(tester.getCenter(find.text('TabB').first).dx),
    );
    expect(
      tester.getCenter(find.text('Home')).dx,
      greaterThan(tester.getCenter(find.text('Docs')).dx),
    );
  });

  testWidgets('JustCarousel renders arrows and slides cleanly in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        const SizedBox(
          width: 360.0,
          height: 200.0,
          child: JustCarousel(
            showArrows: true,
            indicator: .dots,
            children: <Widget>[Text('Slide 1'), Text('Slide 2')],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(find.text('Slide 1'), findsOneWidget);
    final double prevX = tester
        .getCenter(find.bySemanticsLabel('Previous slide'))
        .dx;
    final double nextX = tester
        .getCenter(find.bySemanticsLabel('Next slide'))
        .dx;
    expect(prevX, greaterThan(nextX));
  });

  testWidgets('JustTable mirrors neobrutalism selected row bar to right', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        theme: JustThemeData.neobrutalismLight,
        SizedBox(
          width: 420.0,
          height: 220.0,
          child: JustTable<String>(
            selectable: true,
            selectedRows: const <int>{0},
            onSelectionChanged: (_) {},
            columns: <JustTableColumn<String>>[
              JustTableColumn<String>(
                header: 'Name',
                cell: (String s) => Text(s),
              ),
            ],
            rows: const <String>['Row One', 'Row Two'],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final Iterable<Container> rowContainers = tester
        .widgetList<Container>(
          find.descendant(
            of: find.byType(JustTable<String>),
            matching: find.byType(Container),
          ),
        )
        .where((Container c) {
          final Decoration? d = c.decoration;
          if (d is! BoxDecoration || d.border is! Border) return false;
          final Border b = d.border! as Border;
          return b.top.width == 0.0 && b.right.width > 0.0;
        });
    expect(rowContainers, isNotEmpty);
    final Border mirrored =
        (rowContainers.first.decoration! as BoxDecoration).border! as Border;
    expect(mirrored.left.width, equals(0.0));
    expect(
      JustThemeData.neobrutalismLight.presetTokens.emphasizedBorderWidth,
      equals(mirrored.right.width),
    );
  });

  testWidgets('JustAccordion mirrors header layout in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        const SizedBox(
          width: 360.0,
          child: JustAccordion(
            items: <JustAccordionItem>[
              JustAccordionItem(
                title: 'Section One',
                leading: Icon(Icons.folder),
                content: Text('Details'),
              ),
            ],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(
      tester.getCenter(find.byIcon(Icons.folder)).dx,
      greaterThan(tester.getCenter(find.text('Section One')).dx),
    );
  });

  testWidgets('JustResizable mirrors panel order and splitter in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        const SizedBox(
          width: 400.0,
          height: 200.0,
          child: JustResizable(
            children: <JustResizablePanel>[
              JustResizablePanel(initialSize: 0.25, child: Text('StartPane')),
              JustResizablePanel(initialSize: 0.75, child: Text('EndPane')),
            ],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final double startX = tester.getCenter(find.text('StartPane')).dx;
    final double endX = tester.getCenter(find.text('EndPane')).dx;
    expect(startX, greaterThan(endX));
    final Rect root = tester.getRect(find.byType(JustResizable));
    final double splitterX = tester
        .getCenter(find.bySemanticsLabel('Splitter divider 1'))
        .dx;
    expect(splitterX, greaterThan(root.center.dx));
  });

  testWidgets('JustScrollArea renders cleanly in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        SizedBox(
          width: 300.0,
          height: 200.0,
          child: JustScrollArea(
            child: Column(
              children: List<Widget>.generate(
                12,
                (int i) => SizedBox(height: 40.0, child: Text('Item $i')),
              ),
            ),
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(find.text('Item 0'), findsOneWidget);
  });

  testWidgets('JustSidebar mirrors default border edge in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        const SizedBox(
          height: 400.0,
          child: JustSidebar(
            items: <JustSidebarItem>[
              JustSidebarItem(label: 'Dashboard', icon: Icon(Icons.home)),
              JustSidebarItem(label: 'Settings', icon: Icon(Icons.settings)),
            ],
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final Iterable<Container> bordered = tester
        .widgetList<Container>(
          find.descendant(
            of: find.byType(JustSidebar),
            matching: find.byType(Container),
          ),
        )
        .where((Container c) {
          final Decoration? d = c.decoration;
          if (d is! BoxDecoration || d.border is! Border) return false;
          final Border b = d.border! as Border;
          return b.left.width > 0.0 || b.right.width > 0.0;
        });
    expect(bordered, isNotEmpty);
    final Border edge =
        (bordered.first.decoration! as BoxDecoration).border! as Border;
    expect(edge.left.width, greaterThan(0.0));
    expect(edge.right.width, equals(0.0));
  });

  testWidgets('JustBottomNav places badge on end (left) edge in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        JustBottomNav(
          items: const <JustBottomNavItem>[
            JustBottomNavItem(
              label: 'Inbox',
              icon: Icon(Icons.inbox),
              badge: Text('9', key: ValueKey<String>('nav-badge')),
            ),
            JustBottomNavItem(label: 'Profile', icon: Icon(Icons.person)),
            JustBottomNavItem(label: 'Alerts', icon: Icon(Icons.notifications)),
          ],
          onItemSelected: (_) {},
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final double iconX = tester.getCenter(find.byIcon(Icons.inbox)).dx;
    final double badgeX = tester
        .getCenter(find.byKey(const ValueKey<String>('nav-badge')))
        .dx;
    expect(badgeX, lessThan(iconX));
  });

  testWidgets('JustAvatar dot and JustAvatarGroup mirror in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        const Column(
          children: <Widget>[
            JustAvatar(name: 'Ada Lovelace', statusDot: .online),
            JustAvatarGroup(
              maxDisplay: 2,
              avatars: <JustAvatar>[
                JustAvatar(name: 'Alpha User'),
                JustAvatar(name: 'Beta User'),
                JustAvatar(name: 'Gamma User'),
              ],
            ),
          ],
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final Rect avatarRect = tester.getRect(find.byType(JustAvatar).first);
    final Finder dotPaint = find.descendant(
      of: find.byType(JustAvatar).first,
      matching: find.byType(CustomPaint),
    );
    expect(tester.getCenter(dotPaint).dx, lessThan(avatarRect.center.dx));

    expect(
      tester.getCenter(find.text('AU')).dx,
      greaterThan(tester.getCenter(find.text('BU')).dx),
    );
    expect(
      tester.getCenter(find.text('BU')).dx,
      greaterThan(tester.getCenter(find.text('+1')).dx),
    );
  });

  testWidgets('JustSeparator mirrors directional indent in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        const SizedBox(
          width: 300.0,
          child: JustSeparator(indent: 40.0, endIndent: 8.0),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    final Rect root = tester.getRect(find.byType(JustSeparator));
    final Rect bar = tester.getRect(
      find.descendant(
        of: find.byType(JustSeparator),
        matching: find.byType(Container),
      ),
    );
    expect(root.right - bar.right, closeTo(40.0, 0.1));
    expect(bar.left - root.left, closeTo(8.0, 0.1));
  });

  testWidgets('JustToast mirrors surface and stack cleanly in RTL', (
    WidgetTester tester,
  ) async {
    final JustToastController controller = JustToastController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      _rtlApp(
        JustToastScope(
          controller: controller,
          child: JustToastSurface(
            message: 'Saved',
            icon: const Icon(Icons.check, key: ValueKey<String>('toast-icon')),
            onDismiss: () {},
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    expect(
      tester.getCenter(find.byKey(const ValueKey<String>('toast-icon'))).dx,
      greaterThan(tester.getCenter(find.byIcon(Icons.close)).dx),
    );
    controller.show(message: 'RTL toast', duration: const Duration(seconds: 5));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('RTL toast'), findsOneWidget);
  });

  testWidgets('JustTooltip opens cleanly in RTL', (WidgetTester tester) async {
    final OverlayPortalController controller = OverlayPortalController();
    await tester.pumpWidget(
      _rtlApp(
        JustTooltip(
          message: 'Help tip',
          controller: controller,
          child: const Text('Target'),
        ),
      ),
    );
    controller.show();
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Help tip'), findsOneWidget);
  });

  testWidgets('JustDatePicker and JustTimePicker render cleanly in RTL', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _rtlApp(
        SingleChildScrollView(
          child: Column(
            children: <Widget>[
              JustDatePicker.inline(value: DateTime(2025, 10, 17)),
              const JustTimePicker.inline(
                value: JustTimeOfDay(hour: 9, minute: 30),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.byType(JustDatePicker), findsOneWidget);
    expect(find.byType(JustTimePicker), findsOneWidget);
  });
}
