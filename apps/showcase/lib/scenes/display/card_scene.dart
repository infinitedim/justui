// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/card/just_card_style.dart';

import '../../theme/ink_paper_theme.dart';
import '../playground_props.dart';
import '../scene.dart';

/// Part 08, card: a small card with a title and a description, like
/// `KitPart` `card` (`max-w-60`, `p-4`).
///
/// Core's title and description start from the static `JustTypo` styles,
/// not the theme typography, so the Ink and Paper family goes in with the
/// size and weight.
Widget cardScene(BuildContext context, SceneContext scene) {
  if (scene.props.isEmpty) {
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 240),
      // Core's default card padding is the 16 px of `p-4`.
      child: JustCard(
        child: Column(
          mainAxisSize: .min,
          crossAxisAlignment: .start,
          children: <Widget>[
            JustCardTitle(
              style: const TextStyle(
                fontFamily: InkPaperTheme.fontFamily,
                fontSize: 15,
                fontWeight: .w700,
              ),
              child: Text(scene.strings.text('notifications')),
            ),
            const SizedBox(height: 4),
            JustCardDescription(
              style: const TextStyle(
                fontFamily: InkPaperTheme.fontFamily,
                fontSize: 13,
                height: 19 / 13,
              ),
              child: Text(scene.strings.text('notificationsBody')),
            ),
          ],
        ),
      ),
    );
  }
  return _playgroundCard(scene);
}

Widget _playgroundCard(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final JustCardVariant variant = props.choice(
    'variant',
    JustCardVariant.values,
    .elevated,
  );
  final String title = props.text('title', scene.strings.text('notifications'));
  final String description = props.text(
    'description',
    scene.strings.text('notificationsBody'),
  );
  final bool showHeader = props.flag('showHeader');
  final bool showFooter = props.flag('showFooter');
  final bool interactive = props.flag('interactive');
  final Widget titleWidget = _cardTitle(title);
  final Widget descriptionWidget = _cardDescription(description);
  return ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 260),
    child: JustCard(
      variant: variant,
      header: showHeader ? titleWidget : null,
      footer: showFooter
          ? Text(
              scene.strings.text('save'),
              style: const TextStyle(
                fontFamily: InkPaperTheme.fontFamily,
                fontSize: 12,
                fontWeight: .w600,
              ),
            )
          : null,
      onTap: interactive ? () {} : null,
      child: showHeader
          ? descriptionWidget
          : Column(
              mainAxisSize: .min,
              crossAxisAlignment: .start,
              children: <Widget>[
                titleWidget,
                const SizedBox(height: 4),
                descriptionWidget,
              ],
            ),
    ),
  );
}

Widget _cardTitle(String title) => JustCardTitle(
  style: const TextStyle(
    fontFamily: InkPaperTheme.fontFamily,
    fontSize: 15,
    fontWeight: .w700,
  ),
  child: Text(title),
);

Widget _cardDescription(String description) => JustCardDescription(
  style: const TextStyle(
    fontFamily: InkPaperTheme.fontFamily,
    fontSize: 13,
    height: 19 / 13,
  ),
  child: Text(description),
);
