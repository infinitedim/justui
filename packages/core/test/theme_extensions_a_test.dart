// ignore_for_file: implementation_imports // Tests core component theme extensions directly.
import 'package:flutter/animation.dart' show Curves;
import 'package:flutter/painting.dart'
    show
        BorderRadius,
        BoxShadow,
        Color,
        EdgeInsets,
        EdgeInsetsDirectional,
        Offset,
        Radius,
        TextStyle;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion_style.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion_theme.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav_style.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav_theme.dart';
import 'package:just_ui_core/src/components/breadcrumb/just_breadcrumb_style.dart';
import 'package:just_ui_core/src/components/breadcrumb/just_breadcrumb_theme.dart';
import 'package:just_ui_core/src/components/card/just_card_style.dart';
import 'package:just_ui_core/src/components/card/just_card_theme.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker_style.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker_theme.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog_style.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog_theme.dart';
import 'package:just_ui_core/src/components/input/just_input_style.dart';
import 'package:just_ui_core/src/components/input/just_input_theme.dart';
import 'package:just_ui_core/src/components/progress/just_progress_style.dart';
import 'package:just_ui_core/src/components/progress/just_progress_theme.dart';
import 'package:just_ui_core/src/components/radio/just_radio_style.dart';
import 'package:just_ui_core/src/components/radio/just_radio_theme.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area_style.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area_theme.dart';
import 'package:just_ui_core/src/components/select/just_select_style.dart';
import 'package:just_ui_core/src/components/select/just_select_theme.dart';

const Color _black = Color(0xFF000000);
const Color _white = Color(0xFFFFFFFF);
const Color _midGray = Color(0xFF808080);

void _expectColorMid(Color? actual, Color expected) {
  expect(actual, isNotNull);
  expect(actual!.r, closeTo(expected.r, 0.01));
  expect(actual.g, closeTo(expected.g, 0.01));
  expect(actual.b, closeTo(expected.b, 0.01));
  expect(actual.a, closeTo(expected.a, 0.01));
}

