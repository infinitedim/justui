import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/schemes/radius_scheme.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart' show JustColorScheme;

import '../../theme/theme_provider.dart';
import 'just_avatar.dart';
import 'just_avatar_variants.dart';

/// A widget that displays a group of [JustAvatar]s stacked/overlapped horizontally.
class const JustAvatarGroup({
  super.key,
  required final List<JustAvatar> avatars,
  final int maxDisplay = 3,
  final double overlap = 8.0,
  final JustAvatarSize size = .md,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    if (avatars.isEmpty) {
      return const SizedBox.shrink();
    }

    final JustColorScheme colors = context.justColors;
    final JustRadiusScheme radius = context.justRadius;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    final int displayCount = avatars.length > maxDisplay
        ? maxDisplay
        : avatars.length;
    final int remaining = avatars.length - displayCount;
    final int totalItems = displayCount + (remaining > 0 ? 1 : 0);

    // Resolve diameter and label font size for layout bounds.
    final (double diameter, double fontSize) = switch (size) {
      .xs => (24.0, 10.0),
      .sm => (32.0, 12.0),
      .md => (40.0, 14.0),
      .lg => (48.0, 16.0),
      .xl => (64.0, 20.0),
      .xxl => (96.0, 28.0),
    };

    final double stepWidth = diameter - overlap;
    final double totalWidth = diameter + (totalItems - 1) * stepWidth;

    final List<Widget> children = <Widget>[];

    // Build stack items in reverse order so that the first avatar is on top
    for (int i = totalItems - 1; i >= 0; i--) {
      final double startOffset = i * stepWidth;
      Widget item;

      if (i < displayCount) {
        final JustAvatar original = avatars[i];
        item = JustAvatar(
          key: original.key,
          imageUrl: original.imageUrl,
          name: original.name,
          icon: original.icon,
          size: size,
          shape: original.shape,
          border:
              original.border ??
              BorderSide(
                color: colors.canvas,
                width: presetTokens.containerBorderWidth,
              ),
          statusDot: original.statusDot,
          backgroundColor: original.backgroundColor,
          onTap: original.onTap,
          semanticLabel: original.semanticLabel,
          style: original.style,
        );
      } else {
        final JustAvatarShape overflowShape = avatars.first.shape;
        final BorderRadius overflowRadius = overflowShape == .circle
            ? .all(radius.full)
            : presetTokens.resolveBorderRadius(radius);
        final double borderWidth = presetTokens.containerBorderWidth;
        item = Semantics(
          key: const ValueKey<String>('remaining_avatar'),
          label: '$remaining more users',
          child: Container(
            width: diameter,
            height: diameter,
            decoration: BoxDecoration(
              color: colors.sunken,
              borderRadius: overflowRadius,
              border: borderWidth > 0.0
                  ? .all(color: colors.canvas, width: borderWidth)
                  : null,
            ),
            child: Center(
              child: Text(
                '+$remaining',
                style: TextStyle(
                  fontSize: fontSize,
                  fontWeight: .w600,
                  color: colors.textPrimary,
                ),
              ),
            ),
          ),
        );
      }

      children.add(
        PositionedDirectional(
          start: startOffset,
          top: 0.0,
          bottom: 0.0,
          child: item,
        ),
      );
    }

    return Semantics(
      label: 'Avatar Group of ${avatars.length} users',
      child: SizedBox(
        width: totalWidth,
        height: diameter,
        child: Stack(clipBehavior: .none, children: children),
      ),
    );
  }
}
