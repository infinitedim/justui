import 'package:flutter/painting.dart'
    show BorderRadius, BoxShadow, Color, EdgeInsets, Offset, TextStyle;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/src/components/separator/just_separator_style.dart';
import 'package:just_ui_core/src/components/separator/just_separator_theme.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet_style.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet_theme.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar_style.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar_theme.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton_style.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton_theme.dart';
import 'package:just_ui_core/src/components/slider/just_slider_style.dart';
import 'package:just_ui_core/src/components/slider/just_slider_theme.dart';
import 'package:just_ui_core/src/components/table/just_table_style.dart';
import 'package:just_ui_core/src/components/table/just_table_theme.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs_style.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs_theme.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker_style.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker_theme.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker_variants.dart';
import 'package:just_ui_core/src/components/toast/just_toast_style.dart';
import 'package:just_ui_core/src/components/toast/just_toast_theme.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle_style.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle_theme.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip_style.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip_theme.dart';
import 'package:material_ui/material_ui.dart' show ThemeExtension;

const Color _cA = Color(0xFF000000);
const Color _cB = Color(0xFFFFFFFF);
const Color _cMid = Color.from(alpha: 1.0, red: 0.5, green: 0.5, blue: 0.5);
const BorderRadius _rA = BorderRadius.all(.circular(4.0));
const BorderRadius _rB = BorderRadius.all(.circular(12.0));
const BorderRadius _rMid = BorderRadius.all(.circular(8.0));
const EdgeInsets _eA = EdgeInsets.all(4.0);
const EdgeInsets _eB = EdgeInsets.all(12.0);
const EdgeInsets _eMid = EdgeInsets.all(8.0);
const TextStyle _tsA = TextStyle(fontSize: 12.0, color: _cA);
const TextStyle _tsB = TextStyle(fontSize: 20.0, color: _cB);
const List<BoxShadow> _shA = <BoxShadow>[
  BoxShadow(color: _cA, offset: Offset(0.0, 2.0), blurRadius: 4.0),
];
const List<BoxShadow> _shB = <BoxShadow>[
  BoxShadow(color: _cB, offset: Offset(0.0, 6.0), blurRadius: 12.0),
];

Color _fresh(Color c) => Color(c.toARGB32());

T _check<T extends ThemeExtension<T>>(T defaults, T a, T b, T eqA) {
  expect(defaults, equals(defaults));
  expect(defaults.hashCode, equals(defaults.hashCode));
  expect(a, equals(eqA));
  expect(a.hashCode, equals(eqA.hashCode));
  expect(a, isNot(equals(b)));
  expect(a, isNot(equals(defaults)));
  expect(a.lerp(null, 0.5), equals(a));
  expect(a.lerp(b, 0.0), equals(a));
  expect(a.lerp(b, 1.0), equals(b));
  expect(defaults.lerp(b, 0.0), equals(defaults));
  expect(defaults.lerp(b, 1.0), equals(b));
  return a.lerp(b, 0.5) as T;
}

void _textMid(TextStyle? s) {
  expect(s?.fontSize, 16.0);
  expect(s?.color, _cMid);
}

void _shadowMid(List<BoxShadow>? sh) {
  expect(sh, hasLength(1));
  expect(sh!.single.color, _cMid);
  expect(sh.single.offset, const Offset(0.0, 4.0));
  expect(sh.single.blurRadius, 8.0);
}

JustSeparatorStyle _sep(Color c, double d, TextStyle ts, EdgeInsets e) =>
    JustSeparatorStyle(
      color: c,
      thickness: d,
      indent: d * 4,
      endIndent: d * 2,
      labelStyle: ts,
      labelPadding: e,
    );

JustSheetStyle _sheet(
  Color c,
  double w,
  BorderRadius r,
  EdgeInsets e,
  List<BoxShadow> sh,
) => JustSheetStyle(
  backgroundColor: c,
  barrierColor: c,
  handleColor: c,
  borderColor: c,
  borderWidth: w,
  borderRadius: r,
  padding: e,
  shadows: sh,
);

