import 'package:flutter/widgets.dart';

import 'just_preview.dart';

/// Preview for the `dialog` scene.
@JustScenePreview(group: 'Overlays', name: 'Dialog', size: Size(324, 196))
WidgetBuilder dialogPreview() =>
    (BuildContext context) => buildScenePreview(context, 'dialog');

/// Preview for the `sheet` scene.
@JustScenePreview(group: 'Overlays', name: 'Sheet', size: Size(312, 152))
WidgetBuilder sheetPreview() =>
    (BuildContext context) => buildScenePreview(context, 'sheet');

/// Preview for the `toast` scene.
@JustScenePreview(group: 'Overlays', name: 'Toast', size: Size(312, 152))
WidgetBuilder toastPreview() =>
    (BuildContext context) => buildScenePreview(context, 'toast');

/// Preview for the `tooltip` scene.
@JustScenePreview(group: 'Overlays', name: 'Tooltip', size: Size(184, 160))
WidgetBuilder tooltipPreview() =>
    (BuildContext context) => buildScenePreview(context, 'tooltip');
