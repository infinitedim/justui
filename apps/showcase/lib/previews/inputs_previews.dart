import 'package:flutter/widgets.dart';

import 'just_preview.dart';

/// Preview for the `checkbox` scene.
@JustScenePreview(group: 'Inputs', name: 'Checkbox', size: Size(344, 184))
WidgetBuilder checkboxPreview() =>
    (BuildContext context) => buildScenePreview(context, 'checkbox');

/// Preview for the `input` scene.
@JustScenePreview(group: 'Inputs', name: 'Input', size: Size(344, 184))
WidgetBuilder inputPreview() =>
    (BuildContext context) => buildScenePreview(context, 'input');

/// Preview for the `radio` scene.
@JustScenePreview(group: 'Inputs', name: 'Radio', size: Size(344, 184))
WidgetBuilder radioPreview() =>
    (BuildContext context) => buildScenePreview(context, 'radio');

/// Preview for the `radio-group` scene.
@JustScenePreview(group: 'Inputs', name: 'RadioGroup', size: Size(344, 184))
WidgetBuilder radioGroupPreview() =>
    (BuildContext context) => buildScenePreview(context, 'radio-group');

/// Preview for the `switch` scene.
@JustScenePreview(group: 'Inputs', name: 'Switch', size: Size(344, 184))
WidgetBuilder switchPreview() =>
    (BuildContext context) => buildScenePreview(context, 'switch');

/// Preview for the `slider` scene.
@JustScenePreview(group: 'Inputs', name: 'Slider', size: Size(284, 136))
WidgetBuilder sliderPreview() =>
    (BuildContext context) => buildScenePreview(context, 'slider');

/// Preview for the `select` scene.
@JustScenePreview(group: 'Inputs', name: 'Select', size: Size(284, 224))
WidgetBuilder selectPreview() =>
    (BuildContext context) => buildScenePreview(context, 'select');

/// Preview for the `date-picker` scene.
@JustScenePreview(group: 'Inputs', name: 'DatePicker', size: Size(396, 424))
WidgetBuilder datePickerPreview() =>
    (BuildContext context) => buildScenePreview(context, 'date-picker');

/// Preview for the `date-range-picker` scene.
@JustScenePreview(
  group: 'Inputs',
  name: 'DateRangePicker',
  size: Size(396, 424),
)
WidgetBuilder dateRangePickerPreview() =>
    (BuildContext context) => buildScenePreview(context, 'date-range-picker');

/// Preview for the `time-picker` scene.
@JustScenePreview(group: 'Inputs', name: 'TimePicker', size: Size(336, 328))
WidgetBuilder timePickerPreview() =>
    (BuildContext context) => buildScenePreview(context, 'time-picker');
