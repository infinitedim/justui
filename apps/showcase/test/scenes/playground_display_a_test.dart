// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_group.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    final String combo = comboName(preset, mode);

    testWidgets('accordion preserves catalog demo ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'accordion',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      final JustAccordion accordion = tester.widget<JustAccordion>(
        find.byType(JustAccordion),
      );
      expect(accordion.items, hasLength(1));
      expect(find.text('What is a runner?'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('accordion playground applies props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'accordion',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'title': 'First panel',
          'description': 'First body',
          'variant': 'contained',
          'allowMultiple': true,
          'disabled': false,
        },
      );
      final JustAccordion accordion = tester.widget<JustAccordion>(
        find.byType(JustAccordion),
      );
      expect(accordion.variant.name, 'contained');
      expect(accordion.allowMultiple, isTrue);
      expect(accordion.items, hasLength(2));
      await tester.tap(find.text('First panel'));
      await tester.tap(find.text('Theme presets'));
      await tester.pumpAndSettle();
      expect(find.text('First body'), findsOneWidget);
      expect(find.text('Switch Default and Neobrutalism.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('avatar preserves catalog demo ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'avatar',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      expect(find.byType(JustAvatar), findsOneWidget);
      expect(find.text('just_ui'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('avatar playground applies props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'avatar',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'initials': 'Ada Lovelace',
          'size': 'lg',
          'shape': 'rounded',
          'status': 'online',
        },
      );
      final JustAvatar avatar = tester.widget<JustAvatar>(
        find.byType(JustAvatar),
      );
      expect(avatar.semanticLabel, 'AL');
      expect(avatar.size.name, 'lg');
      expect(avatar.shape.name, 'rounded');
      expect(avatar.statusDot?.name, 'online');
      expect(find.text('AL'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('avatar-group preserves catalog demo ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'avatar-group',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      final JustAvatarGroup group = tester.widget<JustAvatarGroup>(
        find.byType(JustAvatarGroup),
      );
      expect(group.avatars, hasLength(3));
      expect(group.overlap, 10);
      expect(tester.takeException(), isNull);
    });

    testWidgets('avatar-group playground applies props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'avatar-group',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'count': 5,
          'maxVisible': 2,
          'size': 'lg',
        },
      );
      final JustAvatarGroup group = tester.widget<JustAvatarGroup>(
        find.byType(JustAvatarGroup),
      );
      expect(group.avatars, hasLength(3));
      expect(group.maxDisplay, 3);
      expect(group.size.name, 'lg');
      expect(group.avatars.last.semanticLabel, '+3');
      expect(tester.takeException(), isNull);
    });

    testWidgets('badge preserves catalog demo ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'badge',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      expect(find.byType(JustBadge), findsNWidgets(2));
      expect(find.text('Draft'), findsOneWidget);
      expect(find.text('v2'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('badge playground applies props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'badge',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'label': 'Beta',
          'variant': 'solid',
          'size': 'lg',
          'icon': true,
          'dismissible': true,
          'animated': false,
        },
      );
      final JustBadge badge = tester.widget<JustBadge>(find.byType(JustBadge));
      expect(badge.label, 'Beta');
      expect(badge.variant.name, 'solid');
      expect(badge.size.name, 'lg');
      expect(badge.leading, isNotNull);
      expect(badge.onDismiss, isNotNull);
      expect(tester.takeException(), isNull);
    });

    testWidgets('card preserves catalog demo ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'card',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      final JustCard card = tester.widget<JustCard>(find.byType(JustCard));
      expect(card.header, isNull);
      expect(card.footer, isNull);
      expect(find.text('Notifications'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('card playground applies props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'card',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'variant': 'outlined',
          'title': 'Alerts',
          'description': 'Daily summary only.',
          'showHeader': true,
          'showFooter': true,
          'interactive': true,
        },
      );
      final JustCard card = tester.widget<JustCard>(find.byType(JustCard));
      expect(card.variant.name, 'outlined');
      expect(card.header, isNotNull);
      expect(card.footer, isNotNull);
      expect(card.onTap, isNotNull);
      expect(find.text('Alerts'), findsOneWidget);
      expect(find.text('Save'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('pulsing dot badge renders without throwing', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'badge',
      preset: .neobrutalism,
      mode: .light,
      size: const Size(352, 376),
      settle: false,
      props: const <String, Object>{
        'label': 'Live',
        'variant': 'dot',
        'size': 'lg',
        'animated': true,
      },
    );
    await tester.pump(const Duration(milliseconds: 200));
    expect(tester.takeException(), isNull);
  });

  testWidgets('worst-case long props fit the fixed preview bounds', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'accordion',
      preset: .neobrutalism,
      mode: .light,
      size: const Size(352, 376),
      props: <String, Object>{
        'title': 'W' * 40,
        'description': 'X' * 40,
        'variant': 'contained',
        'allowMultiple': true,
      },
    );
    await tester.tap(find.text('W' * 40));
    await tester.tap(find.text('Theme presets'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    await pumpScene(
      tester,
      scene: 'avatar',
      preset: .neobrutalism,
      mode: .dark,
      size: const Size(352, 376),
      props: <String, Object>{
        'initials': 'W' * 40,
        'size': 'xxl',
        'shape': 'rounded',
        'status': 'busy',
      },
    );
    expect(tester.takeException(), isNull);

    await pumpScene(
      tester,
      scene: 'avatar-group',
      preset: .neobrutalism,
      mode: .light,
      size: const Size(352, 376),
      props: const <String, Object>{'count': 6, 'maxVisible': 5, 'size': 'lg'},
    );
    expect(tester.takeException(), isNull);

    await pumpScene(
      tester,
      scene: 'badge',
      preset: .neobrutalism,
      mode: .dark,
      size: const Size(352, 376),
      props: <String, Object>{
        'label': 'W' * 40,
        'variant': 'outline',
        'size': 'lg',
        'icon': true,
        'dismissible': true,
      },
    );
    expect(tester.takeException(), isNull);

    await pumpScene(
      tester,
      scene: 'card',
      preset: .neobrutalism,
      mode: .light,
      size: const Size(352, 376),
      props: <String, Object>{
        'variant': 'elevated',
        'title': 'W' * 40,
        'description': 'X' * 40,
        'showHeader': true,
        'showFooter': true,
        'interactive': true,
      },
    );
    expect(tester.takeException(), isNull);
  });
}