void main() {
  test('JustAccordionTheme equality, copyWith, and lerp', () {
    expect(JustAccordionTheme.defaults, equals(JustAccordionTheme.defaults));
    expect(
      JustAccordionTheme.defaults.hashCode,
      equals(JustAccordionTheme.defaults.hashCode),
    );
    const JustAccordionTheme a = JustAccordionTheme(
      style: JustAccordionStyle(
        headerBackgroundColor: _black,
        contentBackgroundColor: _black,
        borderColor: _black,
        titleColor: _black,
        subtitleColor: _black,
        iconColor: _black,
        headerPadding: EdgeInsetsDirectional.fromSTEB(4, 2, 8, 6),
        contentPadding: EdgeInsets.all(4),
        borderRadius: BorderRadius.all(Radius.circular(4)),
        gap: 2,
      ),
    );
    const JustAccordionTheme b = JustAccordionTheme(
      style: JustAccordionStyle(
        headerBackgroundColor: _white,
        contentBackgroundColor: _white,
        borderColor: _white,
        titleColor: _white,
        subtitleColor: _white,
        iconColor: _white,
        headerPadding: EdgeInsetsDirectional.fromSTEB(12, 10, 16, 14),
        contentPadding: EdgeInsets.all(12),
        borderRadius: BorderRadius.all(Radius.circular(12)),
        gap: 10,
      ),
    );
    final JustAccordionTheme copy = a.copyWith(
      style: const JustAccordionStyle(gap: 6),
    );
    expect(copy, isNot(equals(a)));
    expect(
      a.copyWith(
        style: JustAccordionStyle(
          headerBackgroundColor: a.style!.headerBackgroundColor,
          contentBackgroundColor: a.style!.contentBackgroundColor,
          borderColor: a.style!.borderColor,
          titleColor: a.style!.titleColor,
          subtitleColor: a.style!.subtitleColor,
          iconColor: a.style!.iconColor,
          headerPadding: a.style!.headerPadding,
          contentPadding: a.style!.contentPadding,
          borderRadius: a.style!.borderRadius,
          gap: a.style!.gap,
        ),
      ),
      equals(a),
    );
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    expect(
      JustAccordionTheme.defaults.lerp(b, 0.0),
      equals(JustAccordionTheme.defaults),
    );
    expect(JustAccordionTheme.defaults.lerp(b, 1.0), equals(b));
    final JustAccordionTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.style!.headerBackgroundColor, _midGray);
    expect(
      mid.style!.headerPadding,
      equals(const EdgeInsetsDirectional.fromSTEB(8, 6, 12, 10)),
    );
    expect(mid.style!.contentPadding, equals(const EdgeInsets.all(8)));
    expect(
      mid.style!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(8))),
    );
    expect(mid.style!.gap, 6.0);
  });

  test('JustBottomNavTheme equality, copyWith, and lerp', () {
    expect(JustBottomNavTheme.defaults, equals(JustBottomNavTheme.defaults));
    expect(
      JustBottomNavTheme.defaults.hashCode,
      equals(JustBottomNavTheme.defaults.hashCode),
    );
    const JustBottomNavStyle sA = JustBottomNavStyle(
      height: 50,
      padding: EdgeInsets.all(4),
      backgroundColor: _black,
      borderColor: _black,
      borderRadius: BorderRadius.all(Radius.circular(4)),
      activeColor: _black,
      activeIndicatorColor: _black,
      showActiveIndicator: true,
      inactiveColor: _black,
      textStyle: TextStyle(fontSize: 10),
      iconSize: 16,
      animationDuration: Duration(milliseconds: 100),
      animationCurve: Curves.linear,
    );
    const JustBottomNavStyle sB = JustBottomNavStyle(
      height: 70,
      padding: EdgeInsets.all(12),
      backgroundColor: _white,
      borderColor: _white,
      borderRadius: BorderRadius.all(Radius.circular(16)),
      activeColor: _white,
      activeIndicatorColor: _white,
      showActiveIndicator: false,
      inactiveColor: _white,
      textStyle: TextStyle(fontSize: 18),
      iconSize: 28,
      animationDuration: Duration(milliseconds: 300),
      animationCurve: Curves.easeIn,
    );
    const JustBottomNavTheme a = JustBottomNavTheme(
      fixedStyle: sA,
      shiftingStyle: sA,
      floatingStyle: sA,
    );
    const JustBottomNavTheme b = JustBottomNavTheme(
      fixedStyle: sB,
      shiftingStyle: sB,
      floatingStyle: sB,
    );
    final JustBottomNavTheme copy = a.copyWith(fixedStyle: sB);
    expect(copy, isNot(equals(a)));
    expect(copy.shiftingStyle, isNotNull);
    expect(
      a.copyWith(floatingStyle: sB).lerp(a, 0.0),
      equals(a.copyWith(floatingStyle: sB)),
    );
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustBottomNavTheme mid = a.lerp(b, 0.5);
    expect(mid.fixedStyle!.height, 60.0);
    expect(mid.shiftingStyle!.padding, equals(const EdgeInsets.all(8)));
    _expectColorMid(mid.floatingStyle!.backgroundColor, _midGray);
    expect(
      mid.fixedStyle!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(10))),
    );
    expect(mid.fixedStyle!.textStyle!.fontSize, 14.0);
    expect(mid.fixedStyle!.iconSize, 22.0);
    expect(
      mid.fixedStyle!.animationDuration,
      equals(const Duration(milliseconds: 200)),
    );
    expect(mid.fixedStyle!.showActiveIndicator, isFalse);
    expect(mid.fixedStyle!.animationCurve, Curves.easeIn);
    expect(a.lerp(b, 0.4).fixedStyle!.showActiveIndicator, isTrue);
    expect(a.lerp(b, 0.4).fixedStyle!.animationCurve, Curves.linear);
  });

  test('JustBreadcrumbTheme equality, copyWith, and lerp', () {
    expect(JustBreadcrumbTheme.defaults, equals(JustBreadcrumbTheme.defaults));
    expect(
      JustBreadcrumbTheme.defaults.hashCode,
      equals(JustBreadcrumbTheme.defaults.hashCode),
    );
    const JustBreadcrumbTheme a = JustBreadcrumbTheme(
      style: JustBreadcrumbStyle(
        padding: EdgeInsets.all(4),
        itemPadding: EdgeInsets.symmetric(horizontal: 2),
        textStyle: TextStyle(fontSize: 12),
        activeTextStyle: TextStyle(fontSize: 14),
        color: _black,
        activeColor: _black,
        separatorStyle: TextStyle(fontSize: 10),
      ),
    );
    const JustBreadcrumbTheme b = JustBreadcrumbTheme(
      style: JustBreadcrumbStyle(
        padding: EdgeInsets.all(12),
        itemPadding: EdgeInsets.symmetric(horizontal: 10),
        textStyle: TextStyle(fontSize: 16),
        activeTextStyle: TextStyle(fontSize: 20),
        color: _white,
        activeColor: _white,
        separatorStyle: TextStyle(fontSize: 18),
      ),
    );
    expect(a.copyWith(style: b.style), isNot(equals(a)));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustBreadcrumbTheme mid = a.lerp(b, 0.5);
    expect(mid.style!.padding, equals(const EdgeInsets.all(8)));
    expect(
      mid.style!.itemPadding,
      equals(const EdgeInsets.symmetric(horizontal: 6)),
    );
    expect(mid.style!.textStyle!.fontSize, 14.0);
    expect(mid.style!.activeTextStyle!.fontSize, 17.0);
    expect(mid.style!.separatorStyle!.fontSize, 14.0);
    _expectColorMid(mid.style!.color, _midGray);
    _expectColorMid(mid.style!.activeColor, _midGray);
  });

  test('JustCardTheme equality, copyWith, and lerp', () {
    expect(JustCardTheme.defaults, equals(JustCardTheme.defaults));
    expect(
      JustCardTheme.defaults.hashCode,
      equals(JustCardTheme.defaults.hashCode),
    );
    const List<BoxShadow> shadowsA = <BoxShadow>[
      BoxShadow(color: _black, offset: Offset(0, 2), blurRadius: 4),
    ];
    const List<BoxShadow> shadowsB = <BoxShadow>[
      BoxShadow(color: _white, offset: Offset(4, 6), blurRadius: 12),
    ];
    final JustCardTheme a = JustCardTheme(
      style: JustCardStyle(
        backgroundColor: _black,
        borderColor: _black,
        borderWidth: 1,
        borderRadius: const BorderRadius.all(Radius.circular(4)),
        shadows: List<BoxShadow>.of(shadowsA),
        padding: const EdgeInsets.all(8),
        margin: const EdgeInsets.all(2),
        headerPadding: const EdgeInsets.all(4),
        footerPadding: const EdgeInsets.all(4),
        headerDividerColor: _black,
        footerDividerColor: _black,
        scaleOnPress: 0.96,
      ),
    );
    final JustCardTheme aClone = JustCardTheme(
      style: JustCardStyle(
        backgroundColor: _black,
        borderColor: _black,
        borderWidth: 1,
        borderRadius: const BorderRadius.all(Radius.circular(4)),
        shadows: List<BoxShadow>.of(shadowsA),
        padding: const EdgeInsets.all(8),
        margin: const EdgeInsets.all(2),
        headerPadding: const EdgeInsets.all(4),
        footerPadding: const EdgeInsets.all(4),
        headerDividerColor: _black,
        footerDividerColor: _black,
        scaleOnPress: 0.96,
      ),
    );
    expect(a, equals(aClone));
    expect(a.hashCode, equals(aClone.hashCode));
    const JustCardTheme b = JustCardTheme(
      style: JustCardStyle(
        backgroundColor: _white,
        borderColor: _white,
        borderWidth: 3,
        borderRadius: BorderRadius.all(Radius.circular(12)),
        shadows: shadowsB,
        padding: EdgeInsets.all(16),
        margin: EdgeInsets.all(10),
        headerPadding: EdgeInsets.all(12),
        footerPadding: EdgeInsets.all(12),
        headerDividerColor: _white,
        footerDividerColor: _white,
        scaleOnPress: 1.0,
      ),
    );
    expect(a.copyWith(style: b.style), isNot(equals(a)));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustCardTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.style!.backgroundColor, _midGray);
    expect(mid.style!.borderWidth, 2.0);
    expect(
      mid.style!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(8))),
    );
    expect(mid.style!.padding, equals(const EdgeInsets.all(12)));
    expect(mid.style!.scaleOnPress, closeTo(0.98, 1e-6));
    expect(mid.style!.shadows!.single.offset, equals(const Offset(2, 4)));
    expect(mid.style!.shadows!.single.blurRadius, 8.0);
  });

  test('JustDatePickerTheme equality, copyWith, and lerp', () {
    expect(JustDatePickerTheme.defaults, equals(JustDatePickerTheme.defaults));
    expect(
      JustDatePickerTheme.defaults.hashCode,
      equals(JustDatePickerTheme.defaults.hashCode),
    );
    const JustDatePickerStyle sA = JustDatePickerStyle(
      backgroundColor: _black,
      dayTextColor: _black,
      sundayTextColor: _black,
      selectedDayColor: _black,
      selectedDayTextColor: _black,
      todayBorderColor: _black,
      rangeHighlightColor: _black,
      borderColor: _black,
      borderRadius: BorderRadius.all(Radius.circular(4)),
      padding: EdgeInsets.all(4),
      cellSize: 32,
      elevation: 0,
    );
    const JustDatePickerStyle sB = JustDatePickerStyle(
      backgroundColor: _white,
      dayTextColor: _white,
      sundayTextColor: _white,
      selectedDayColor: _white,
      selectedDayTextColor: _white,
      todayBorderColor: _white,
      rangeHighlightColor: _white,
      borderColor: _white,
      borderRadius: BorderRadius.all(Radius.circular(12)),
      padding: EdgeInsets.all(12),
      cellSize: 44,
      elevation: 8,
    );
    const JustDatePickerTheme a = JustDatePickerTheme(
      inlineStyle: sA,
      modalStyle: sA,
      dropdownStyle: sA,
      enableHaptic: false,
    );
    const JustDatePickerTheme b = JustDatePickerTheme(
      inlineStyle: sB,
      modalStyle: sB,
      dropdownStyle: sB,
      enableHaptic: true,
    );
    final JustDatePickerTheme copy = a.copyWith(enableHaptic: true);
    expect(copy, isNot(equals(a)));
    expect(copy.inlineStyle, equals(sA));
    expect(copy.modalStyle, equals(sA));
    expect(copy.dropdownStyle, equals(sA));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustDatePickerTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.inlineStyle!.backgroundColor, _midGray);
    expect(mid.modalStyle!.cellSize, 38.0);
    expect(mid.dropdownStyle!.elevation, 4.0);
    expect(mid.inlineStyle!.padding, equals(const EdgeInsets.all(8)));
    expect(
      mid.inlineStyle!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(8))),
    );
    expect(mid.enableHaptic, isTrue);
    expect(a.lerp(b, 0.4).enableHaptic, isFalse);
  });

  test('JustDialogTheme equality, copyWith, and lerp', () {
    expect(JustDialogTheme.defaults, equals(JustDialogTheme.defaults));
    expect(
      JustDialogTheme.defaults.hashCode,
      equals(JustDialogTheme.defaults.hashCode),
    );
    final JustDialogStyle sA = JustDialogStyle(
      backgroundColor: _black,
      barrierColor: _black,
      borderColor: _black,
      borderWidth: 1,
      borderRadius: const BorderRadius.all(Radius.circular(4)),
      padding: const EdgeInsets.all(8),
      maxWidth: 300,
      maxHeight: 400,
      shadows: List<BoxShadow>.of(const <BoxShadow>[
        BoxShadow(color: _black, offset: Offset(0, 2), blurRadius: 4),
      ]),
    );
    final JustDialogStyle sB = JustDialogStyle(
      backgroundColor: _white,
      barrierColor: _white,
      borderColor: _white,
      borderWidth: 3,
      borderRadius: const BorderRadius.all(Radius.circular(16)),
      padding: const EdgeInsets.all(24),
      maxWidth: 500,
      maxHeight: 700,
      shadows: List<BoxShadow>.of(const <BoxShadow>[
        BoxShadow(color: _white, offset: Offset(4, 6), blurRadius: 12),
      ]),
    );
    final JustDialogTheme a = JustDialogTheme(
      centerStyle: sA,
      bottomStyle: sA,
      topStyle: sA,
    );
    final JustDialogTheme b = JustDialogTheme(
      centerStyle: sB,
      bottomStyle: sB,
      topStyle: sB,
    );
    final JustDialogTheme copy = a.copyWith(centerStyle: sB);
    expect(copy, isNot(equals(a)));
    expect(copy.bottomStyle, isNotNull);
    expect(copy.topStyle, isNotNull);
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustDialogTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.centerStyle!.backgroundColor, _midGray);
    expect(mid.bottomStyle!.borderWidth, 2.0);
    expect(mid.topStyle!.maxWidth, 400.0);
    expect(mid.topStyle!.maxHeight, 550.0);
    expect(
      mid.centerStyle!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(10))),
    );
    expect(mid.centerStyle!.padding, equals(const EdgeInsets.all(16)));
    expect(mid.centerStyle!.shadows!.single.offset, equals(const Offset(2, 4)));
    expect(mid.centerStyle!.shadows!.single.blurRadius, 8.0);
  });

  test('JustInputTheme equality, copyWith, and lerp', () {
    expect(JustInputTheme.defaults, equals(JustInputTheme.defaults));
    expect(
      JustInputTheme.defaults.hashCode,
      equals(JustInputTheme.defaults.hashCode),
    );
    const JustInputTheme a = JustInputTheme(
      inputStyle: JustInputStyle(
        borderColor: _black,
        focusedBorderColor: _black,
        errorBorderColor: _black,
        backgroundColor: _black,
        borderRadius: BorderRadius.all(Radius.circular(4)),
        contentPadding: EdgeInsetsDirectional.fromSTEB(4, 2, 8, 6),
        textStyle: TextStyle(fontSize: 12),
        labelStyle: TextStyle(fontSize: 10),
        helperStyle: TextStyle(fontSize: 10),
      ),
    );
    const JustInputTheme b = JustInputTheme(
      inputStyle: JustInputStyle(
        borderColor: _white,
        focusedBorderColor: _white,
        errorBorderColor: _white,
        backgroundColor: _white,
        borderRadius: BorderRadius.all(Radius.circular(12)),
        contentPadding: EdgeInsetsDirectional.fromSTEB(12, 10, 16, 14),
        textStyle: TextStyle(fontSize: 18),
        labelStyle: TextStyle(fontSize: 14),
        helperStyle: TextStyle(fontSize: 12),
      ),
    );
    expect(a.copyWith(inputStyle: b.inputStyle), isNot(equals(a)));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustInputTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.inputStyle!.borderColor, _midGray);
    expect(
      mid.inputStyle!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(8))),
    );
    expect(
      mid.inputStyle!.contentPadding,
      equals(const EdgeInsetsDirectional.fromSTEB(8, 6, 12, 10)),
    );
    expect(mid.inputStyle!.textStyle!.fontSize, 15.0);
    expect(mid.inputStyle!.labelStyle!.fontSize, 12.0);
    expect(mid.inputStyle!.helperStyle!.fontSize, 11.0);
  });

  test('JustProgressTheme equality, copyWith, and lerp', () {
    expect(JustProgressTheme.defaults, equals(JustProgressTheme.defaults));
    expect(
      JustProgressTheme.defaults.hashCode,
      equals(JustProgressTheme.defaults.hashCode),
    );
    const JustProgressTheme a = JustProgressTheme(
      style: JustProgressStyle(
        trackColor: _black,
        fillColor: _black,
        labelColor: _black,
        strokeWidth: 2,
        borderRadius: BorderRadius.all(Radius.circular(2)),
      ),
    );
    const JustProgressTheme b = JustProgressTheme(
      style: JustProgressStyle(
        trackColor: _white,
        fillColor: _white,
        labelColor: _white,
        strokeWidth: 6,
        borderRadius: BorderRadius.all(Radius.circular(10)),
      ),
    );
    expect(a.copyWith(style: b.style), isNot(equals(a)));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustProgressTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.style!.trackColor, _midGray);
    _expectColorMid(mid.style!.fillColor, _midGray);
    _expectColorMid(mid.style!.labelColor, _midGray);
    expect(mid.style!.strokeWidth, 4.0);
    expect(
      mid.style!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(6))),
    );
  });

  test('JustRadioTheme equality, copyWith, and lerp', () {
    expect(JustRadioTheme.defaults, equals(JustRadioTheme.defaults));
    expect(
      JustRadioTheme.defaults.hashCode,
      equals(JustRadioTheme.defaults.hashCode),
    );
    const JustRadioTheme a = JustRadioTheme(
      style: JustRadioStyle(
        activeColor: _black,
        borderColor: _black,
        dotColor: _black,
        textStyle: TextStyle(fontSize: 12),
      ),
      enableHaptic: false,
    );
    const JustRadioTheme b = JustRadioTheme(
      style: JustRadioStyle(
        activeColor: _white,
        borderColor: _white,
        dotColor: _white,
        textStyle: TextStyle(fontSize: 16),
      ),
      enableHaptic: true,
    );
    final JustRadioTheme copy = a.copyWith(enableHaptic: true);
    expect(copy, isNot(equals(a)));
    expect(copy.style, equals(a.style));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustRadioTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.style!.activeColor, _midGray);
    _expectColorMid(mid.style!.borderColor, _midGray);
    _expectColorMid(mid.style!.dotColor, _midGray);
    expect(mid.style!.textStyle!.fontSize, 14.0);
    expect(mid.enableHaptic, isTrue);
    expect(a.lerp(b, 0.4).enableHaptic, isFalse);
  });

  test('JustScrollAreaTheme equality, copyWith, and lerp', () {
    expect(JustScrollAreaTheme.defaults, equals(JustScrollAreaTheme.defaults));
    expect(
      JustScrollAreaTheme.defaults.hashCode,
      equals(JustScrollAreaTheme.defaults.hashCode),
    );
    const JustScrollAreaTheme a = JustScrollAreaTheme(
      style: JustScrollAreaStyle(
        fadeColor: _black,
        fadeHeight: 16,
        scrollbarThumbColor: _black,
        scrollbarTrackColor: _black,
        scrollbarThickness: 4,
        scrollbarRadius: Radius.circular(2),
        scrollbarPadding: EdgeInsets.all(2),
        scrollbarMargin: 0,
        thumbVisibility: true,
        trackVisibility: false,
        scrollbarTrackRadius: Radius.circular(1),
        scrollbarCrossAxisMargin: 2,
        focusBorderRadius: BorderRadius.all(Radius.circular(4)),
        smoothScroll: true,
        lerpFactor: 0.1,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.0,
      ),
    );
    const JustScrollAreaTheme b = JustScrollAreaTheme(
      style: JustScrollAreaStyle(
        fadeColor: _white,
        fadeHeight: 32,
        scrollbarThumbColor: _white,
        scrollbarTrackColor: _white,
        scrollbarThickness: 12,
        scrollbarRadius: Radius.circular(10),
        scrollbarPadding: EdgeInsets.all(10),
        scrollbarMargin: 8,
        thumbVisibility: false,
        trackVisibility: true,
        scrollbarTrackRadius: Radius.circular(5),
        scrollbarCrossAxisMargin: 6,
        focusBorderRadius: BorderRadius.all(Radius.circular(12)),
        smoothScroll: false,
        lerpFactor: 0.3,
        wheelMultiplier: 2.0,
        touchMultiplier: 3.0,
      ),
    );
    expect(a.copyWith(style: b.style), isNot(equals(a)));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustScrollAreaTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.style!.fadeColor, _midGray);
    expect(mid.style!.fadeHeight, 24.0);
    expect(mid.style!.scrollbarThickness, 8.0);
    expect(mid.style!.scrollbarRadius, equals(const Radius.circular(6)));
    expect(mid.style!.scrollbarPadding, equals(const EdgeInsets.all(6)));
    expect(mid.style!.scrollbarMargin, 4.0);
    expect(mid.style!.scrollbarTrackRadius, equals(const Radius.circular(3)));
    expect(mid.style!.scrollbarCrossAxisMargin, 4.0);
    expect(
      mid.style!.focusBorderRadius,
      equals(const BorderRadius.all(Radius.circular(8))),
    );
    expect(mid.style!.lerpFactor, closeTo(0.2, 1e-6));
    expect(mid.style!.wheelMultiplier, 1.5);
    expect(mid.style!.touchMultiplier, 2.0);
    expect(mid.style!.thumbVisibility, isFalse);
    expect(mid.style!.trackVisibility, isTrue);
    expect(mid.style!.smoothScroll, isFalse);
    expect(a.lerp(b, 0.4).style!.smoothScroll, isTrue);
  });

  test('JustSelectTheme equality, copyWith, and lerp', () {
    expect(JustSelectTheme.defaults, equals(JustSelectTheme.defaults));
    expect(
      JustSelectTheme.defaults.hashCode,
      equals(JustSelectTheme.defaults.hashCode),
    );
    const JustSelectTheme a = JustSelectTheme(
      style: JustSelectStyle(
        triggerBackgroundColor: _black,
        triggerBorderColor: _black,
        dropdownBackgroundColor: _black,
        optionHoverColor: _black,
        selectedOptionColor: _black,
        textColor: _black,
        placeholderColor: _black,
        borderRadius: BorderRadius.all(Radius.circular(4)),
        dropdownElevation: 2,
      ),
    );
    const JustSelectTheme b = JustSelectTheme(
      style: JustSelectStyle(
        triggerBackgroundColor: _white,
        triggerBorderColor: _white,
        dropdownBackgroundColor: _white,
        optionHoverColor: _white,
        selectedOptionColor: _white,
        textColor: _white,
        placeholderColor: _white,
        borderRadius: BorderRadius.all(Radius.circular(12)),
        dropdownElevation: 10,
      ),
    );
    expect(a.copyWith(style: b.style), isNot(equals(a)));
    expect(a.lerp(null, 0.5), equals(a));
    expect(a.lerp(b, 0.0), equals(a));
    expect(a.lerp(b, 1.0), equals(b));
    final JustSelectTheme mid = a.lerp(b, 0.5);
    _expectColorMid(mid.style!.triggerBackgroundColor, _midGray);
    _expectColorMid(mid.style!.dropdownBackgroundColor, _midGray);
    expect(
      mid.style!.borderRadius,
      equals(const BorderRadius.all(Radius.circular(8))),
    );
    expect(mid.style!.dropdownElevation, 6.0);
  });
}
