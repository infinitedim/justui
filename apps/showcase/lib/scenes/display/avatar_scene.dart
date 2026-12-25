// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_style.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_variants.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'display_look.dart';

/// Part 02, avatar: an initials avatar next to a label, like `KitPart`
/// `avatar`.
Widget avatarScene(BuildContext context, SceneContext scene) {
  final DisplayLook look = .of(context);
  if (scene.props.isEmpty) {
    return Row(
      mainAxisSize: .min,
      children: <Widget>[
        initialsAvatar(look, 'JU'),
        const SizedBox(width: 10),
        Text(
          'just_ui',
          style: TextStyle(
            fontSize: 14,
            fontWeight: .w500,
            color: look.roles.textPrimary,
          ),
        ),
      ],
    );
  }
  return _playgroundAvatar(look, scene);
}

Widget _playgroundAvatar(DisplayLook look, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final String raw = props.text('initials', 'JU');
  final String label = _extractInitials(raw);
  final JustAvatarSize size = props.choice('size', JustAvatarSize.values, .md);
  final JustAvatarShape shape = props.choice(
    'shape',
    JustAvatarShape.values,
    .circle,
  );
  final JustAvatarStatus? statusDot = _statusFromProp(scene.props['status']);
  return JustAvatar(
    name: _avatarNameArg(raw),
    semanticLabel: label,
    size: size,
    shape: shape,
    statusDot: statusDot,
    style: JustAvatarStyle(
      backgroundColor: look.roles.sunken,
      foregroundColor: look.roles.textPrimary,
      borderColor: look.containerBorder,
      borderWidth: look.line,
    ),
  );
}

JustAvatarStatus? _statusFromProp(Object? value) {
  if (value is! String || value == 'none') return null;
  for (final JustAvatarStatus option in JustAvatarStatus.values) {
    if (option.name == value) return option;
  }
  return null;
}

String _extractInitials(String raw) {
  final List<String> parts = raw
      .trim()
      .split(RegExp(r'\s+'))
      .where((String p) => p.isNotEmpty)
      .toList();
  if (parts.isEmpty) return 'JU';
  if (parts.length == 1) {
    final String first = parts.first;
    final int end = first.length < 2 ? first.length : 2;
    return first.substring(0, end).toUpperCase();
  }
  return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
}

String _avatarNameArg(String raw) {
  final String trimmed = raw.trim();
  if (trimmed.contains(' ')) return trimmed;
  final int end = trimmed.length < 2 ? trimmed.length : 2;
  return trimmed.substring(0, end).split('').join(' ');
}

/// A 40 px avatar showing [initials] on a sunken circle.
///
/// Core derives initials from a name (first letters of the first and last
/// word), so the two letters go in as two words; the semantics label keeps
/// the initials as written. Core has no avatar theme extension, so the Ink
/// and Paper fill and outline come in as a per-instance style instead of
/// core's name-hashed palette colors.
JustAvatar initialsAvatar(
  DisplayLook look,
  String initials, {
  JustAvatarSize size = .md,
}) {
  return JustAvatar(
    name: initials.split('').join(' '),
    semanticLabel: initials,
    size: size,
    style: JustAvatarStyle(
      backgroundColor: look.roles.sunken,
      foregroundColor: look.roles.textPrimary,
      borderColor: look.containerBorder,
      borderWidth: look.line,
    ),
  );
}
