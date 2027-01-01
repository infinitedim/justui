// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_group.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_variants.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'avatar_scene.dart';
import 'display_look.dart';

const List<String> _sampleInitials = <String>[
  'JU',
  'MA',
  'AL',
  'SK',
  'DR',
  'EN',
];

const List<JustAvatarSize> _groupSizes = <JustAvatarSize>[.xs, .sm, .md, .lg];

/// Part 03, avatar-group: three overlapping avatars, the last one a `+3`
/// count, like `KitPart` `avatar-group`.
///
/// The count is a plain third avatar, as in the React demo. Core's own
/// overflow avatar would read `+` only (its initials keep the first letter
/// of a one-word name), so the group shows all three and never overflows.
Widget avatarGroupScene(BuildContext context, SceneContext scene) {
  final DisplayLook look = .of(context);
  if (scene.props.isEmpty) {
    return JustAvatarGroup(
      overlap: 10,
      avatars: <JustAvatar>[
        for (final String initials in const <String>['JU', 'MA', '+3'])
          initialsAvatar(look, initials),
      ],
    );
  }
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final int count = props.integer('count', 4, min: 2, max: 6);
  final int maxVisible = props.integer('maxVisible', 3, min: 1, max: 5);
  final JustAvatarSize size = props.choice('size', _groupSizes, .md);
  final int remaining = count - maxVisible;
  final List<JustAvatar> avatars = <JustAvatar>[
    for (final String initials in _sampleInitials.take(
      remaining > 0 ? maxVisible : count,
    ))
      initialsAvatar(look, initials, size: size),
    if (remaining > 0) initialsAvatar(look, '+$remaining', size: size),
  ];
  return JustAvatarGroup(
    maxDisplay: avatars.length,
    size: size,
    avatars: avatars,
  );
}
