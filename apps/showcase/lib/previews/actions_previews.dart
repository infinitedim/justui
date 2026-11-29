import 'package:flutter/widgets.dart';

import 'just_preview.dart';

/// Preview for the `button` scene.
@JustScenePreview(group: 'Actions', name: 'Button', size: Size(344, 184))
WidgetBuilder buttonPreview() =>
    (BuildContext context) => buildScenePreview(context, 'button');

/// Preview for the `icon-button` scene.
@JustScenePreview(group: 'Actions', name: 'IconButton', size: Size(184, 120))
WidgetBuilder iconButtonPreview() =>
    (BuildContext context) => buildScenePreview(context, 'icon-button');

/// Preview for the `toggle` scene.
@JustScenePreview(group: 'Actions', name: 'Toggle', size: Size(224, 120))
WidgetBuilder togglePreview() =>
    (BuildContext context) => buildScenePreview(context, 'toggle');