JustSidebarStyle _sidebar(
  Color c,
  BorderRadius r,
  EdgeInsets e,
  double d,
  TextStyle ts,
) => JustSidebarStyle(
  backgroundColor: c,
  borderColor: c,
  borderRadius: r,
  activeColor: c,
  selectedBackgroundColor: c,
  selectedForegroundColor: c,
  inactiveColor: c,
  itemBorderRadius: r,
  padding: e,
  itemPadding: e,
  itemSpacing: d,
  textStyle: ts,
  activeTextStyle: ts,
);

JustSliderStyle _slider(Color c, double h, double s, BorderRadius r) =>
    JustSliderStyle(
      activeTrackColor: c,
      inactiveTrackColor: c,
      thumbColor: c,
      thumbBorderColor: c,
      tickMarkColor: c,
      trackHeight: h,
      thumbSize: s,
      borderRadius: r,
    );

JustTableStyle _table(Color c, double p, TextStyle ts) => JustTableStyle(
  headerBackgroundColor: c,
  headerTextColor: c,
  rowBackgroundColor: c,
  alternateRowBackgroundColor: c,
  borderColor: c,
  hoverColor: c,
  selectedRowColor: c,
  horizontalPadding: p,
  headerTextStyle: ts,
  cellTextStyle: ts,
);

JustTabsStyle _tabs(
  EdgeInsets e,
  TextStyle ts,
  Color c,
  BorderRadius r,
  double d,
) => JustTabsStyle(
  padding: e,
  tabPadding: e,
  activeTextStyle: ts,
  inactiveTextStyle: ts,
  activeColor: c,
  inactiveColor: c,
  indicatorColor: c,
  indicatorRadius: r,
  indicatorThickness: d,
  containerBackgroundColor: c,
  containerRadius: r,
  borderBottomColor: c,
  borderBottomWidth: d / 2,
);

JustTimePickerStyle _time(
  Color c,
  BorderRadius r,
  EdgeInsets e,
  double dial,
  double row,
  double op,
  double elev,
) => JustTimePickerStyle(
  backgroundColor: c,
  dialFaceColor: c,
  handColor: c,
  dialTextColor: c,
  selectedTextColor: c,
  periodActiveColor: c,
  borderColor: c,
  borderRadius: r,
  padding: e,
  dialSize: dial,
  spinnerRowHeight: row,
  overAndUnderCenterOpacity: op,
  elevation: elev,
);

JustToastStyle _toast(
  Color c,
  double w,
  BorderRadius r,
  EdgeInsets e,
  TextStyle ts,
  double maxW,
  double minW,
  List<BoxShadow> sh,
) => JustToastStyle(
  backgroundColor: c,
  foregroundColor: c,
  borderColor: c,
  borderWidth: w,
  borderRadius: r,
  padding: e,
  textStyle: ts,
  maxWidth: maxW,
  minWidth: minW,
  shadows: sh,
);

JustToggleStyle _toggle(Color c, BorderRadius r, List<BoxShadow> sh) =>
    JustToggleStyle(
      selectedBackgroundColor: c,
      unselectedBackgroundColor: c,
      selectedBorderColor: c,
      unselectedBorderColor: c,
      selectedTextColor: c,
      unselectedTextColor: c,
      borderRadius: r,
      selectedShadows: sh,
      unselectedShadows: sh,
    );

JustTooltipStyle _tooltip(
  Color c,
  double w,
  BorderRadius r,
  EdgeInsets e,
  TextStyle ts,
  List<BoxShadow> sh,
  double maxW,
) => JustTooltipStyle(
  backgroundColor: c,
  foregroundColor: c,
  borderColor: c,
  borderWidth: w,
  borderRadius: r,
  padding: e,
  textStyle: ts,
  shadows: sh,
  maxWidth: maxW,
);

