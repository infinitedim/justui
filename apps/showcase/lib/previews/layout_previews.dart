import 'package:flutter/widgets.dart';

import 'just_preview.dart';

/// Preview for the `separator` scene.
@JustScenePreview(group: 'Layout', name: 'Separator', size: Size(264, 104))
WidgetBuilder separatorPreview() =>
    (BuildContext context) => buildScenePreview(context, 'separator');

/// Preview for the `scroll-area` scene.
@JustScenePreview(group: 'Layout', name: 'ScrollArea', size: Size(272, 144))
WidgetBuilder scrollAreaPreview() =>
    (BuildContext context) => buildScenePreview(context, 'scroll-area');

/// Preview for the `resizable` scene.
@JustScenePreview(group: 'Layout', name: 'Resizable', size: Size(284, 136))
WidgetBuilder resizablePreview() =>
    (BuildContext context) => buildScenePreview(context, 'resizable');
