// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/card/just_card_style.dart';
import 'package:just_ui_core/src/components/carousel/just_carousel.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'display_look.dart';

const int _total = 3;

/// Room around each slide for its shadow: the page view clips at its edge.
const double _slideHeight = 72;
const double _insideSlideHeight = 110;
const double _indicatorHeight = 40;
const double _playgroundIndicatorHeight = 52;
const EdgeInsets _shadowRoom = .fromLTRB(12, 4, 12, 14);

/// Part 09, carousel: one 200 x 72 slide on a surface and a row of dots
/// below it, like `KitPart` `carousel`.
///
/// When `scene.props` is empty, renders the exact catalog demo (no autoplay,
/// no loop, outside dots). Otherwise applies validated playground props.
Widget carouselScene(BuildContext context, SceneContext scene) {
  final DisplayLook look = .of(context);
  final String template = scene.strings.text('slide');
  if (scene.props.isEmpty) {
    return _carouselFrame(
      label: scene.strings.text('slidesLabel'),
      width: 200 + _shadowRoom.horizontal,
      height: _slideHeight + _shadowRoom.vertical + _indicatorHeight,
      child: JustCarousel(
        loop: false,
        indicator: .dots,
        indicatorPosition: .outside,
        indicatorSemanticsLabel: scene.strings.text('slideAria'),
        transition: .none,
        style: const JustCarouselStyle(
          indicatorSize: 10,
          activeIndicatorSize: 10,
          indicatorSpacing: 6,
        ),
        children: <Widget>[
          for (int index = 1; index <= _total; index++)
            _slide(look, slideLabel(template, index, _total), _slideHeight, 0),
        ],
      ),
    );
  }
  return _playgroundCarousel(context, look, scene, template);
}

Widget _playgroundCarousel(
  BuildContext context,
  DisplayLook look,
  SceneContext scene,
  String template,
) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final JustCarouselIndicator indicator = props.choice<JustCarouselIndicator>(
    'indicator',
    JustCarouselIndicator.values,
    .dots,
  );
  final JustCarouselIndicatorPosition position = props
      .choice<JustCarouselIndicatorPosition>(
        'indicatorPosition',
        JustCarouselIndicatorPosition.values,
        .outside,
      );
  final JustCarouselTransition transition = props
      .choice<JustCarouselTransition>(
        'transition',
        JustCarouselTransition.values,
        .none,
      );
  final bool showArrows = props.flag('showArrows');
  final int count = props.integer('count', _total, min: 2, max: 5);
  final bool hasInside = position == .inside && indicator != .none;
  final bool hasOutside = position == .outside && indicator != .none;
  final double slideHeight = hasInside ? _insideSlideHeight : _slideHeight;
  final JustCarousel carousel = JustCarousel(
    loop: props.flag('loop'),
    indicator: indicator,
    indicatorPosition: position,
    indicatorSemanticsLabel: scene.strings.text('slideAria'),
    transition: transition,
    showArrows: showArrows,
    autoScroll: props.flag('autoPlay') ? const JustCarouselAutoScroll() : null,
    style: const JustCarouselStyle(
      indicatorSize: 10,
      activeIndicatorSize: 10,
      indicatorSpacing: 6,
    ),
    children: _buildSlides(look, template, count, slideHeight, hasInside),
  );
  return _carouselFrame(
    label: scene.strings.text('slidesLabel'),
    width: showArrows ? 260 : 200 + _shadowRoom.horizontal,
    height:
        slideHeight +
        _shadowRoom.vertical +
        (hasOutside ? _playgroundIndicatorHeight : 0),
    child: hasInside
        ? _framedCarousel(context, look, slideHeight, carousel)
        : carousel,
  );
}

Widget _framedCarousel(
  BuildContext context,
  DisplayLook look,
  double slideHeight,
  Widget carousel,
) {
  final BorderRadius radius = look.tokens.resolveBorderRadius(
    context.justRadius,
  );
  return Padding(
    padding: _shadowRoom,
    child: JustCard(
      style: const JustCardStyle(padding: .zero),
      child: ClipRRect(
        borderRadius: radius,
        child: SizedBox(height: slideHeight - 2 * look.line, child: carousel),
      ),
    ),
  );
}

List<Widget> _buildSlides(
  DisplayLook look,
  String template,
  int count,
  double slideHeight,
  bool hasInside,
) => <Widget>[
  for (int index = 1; index <= count; index++)
    hasInside
        ? _plainSlide(slideLabel(template, index, count))
        : _slide(look, slideLabel(template, index, count), slideHeight, 0),
];

Widget _plainSlide(String label) {
  return Padding(
    padding: const EdgeInsets.only(bottom: 32),
    child: Center(
      child: Text(
        label,
        overflow: .ellipsis,
        style: const TextStyle(fontSize: 14, fontWeight: .w600),
      ),
    ),
  );
}

Widget _carouselFrame({
  required String label,
  required double width,
  required double height,
  required Widget child,
}) {
  return Semantics(
    container: true,
    label: label,
    child: SizedBox(width: width, height: height, child: child),
  );
}

/// [template] with `{index}` and `{total}` filled, like the docs'
/// `formatMessage`.
String slideLabel(String template, int index, int total) =>
    template.replaceAll('{index}', '$index').replaceAll('{total}', '$total');

/// A slide: a surface card filling its page. Core's card ignores its
/// `padding` argument, so the zero padding goes in through the style; the
/// neobrutalism outline sits inside the configured slide height.
Widget _slide(
  DisplayLook look,
  String label,
  double slideHeight,
  double bottomInset,
) {
  return Padding(
    padding: _shadowRoom,
    child: JustCard(
      style: const JustCardStyle(padding: .zero),
      child: SizedBox(
        height: slideHeight - 2 * look.line,
        child: Padding(
          padding: EdgeInsets.only(bottom: bottomInset),
          child: Center(
            child: Text(
              label,
              overflow: .ellipsis,
              style: const TextStyle(fontSize: 14, fontWeight: .w600),
            ),
          ),
        ),
      ),
    ),
  );
}