void main() {
  test('JustSeparatorTheme equality, copyWith, and lerp', () {
    final JustSeparatorStyle sA = _sep(_cA, 1.0, _tsA, _eA);
    final JustSeparatorStyle sB = _sep(_cB, 3.0, _tsB, _eB);
    final JustSeparatorTheme a = JustSeparatorTheme(style: sA);
    final JustSeparatorTheme b = JustSeparatorTheme(style: sB);
    final JustSeparatorTheme eq = JustSeparatorTheme(
      style: _sep(_fresh(_cA), 1.0, _tsA, _eA),
    );
    expect(a.copyWith(), equals(a));
    expect(a.copyWith(style: sB), equals(b));
    final JustSeparatorTheme m = _check(.defaults, a, b, eq);
    expect(m.style?.color, _cMid);
    expect(m.style?.thickness, 2.0);
    expect(m.style?.indent, 8.0);
    expect(m.style?.endIndent, 4.0);
    _textMid(m.style?.labelStyle);
    expect(m.style?.labelPadding, _eMid);
  });

  test('JustSheetTheme equality, copyWith, and lerp', () {
    final JustSheetStyle sA = _sheet(_cA, 1.0, _rA, _eA, _shA);
    final JustSheetStyle sB = _sheet(_cB, 3.0, _rB, _eB, _shB);
    final JustSheetTheme a = JustSheetTheme(
      bottomStyle: sA,
      topStyle: sA,
      leftStyle: sA,
      rightStyle: sA,
    );
    final JustSheetTheme b = JustSheetTheme(
      bottomStyle: sB,
      topStyle: sB,
      leftStyle: sB,
      rightStyle: sB,
    );
    final JustSheetTheme eq = a.copyWith(
      bottomStyle: _sheet(_fresh(_cA), 1, _rA, _eA, List<BoxShadow>.from(_shA)),
    );
    expect(a.copyWith(topStyle: sB).bottomStyle, same(sA));
    expect(a.copyWith(topStyle: sB), isNot(equals(a)));
    expect(
      const JustSheetTheme(bottomStyle: JustSheetStyle(shadows: <BoxShadow>[])),
      isNot(equals(const JustSheetTheme(bottomStyle: JustSheetStyle()))),
    );
    final JustSheetTheme m = _check(.defaults, a, b, eq);
    for (final JustSheetStyle? s in <JustSheetStyle?>[
      m.bottomStyle,
      m.topStyle,
      m.leftStyle,
      m.rightStyle,
    ]) {
      expect(s?.backgroundColor, _cMid);
      expect(s?.barrierColor, _cMid);
      expect(s?.handleColor, _cMid);
      expect(s?.borderColor, _cMid);
      expect(s?.borderWidth, 2.0);
      expect(s?.borderRadius, _rMid);
      expect(s?.padding, _eMid);
      _shadowMid(s?.shadows);
    }
  });

  test('JustSidebarTheme equality, copyWith, and lerp', () {
    final JustSidebarStyle sA = _sidebar(_cA, _rA, _eA, 4.0, _tsA);
    final JustSidebarStyle sB = _sidebar(_cB, _rB, _eB, 12.0, _tsB);
    final JustSidebarTheme a = JustSidebarTheme(
      defaultStyle: sA,
      floatingStyle: sA,
      insetStyle: sA,
    );
    final JustSidebarTheme b = JustSidebarTheme(
      defaultStyle: sB,
      floatingStyle: sB,
      insetStyle: sB,
    );
    final JustSidebarTheme eq = a.copyWith(
      defaultStyle: _sidebar(_fresh(_cA), _rA, _eA, 4.0, _tsA),
    );
    expect(a.copyWith(insetStyle: sB).defaultStyle, same(sA));
    expect(a.copyWith(insetStyle: sB), isNot(equals(a)));
    final JustSidebarTheme m = _check(.defaults, a, b, eq);
    expect(m.defaultStyle?.backgroundColor, _cMid);
    expect(m.defaultStyle?.selectedBackgroundColor, _cMid);
    expect(m.defaultStyle?.selectedForegroundColor, _cMid);
    expect(m.defaultStyle?.itemBorderRadius, _rMid);
    expect(m.defaultStyle?.itemPadding, _eMid);
    expect(m.defaultStyle?.itemSpacing, 8.0);
    _textMid(m.defaultStyle?.textStyle);
    _textMid(m.defaultStyle?.activeTextStyle);
    expect(m.floatingStyle?.itemSpacing, 8.0);
    expect(m.insetStyle?.itemSpacing, 8.0);
  });

  test('JustSkeletonTheme equality, copyWith, and lerp', () {
    const JustSkeletonStyle sA = JustSkeletonStyle(
      backgroundColor: _cA,
      shimmerColor: _cA,
      duration: Duration(milliseconds: 1000),
      fallbackRadius: _rA,
    );
    const JustSkeletonStyle sB = JustSkeletonStyle(
      backgroundColor: _cB,
      shimmerColor: _cB,
      duration: Duration(milliseconds: 2000),
      fallbackRadius: _rB,
    );
    const JustSkeletonTheme a = JustSkeletonTheme(style: sA);
    const JustSkeletonTheme b = JustSkeletonTheme(style: sB);
    final JustSkeletonTheme eq = JustSkeletonTheme(
      style: JustSkeletonStyle(
        backgroundColor: _fresh(_cA),
        shimmerColor: _cA,
        duration: const Duration(milliseconds: 1000),
        fallbackRadius: _rA,
      ),
    );
    expect(a.copyWith(style: sB), isNot(equals(a)));
    final JustSkeletonTheme m = _check(.defaults, a, b, eq);
    expect(m.style?.backgroundColor, _cMid);
    expect(m.style?.shimmerColor, _cMid);
    expect(m.style?.duration, const Duration(milliseconds: 1500));
    expect(m.style?.fallbackRadius, _rMid);
    expect(
      a.lerp(JustSkeletonTheme.defaults, 0.25).style?.duration,
      const Duration(milliseconds: 1000),
    );
    expect(a.lerp(JustSkeletonTheme.defaults, 0.75).style?.duration, isNull);
  });

  test('JustSliderTheme equality, copyWith, and lerp', () {
    final JustSliderStyle sA = _slider(_cA, 2.0, 12.0, _rA);
    final JustSliderStyle sB = _slider(_cB, 6.0, 20.0, _rB);
    final JustSliderTheme a = JustSliderTheme(style: sA, enableHaptic: true);
    final JustSliderTheme b = JustSliderTheme(style: sB, enableHaptic: false);
    final JustSliderTheme eq = JustSliderTheme(
      style: _slider(_fresh(_cA), 2.0, 12.0, _rA),
    );
    expect(a.copyWith(enableHaptic: false).style, same(sA));
    expect(a.copyWith(enableHaptic: false), isNot(equals(a)));
    final JustSliderTheme m = _check(.defaults, a, b, eq);
    expect(m.style?.activeTrackColor, _cMid);
    expect(m.style?.tickMarkColor, _cMid);
    expect(m.style?.trackHeight, 4.0);
    expect(m.style?.thumbSize, 16.0);
    expect(m.style?.borderRadius, _rMid);
    expect(a.lerp(b, 0.25).enableHaptic, isTrue);
    expect(a.lerp(b, 0.75).enableHaptic, isFalse);
  });

  test('JustTableTheme equality, copyWith, and lerp', () {
    final JustTableStyle sA = _table(_cA, 8.0, _tsA);
    final JustTableStyle sB = _table(_cB, 24.0, _tsB);
    final JustTableTheme a = JustTableTheme(style: sA);
    final JustTableTheme b = JustTableTheme(style: sB);
    final JustTableTheme eq = JustTableTheme(
      style: _table(_fresh(_cA), 8.0, _tsA),
    );
    expect(a.copyWith(style: sB), isNot(equals(a)));
    final JustTableTheme m = _check(.defaults, a, b, eq);
    expect(m.style?.headerBackgroundColor, _cMid);
    expect(m.style?.alternateRowBackgroundColor, _cMid);
    expect(m.style?.selectedRowColor, _cMid);
    expect(m.style?.horizontalPadding, 16.0);
    _textMid(m.style?.headerTextStyle);
    _textMid(m.style?.cellTextStyle);
  });

  test('JustTabsTheme equality, copyWith, and lerp', () {
    final JustTabsStyle sA = _tabs(_eA, _tsA, _cA, _rA, 2.0);
    final JustTabsStyle sB = _tabs(_eB, _tsB, _cB, _rB, 6.0);
    final JustTabsTheme a = JustTabsTheme(
      lineStyle: sA,
      enclosedStyle: sA,
      pillStyle: sA,
      verticalStyle: sA,
    );
    final JustTabsTheme b = JustTabsTheme(
      lineStyle: sB,
      enclosedStyle: sB,
      pillStyle: sB,
      verticalStyle: sB,
    );
    final JustTabsTheme eq = a.copyWith(
      lineStyle: _tabs(_eA, _tsA, _fresh(_cA), _rA, 2.0),
    );
    expect(a.copyWith(pillStyle: sB).lineStyle, same(sA));
    expect(a.copyWith(pillStyle: sB), isNot(equals(a)));
    final JustTabsTheme m = _check(.defaults, a, b, eq);
    expect(m.lineStyle?.padding, _eMid);
    expect(m.lineStyle?.tabPadding, _eMid);
    _textMid(m.lineStyle?.activeTextStyle);
    _textMid(m.lineStyle?.inactiveTextStyle);
    expect(m.lineStyle?.indicatorRadius, _rMid);
    expect(m.lineStyle?.indicatorThickness, 4.0);
    expect(m.lineStyle?.containerRadius, _rMid);
    expect(m.lineStyle?.borderBottomWidth, 2.0);
    expect(m.enclosedStyle?.activeColor, _cMid);
    expect(m.pillStyle?.activeColor, _cMid);
    expect(m.verticalStyle?.activeColor, _cMid);
  });

  test('JustTimePickerTheme equality, copyWith, and lerp', () {
    final JustTimePickerStyle sA = _time(_cA, _rA, _eA, 200, 36, 0.2, 2);
    final JustTimePickerStyle sB = _time(_cB, _rB, _eB, 280, 44, 0.8, 10);
    final JustTimePickerTheme a = JustTimePickerTheme(
      inlineStyle: sA,
      modalStyle: sA,
      dropdownStyle: sA,
      defaultMode: .dial,
    );
    final JustTimePickerTheme b = JustTimePickerTheme(
      inlineStyle: sB,
      modalStyle: sB,
      dropdownStyle: sB,
      defaultMode: .spinner,
      enableHaptic: true,
    );
    final JustTimePickerTheme eq = a.copyWith(
      inlineStyle: _time(_fresh(_cA), _rA, _eA, 200, 36, 0.2, 2),
    );
    final JustTimePickerTheme cp = a.copyWith(
      modalStyle: sB,
      dropdownStyle: sB,
      defaultMode: .input,
      enableHaptic: true,
    );
    expect(cp.inlineStyle, same(sA));
    expect(cp.modalStyle, same(sB));
    expect(cp.dropdownStyle, same(sB));
    expect(cp.defaultMode, JustTimePickerMode.input);
    expect(cp, isNot(equals(a)));
    final JustTimePickerTheme m = _check(.defaults, a, b, eq);
    for (final JustTimePickerStyle? s in <JustTimePickerStyle?>[
      m.inlineStyle,
      m.modalStyle,
      m.dropdownStyle,
    ]) {
      expect(s?.backgroundColor, _cMid);
      expect(s?.handColor, _cMid);
      expect(s?.borderRadius, _rMid);
      expect(s?.padding, _eMid);
      expect(s?.dialSize, 240.0);
      expect(s?.spinnerRowHeight, 40.0);
      expect(s?.overAndUnderCenterOpacity, closeTo(0.5, 1e-9));
      expect(s?.elevation, 6.0);
    }
    expect(a.lerp(b, 0.25).defaultMode, JustTimePickerMode.dial);
    expect(a.lerp(b, 0.75).defaultMode, JustTimePickerMode.spinner);
    expect(a.lerp(b, 0.25).enableHaptic, isFalse);
    expect(a.lerp(b, 0.75).enableHaptic, isTrue);
  });

  test('JustToastTheme equality, copyWith, and lerp', () {
    final JustToastStyle sA = _toast(_cA, 1, _rA, _eA, _tsA, 300, 120, _shA);
    final JustToastStyle sB = _toast(_cB, 3, _rB, _eB, _tsB, 500, 200, _shB);
    final JustToastTheme a = JustToastTheme(
      infoStyle: sA,
      successStyle: sA,
      warningStyle: sA,
      errorStyle: sA,
    );
    final JustToastTheme b = JustToastTheme(
      infoStyle: sB,
      successStyle: sB,
      warningStyle: sB,
      errorStyle: sB,
      enableHaptic: true,
    );
    final JustToastTheme eq = a.copyWith(
      infoStyle: _toast(_fresh(_cA), 1, _rA, _eA, _tsA, 300, 120, .from(_shA)),
    );
    expect(a.copyWith(errorStyle: sB).infoStyle, same(sA));
    expect(a.copyWith(errorStyle: sB), isNot(equals(a)));
    final JustToastTheme m = _check(.defaults, a, b, eq);
    for (final JustToastStyle? s in <JustToastStyle?>[
      m.infoStyle,
      m.successStyle,
      m.warningStyle,
      m.errorStyle,
    ]) {
      expect(s?.backgroundColor, _cMid);
      expect(s?.borderWidth, 2.0);
      expect(s?.borderRadius, _rMid);
      expect(s?.padding, _eMid);
      _textMid(s?.textStyle);
      expect(s?.maxWidth, 400.0);
      expect(s?.minWidth, 160.0);
      _shadowMid(s?.shadows);
    }
    expect(a.lerp(b, 0.25).enableHaptic, isFalse);
    expect(a.lerp(b, 0.75).enableHaptic, isTrue);
  });

  test('JustToggleTheme equality, copyWith, and lerp', () {
    final JustToggleStyle sA = _toggle(_cA, _rA, _shA);
    final JustToggleStyle sB = _toggle(_cB, _rB, _shB);
    final JustToggleTheme a = JustToggleTheme(style: sA);
    final JustToggleTheme b = JustToggleTheme(style: sB);
    final JustToggleTheme eq = JustToggleTheme(
      style: _toggle(_fresh(_cA), _rA, List<BoxShadow>.from(_shA)),
    );
    expect(a.copyWith(style: sB), isNot(equals(a)));
    final JustToggleTheme m = _check(.defaults, a, b, eq);
    expect(m.style?.selectedBackgroundColor, _cMid);
    expect(m.style?.unselectedBackgroundColor, _cMid);
    expect(m.style?.selectedBorderColor, _cMid);
    expect(m.style?.unselectedBorderColor, _cMid);
    expect(m.style?.selectedTextColor, _cMid);
    expect(m.style?.unselectedTextColor, _cMid);
    expect(m.style?.borderRadius, _rMid);
  });

  test('JustTooltipTheme equality, copyWith, and lerp', () {
    final JustTooltipStyle sA = _tooltip(_cA, 1, _rA, _eA, _tsA, _shA, 200);
    final JustTooltipStyle sB = _tooltip(_cB, 3, _rB, _eB, _tsB, _shB, 360);
    final JustTooltipTheme a = JustTooltipTheme(style: sA);
    final JustTooltipTheme b = JustTooltipTheme(style: sB);
    final JustTooltipTheme eq = JustTooltipTheme(
      style: _tooltip(
        _fresh(_cA),
        1,
        _rA,
        _eA,
        _tsA,
        List<BoxShadow>.from(_shA),
        200,
      ),
    );
    expect(a.copyWith(style: sB), isNot(equals(a)));
    final JustTooltipTheme m = _check(.defaults, a, b, eq);
    expect(m.style?.backgroundColor, _cMid);
    expect(m.style?.foregroundColor, _cMid);
    expect(m.style?.borderColor, _cMid);
    expect(m.style?.borderWidth, 2.0);
    expect(m.style?.borderRadius, _rMid);
    expect(m.style?.padding, _eMid);
    _textMid(m.style?.textStyle);
    _shadowMid(m.style?.shadows);
    expect(m.style?.maxWidth, 280.0);
  });
}
