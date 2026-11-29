import 'package:flutter/widgets.dart';

import 'just_preview.dart';

/// Preview for the `avatar` scene.
@JustScenePreview(group: 'Display', name: 'Avatar', size: Size(264, 120))
WidgetBuilder avatarPreview() =>
    (BuildContext context) => buildScenePreview(context, 'avatar');

/// Preview for the `avatar-group` scene.
@JustScenePreview(group: 'Display', name: 'AvatarGroup', size: Size(224, 120))
WidgetBuilder avatarGroupPreview() =>
    (BuildContext context) => buildScenePreview(context, 'avatar-group');

/// Preview for the `badge` scene.
@JustScenePreview(group: 'Display', name: 'Badge', size: Size(224, 104))
WidgetBuilder badgePreview() =>
    (BuildContext context) => buildScenePreview(context, 'badge');

/// Preview for the `card` scene.
@JustScenePreview(group: 'Display', name: 'Card', size: Size(344, 184))
WidgetBuilder cardPreview() =>
    (BuildContext context) => buildScenePreview(context, 'card');

/// Preview for the `progress` scene.
@JustScenePreview(group: 'Display', name: 'Progress', size: Size(304, 120))
WidgetBuilder progressPreview() =>
    (BuildContext context) => buildScenePreview(context, 'progress');

/// Preview for the `skeleton` scene.
@JustScenePreview(group: 'Display', name: 'Skeleton', size: Size(284, 120))
WidgetBuilder skeletonPreview() =>
    (BuildContext context) => buildScenePreview(context, 'skeleton');

/// Preview for the `table` scene.
@JustScenePreview(group: 'Display', name: 'Table', size: Size(344, 184))
WidgetBuilder tablePreview() =>
    (BuildContext context) => buildScenePreview(context, 'table');

/// Preview for the `accordion` scene.
@JustScenePreview(group: 'Display', name: 'Accordion', size: Size(296, 194))
WidgetBuilder accordionPreview() =>
    (BuildContext context) => buildScenePreview(context, 'accordion');

/// Preview for the `carousel` scene.
@JustScenePreview(group: 'Display', name: 'Carousel', size: Size(304, 192))
WidgetBuilder carouselPreview() =>
    (BuildContext context) => buildScenePreview(context, 'carousel');
