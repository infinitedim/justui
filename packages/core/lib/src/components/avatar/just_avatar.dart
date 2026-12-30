import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_avatar_style.dart';
import 'just_avatar_variants.dart';

/// A custom fallback painter that draws a head-and-shoulders person profile.
///
/// Avoids external dependencies on Material icons.
class const PersonFallbackPainter({required final Color color})
    extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()
      ..color = color
      ..style = .fill;

    // Draw head (circle)
    final double headRadius = size.width * 0.22;
    final Offset headCenter = Offset(size.width * 0.5, size.height * 0.35);
    canvas.drawCircle(headCenter, headRadius, paint);

    // Draw shoulders (quadratic bezier curve)
    final Path path = Path()
      ..moveTo(size.width * 0.15, size.height * 0.85)
      ..quadraticBezierTo(
        size.width * 0.5,
        size.height * 0.58,
        size.width * 0.85,
        size.height * 0.85,
      )
      ..quadraticBezierTo(
        size.width * 0.5,
        size.height * 0.95,
        size.width * 0.15,
        size.height * 0.85,
      )
      ..close();
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant PersonFallbackPainter oldDelegate) {
    return oldDelegate.color != color;
  }
}

/// An avatar component for displaying user profile photos, initials, or fallback icons.
class const JustAvatar({
  super.key,
  final String? imageUrl,
  final String? name,
  final IconData? icon,
  final JustAvatarSize size = .md,
  final JustAvatarShape shape = .circle,
  final BorderSide? border,
  final JustAvatarStatus? statusDot,
  final Color? backgroundColor,
  final VoidCallback? onTap,
  final String? semanticLabel,
  final JustAvatarStyle? style,
}) extends StatelessWidget {
  /// Generate 1-2 letters from a name.
  static String _generateInitials(String? name) {
    if (name == null) return '';
    final List<String> parts = name.trim().split(' ');
    if (parts.isEmpty || parts.first.isEmpty) return '';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  /// Generate a deterministic background color from a name.
  static Color _colorFromName(String name, JustColorScheme colors) {
    return switch (name.hashCode % 3) {
      0 => colors.sunken,
      1 => colors.borderSubtle,
      _ => colors.hoverFill,
    };
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustRadiusScheme radius = context.justRadius;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    // Resolve diameter, font size, status dot size
    double diameter;
    double fontSize;
    double dotSize;

    switch (size) {
      case .xs:
        diameter = 24.0;
        fontSize = 10.0;
        dotSize = 6.0;
        break;
      case .sm:
        diameter = 32.0;
        fontSize = 12.0;
        dotSize = 8.0;
        break;
      case .md:
        diameter = 40.0;
        fontSize = 14.0;
        dotSize = 10.0;
        break;
      case .lg:
        diameter = 48.0;
        fontSize = 16.0;
        dotSize = 12.0;
        break;
      case .xl:
        diameter = 64.0;
        fontSize = 20.0;
        dotSize = 14.0;
        break;
      case .xxl:
        diameter = 96.0;
        fontSize = 28.0;
        dotSize = 18.0;
        break;
    }

    // Resolve shape border radius
    final BorderRadius borderRadius = shape == .circle
        ? .all(radius.full)
        : presetTokens.resolveBorderRadius(radius);

    // Resolve colors & overrides
    final String initials = _generateInitials(name);
    final Color bg =
        style?.backgroundColor ??
        backgroundColor ??
        (name != null ? _colorFromName(name!, colors) : colors.sunken);
    final Color fg = style?.foregroundColor ?? colors.textPrimary;
    final double borderWidth =
        style?.borderWidth ??
        border?.width ??
        presetTokens.containerBorderWidth;
    final Color borderColor =
        style?.borderColor ??
        border?.color ??
        presetTokens.resolveContainerBorderColor(colors);
    final double innerDiameter = math.max(0.0, diameter - borderWidth * 2);
    final BorderRadius innerRadius = _deflateBorderRadius(
      borderRadius,
      borderWidth,
    );

    // Build core content: Network Image -> Initials -> Icon
    Widget content;
    if (imageUrl != null) {
      content = Image.network(
        imageUrl!,
        fit: .cover,
        width: innerDiameter,
        height: innerDiameter,
        errorBuilder: (_, _, _) =>
            _buildFallback(initials, fg, innerDiameter, fontSize),
        loadingBuilder: (_, Widget child, ImageChunkEvent? progress) {
          if (progress == null) return child;
          return _buildFallback(initials, fg, innerDiameter, fontSize);
        },
      );
    } else {
      content = _buildFallback(initials, fg, innerDiameter, fontSize);
    }

    // Wrap with clip to follow inner shape radius boundaries inside the border
    Widget avatarBody = Container(
      width: diameter,
      height: diameter,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: borderRadius,
        border: borderWidth > 0.0
            ? .all(color: borderColor, width: borderWidth)
            : null,
      ),
      child: ClipRRect(borderRadius: innerRadius, child: content),
    );

    // Wrap with status indicator if present
    if (statusDot != null) {
      avatarBody = SizedBox(
        width: diameter,
        height: diameter,
        child: Stack(
          clipBehavior: .none,
          children: <Widget>[
            avatarBody,
            PositionedDirectional(
              end: 0.0,
              bottom: 0.0,
              child: Semantics(
                label: statusDot!.name,
                child: CustomPaint(
                  size: Size.square(dotSize),
                  painter: _PresencePainter(
                    status: statusDot!,
                    ink: colors.inverse,
                    paper: colors.surface,
                    edge: colors.borderControl,
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }

    // Wrap tap trigger
    if (onTap != null) {
      return Semantics(
        button: true,
        enabled: true,
        label: semanticLabel ?? name ?? 'Avatar',
        image: imageUrl != null,
        child: JustPressable(
          enabled: true,
          onTap: onTap,
          builder: (BuildContext context, JustInteractionState state) {
            return FocusIndicator(
              isFocused: state.isFocusVisible,
              borderRadius: borderRadius,
              child: avatarBody,
            );
          },
        ),
      );
    }

    return Semantics(
      label: semanticLabel ?? name ?? 'Avatar',
      image: imageUrl != null,
      child: avatarBody,
    );
  }

  Widget _buildFallback(
    String initials,
    Color fg,
    double size,
    double fontSize,
  ) {
    if (initials.isNotEmpty) {
      return Center(
        child: Text(
          initials,
          style: TextStyle(fontSize: fontSize, fontWeight: .w600, color: fg),
        ),
      );
    }

    if (icon != null) {
      return Center(
        child: Text(
          String.fromCharCode(icon!.codePoint),
          style: TextStyle(
            fontSize: fontSize + 6.0,
            fontFamily: icon!.fontFamily,
            package: icon!.fontPackage,
            color: fg,
          ),
        ),
      );
    }

    // Primitive custom shape painter person fallback
    return Center(
      child: SizedBox(
        width: size * 0.8,
        height: size * 0.8,
        child: CustomPaint(painter: PersonFallbackPainter(color: fg)),
      ),
    );
  }
}

BorderRadius _deflateBorderRadius(BorderRadius radius, double delta) {
  if (delta <= 0.0) return radius;
  Radius shrink(Radius r) =>
      .elliptical(math.max(0.0, r.x - delta), math.max(0.0, r.y - delta));
  return .only(
    topLeft: shrink(radius.topLeft),
    topRight: shrink(radius.topRight),
    bottomLeft: shrink(radius.bottomLeft),
    bottomRight: shrink(radius.bottomRight),
  );
}

class const _PresencePainter({
  required final JustAvatarStatus status,
  required final Color ink,
  required final Color paper,
  required final Color edge,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final Offset center = size.center(.zero);
    final double radius = size.shortestSide / 2;
    final double inner = radius - 1.0;
    final Rect bounds = .fromCircle(center: center, radius: inner);
    final Paint brush = Paint()..color = paper;
    canvas.drawCircle(center, radius, brush);
    switch (status) {
      case .online:
        canvas.drawCircle(center, inner, brush..color = ink);
      case .offline:
        canvas.drawCircle(center, inner, brush..color = edge);
        canvas.drawCircle(center, inner - 1.0, brush..color = paper);
      case .away:
        canvas.drawCircle(center, inner, brush..color = edge);
        canvas.drawCircle(center, inner - 1.0, brush..color = paper);
        canvas.drawArc(bounds, 0.0, math.pi, true, brush..color = ink);
      case .busy:
        canvas.drawCircle(center, inner, brush..color = ink);
        canvas.drawLine(
          center - Offset(inner * 0.55, 0.0),
          center + Offset(inner * 0.55, 0.0),
          brush
            ..color = paper
            ..strokeWidth = 1.0,
        );
    }
  }

  @override
  bool shouldRepaint(covariant _PresencePainter oldDelegate) =>
      status != oldDelegate.status ||
      ink != oldDelegate.ink ||
      paper != oldDelegate.paper ||
      edge != oldDelegate.edge;
}
