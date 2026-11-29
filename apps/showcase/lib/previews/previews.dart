import 'package:flutter/widgets.dart';

import 'actions_previews.dart';
import 'display_previews.dart';
import 'inputs_previews.dart';
import 'layout_previews.dart';
import 'navigation_previews.dart';
import 'overlays_previews.dart';

/// Map of every showcase scene slug to its `@JustScenePreview` entry point.
const Map<String, WidgetBuilder Function()> scenePreviewRegistry =
    <String, WidgetBuilder Function()>{
      // Actions (3)
      'button': buttonPreview,
      'icon-button': iconButtonPreview,
      'toggle': togglePreview,
      // Display (9)
      'avatar': avatarPreview,
      'avatar-group': avatarGroupPreview,
      'badge': badgePreview,
      'card': cardPreview,
      'progress': progressPreview,
      'skeleton': skeletonPreview,
      'table': tablePreview,
      'accordion': accordionPreview,
      'carousel': carouselPreview,
      // Inputs (10)
      'checkbox': checkboxPreview,
      'input': inputPreview,
      'radio': radioPreview,
      'radio-group': radioGroupPreview,
      'switch': switchPreview,
      'slider': sliderPreview,
      'select': selectPreview,
      'date-picker': datePickerPreview,
      'date-range-picker': dateRangePickerPreview,
      'time-picker': timePickerPreview,
      // Layout (3)
      'separator': separatorPreview,
      'scroll-area': scrollAreaPreview,
      'resizable': resizablePreview,
      // Navigation (4)
      'tabs': tabsPreview,
      'breadcrumb': breadcrumbPreview,
      'bottom-nav': bottomNavPreview,
      'sidebar': sidebarPreview,
      // Overlays (4)
      'dialog': dialogPreview,
      'sheet': sheetPreview,
      'toast': toastPreview,
      'tooltip': tooltipPreview,
    };
