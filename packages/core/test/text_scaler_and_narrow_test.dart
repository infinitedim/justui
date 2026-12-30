import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:just_ui_core/src/components/progress/just_progress.dart';
import 'package:just_ui_core/src/components/radio/just_radio.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:just_ui_core/src/components/table/just_table.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker.dart';
import 'package:just_ui_core/src/components/toast/just_toast.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle_group.dart';
import 'package:material_ui/material_ui.dart' show Icons, MaterialApp, Scaffold;

const Size _narrowSize = Size(360.0, 640.0);

Future<void> _pumpNarrowScaled(
  WidgetTester tester,
  Widget child, {
  double textScale = 2.0,
}) async {
  tester.view.physicalSize = _narrowSize;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  await tester.pumpWidget(
    JustThemeProvider(
      lightTheme: .light,
      darkTheme: .dark,
      initialThemeMode: .light,
      child: MaterialApp(
        theme: JustThemeData.light.toThemeData(),
        builder: (BuildContext context, Widget? appChild) {
          final MediaQueryData mq = MediaQuery.of(context);
          return MediaQuery(
            data: mq.copyWith(textScaler: .linear(textScale)),
            child: appChild!,
          );
        },
        home: Scaffold(
          body: SingleChildScrollView(
            child: SizedBox(width: _narrowSize.width, child: child),
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('JustButton handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      Column(
        children: <Widget>[
          JustButton(
            label: 'Continue with settings',
            leading: const Icon(Icons.arrow_forward),
            onPressed: () {},
          ),
          JustButton(
            label: 'Full width action',
            isFullWidth: true,
            onPressed: () {},
          ),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustInput handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      const JustInput(
        label: 'Email address',
        hint: 'name@example.com',
        helper: 'We will never share your email.',
        prefixIcon: Icons.email_outlined,
        showClearButton: true,
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustSelect handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustSelect<String>(
        label: 'Region',
        value: 'ap',
        options: const <JustSelectOption<String>>[
          JustSelectOption<String>(
            value: 'ap',
            label: 'Asia Pacific Southeast',
          ),
          JustSelectOption<String>(value: 'eu', label: 'Europe Central'),
        ],
        onChanged: (_) {},
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustSwitch handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustSwitch(
        value: true,
        label: const Text('Enable notifications'),
        onChanged: (_) {},
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustCheckbox handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustCheckbox(
        value: true,
        label: const Text('Accept terms and conditions'),
        onChanged: (_) {},
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustRadio handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustRadio<String>(
        value: 'a',
        groupValue: 'a',
        label: const Text('Standard delivery'),
        onChanged: (_) {},
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustToggleGroup handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustToggleGroup(
        selectedIndices: const <int>{0},
        onChanged: (_) {},
        items: const <JustToggleGroupItem>[
          JustToggleGroupItem(child: Text('Day')),
          JustToggleGroupItem(child: Text('Week')),
          JustToggleGroupItem(child: Text('Month')),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustBadge handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      Wrap(
        spacing: 8.0,
        runSpacing: 8.0,
        children: <Widget>[
          const JustBadge(label: 'Updated'),
          JustBadge(label: 'Removable tag', maxWidth: 200.0, onDismiss: () {}),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustToast multi-line stack handles 2.0x text scale on 360px', (
    WidgetTester tester,
  ) async {
    final JustToastController controller = JustToastController(limit: 3);
    addTearDown(controller.dispose);
    await _pumpNarrowScaled(
      tester,
      SizedBox(
        height: 400.0,
        child: JustToastScope(
          controller: controller,
          child: const Text('Host'),
        ),
      ),
    );
    controller.show(
      message: 'First multi-line notification message',
      description: 'Additional details explaining what happened.',
      duration: const Duration(seconds: 5),
    );
    controller.show(
      message: 'Second stacked notification item',
      duration: const Duration(seconds: 5),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.byType(JustToastSurface), findsNWidgets(2));
  });

  testWidgets('JustTabs handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      const Column(
        children: <Widget>[
          SizedBox(
            height: 220.0,
            child: JustTabs(
              isScrollable: true,
              tabs: <JustTab>[
                JustTab(label: 'Overview', content: Text('Overview content')),
                JustTab(label: 'Activity', content: Text('Activity content')),
                JustTab(label: 'Settings', content: Text('Settings content')),
              ],
            ),
          ),
          SizedBox(
            height: 220.0,
            child: JustTabs(
              tabs: <JustTab>[
                JustTab(label: 'All', content: Text('All content')),
                JustTab(label: 'Open', content: Text('Open content')),
                JustTab(label: 'Done', content: Text('Done content')),
              ],
            ),
          ),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustBottomNav handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustBottomNav(
        items: const <JustBottomNavItem>[
          JustBottomNavItem(label: 'Home', icon: Icon(Icons.home)),
          JustBottomNavItem(label: 'Search', icon: Icon(Icons.search)),
          JustBottomNavItem(label: 'Account', icon: Icon(Icons.person)),
        ],
        onItemSelected: (_) {},
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustSidebar handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      const JustSidebar(
        items: <JustSidebarItem>[
          JustSidebarItem(label: 'Overview', icon: Icon(Icons.dashboard)),
          JustSidebarItem(label: 'Members', icon: Icon(Icons.group)),
          JustSidebarItem(label: 'Billing', icon: Icon(Icons.receipt)),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustCard handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      const JustCard(
        header: JustCardHeader(child: JustCardTitle(child: Text('Card title'))),
        footer: JustCardFooter(child: Text('Footer note')),
        child: JustCardContent(
          child: Text('Body copy inside a narrow scaled card.'),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustProgress handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      const Column(
        children: <Widget>[
          JustProgress(value: 0.65, showLabel: true, label: 'Uploading'),
          JustProgress.circular(value: 0.4, showLabel: true),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustDatePicker handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      JustDatePicker.inline(value: DateTime(2025, 10, 17)),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustTimePicker handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      const Column(
        children: <Widget>[
          JustTimePicker.inline(value: JustTimeOfDay(hour: 9, minute: 30)),
          JustTimePicker.inline(
            mode: .spinner,
            value: JustTimeOfDay(hour: 9, minute: 30),
          ),
          JustTimePicker.inline(
            mode: .input,
            value: JustTimeOfDay(hour: 9, minute: 30),
          ),
        ],
      ),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('JustTable handles 2.0x text scale on 360px viewport', (
    WidgetTester tester,
  ) async {
    await _pumpNarrowScaled(
      tester,
      SizedBox(
        height: 300.0,
        child: JustTable<String>(
          selectable: true,
          columns: <JustTableColumn<String>>[
            JustTableColumn<String>(
              header: 'Item',
              cell: (String s) => Text(s),
            ),
            JustTableColumn<String>(
              header: 'Status',
              cell: (String _) => const Text('Ready'),
            ),
          ],
          rows: const <String>['Alpha', 'Beta'],
        ),
      ),
    );
    expect(tester.takeException(), isNull);
  });
}
