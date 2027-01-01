import 'package:flutter/widgets.dart';

import 'just_preview.dart';

/// Preview for the `tabs` scene.
@JustScenePreview(group: 'Navigation', name: 'Tabs', size: Size(296, 112))
WidgetBuilder tabsPreview() =>
    (BuildContext context) => buildScenePreview(context, 'tabs');

/// Preview for the `breadcrumb` scene.
@JustScenePreview(group: 'Navigation', name: 'Breadcrumb', size: Size(344, 120))
WidgetBuilder breadcrumbPreview() =>
    (BuildContext context) => buildScenePreview(context, 'breadcrumb');

/// Preview for the `bottom-nav` scene.
@JustScenePreview(group: 'Navigation', name: 'BottomNav', size: Size(312, 120))
WidgetBuilder bottomNavPreview() =>
    (BuildContext context) => buildScenePreview(context, 'bottom-nav');

/// Preview for the `sidebar` scene.
@JustScenePreview(group: 'Navigation', name: 'Sidebar', size: Size(244, 224))
WidgetBuilder sidebarPreview() =>
    (BuildContext context) => buildScenePreview(context, 'sidebar');
