// justui-meta: registry=813cd016d4878e27f0f1016d2df1f7ee9e46a42937e7f35fdba2c55f2ca450e6 local=a22722c5c68f8d1ddf27222dd281df1bd160d1b296734dd5a5238a7538b63c24
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import '../shared/just_focus_indicator.dart';
import 'just_input_style.dart';
import 'just_input_theme.dart';
import 'just_input_variants.dart';

/// A highly customizable, theme-aware text input field supporting multiple variants and states.
class JustInput extends StatefulWidget {
  /// The descriptive label text. Sits inside when idle, floats to top when active.
  final String? label;

  /// Input placeholder placeholder shown when field is empty.
  final String? hint;

  /// A helper caption displayed below the input.
  final String? helper;

  /// Error text. If non-null, puts the input into error state.
  final String? errorText;

  /// Success text. If non-null, puts the input into success state.
  final String? successText;

  /// Controls the text being edited.
  final TextEditingController? controller;

  /// Controls the keyboard focus.
  final FocusNode? focusNode;

  /// Callback when the input value changes.
  final ValueChanged<String>? onChanged;

  /// Callback when user submits input (e.g. presses enter).
  final ValueChanged<String>? onSubmitted;

  /// Callback when user taps the input.
  final VoidCallback? onTap;

  /// A validator function compatible with standard [Form].
  final FormFieldValidator<String>? validator;

  /// Custom prefix widget placed before the text input.
  final Widget? prefix;

  /// Custom suffix widget placed after the text input.
  final Widget? suffix;

  /// Shorthand icon data for prefix.
  final IconData? prefixIcon;

  /// Shorthand icon data for suffix.
  final IconData? suffixIcon;

  /// The maximum number of characters allowed.
  final int? maxLength;

  /// The maximum number of lines. Default is 1.
  final int? maxLines;

  /// The minimum number of lines.
  final int? minLines;

  /// Whether to obscure the input text (e.g. passwords).
  final bool obscureText;

  /// Whether the input is interactive.
  final bool enabled;

  /// Whether the input is read-only.
  final bool readOnly;

  /// Whether to autofocus this field.
  final bool autofocus;

  /// The type of keyboard to display.
  final TextInputType? keyboardType;

  /// The action to display on the keyboard.
  final TextInputAction? textInputAction;

  /// Formatters applied as text is typed.
  final List<TextInputFormatter>? inputFormatters;

  /// The visual size classification.
  final JustInputSize size;

  /// Per-instance style overrides.
  final JustInputStyle? style;

  /// The variant format.
  final JustInputVariant variant;

  /// The length of code for OTP input (applicable only when variant is otp).
  final int? otpLength;

  /// Whether to display a clear button when the input is filled.
  final bool showClearButton;

  /// Default constructor for [JustInput].
  const JustInput({
    super.key,
    this.label,
    this.hint,
    this.helper,
    this.errorText,
    this.successText,
    this.controller,
    this.focusNode,
    this.onChanged,
    this.onSubmitted,
    this.onTap,
    this.validator,
    this.prefix,
    this.suffix,
    this.prefixIcon,
    this.suffixIcon,
    this.maxLength,
    this.maxLines = 1,
    this.minLines,
    this.obscureText = false,
    this.enabled = true,
    this.readOnly = false,
    this.autofocus = false,
    this.keyboardType,
    this.textInputAction,
    this.inputFormatters,
    this.size = .md,
    this.style,
    this.showClearButton = false,
  }) : variant = .text,
       otpLength = null;

  /// Named constructor for password inputs. Includes visibility eye toggle.
  const JustInput.password({
    super.key,
    this.label,
    this.hint,
    this.helper,
    this.errorText,
    this.successText,
    this.controller,
    this.focusNode,
    this.onChanged,
    this.onSubmitted,
    this.onTap,
    this.validator,
    this.prefix,
    this.prefixIcon,
    this.maxLength,
    this.enabled = true,
    this.readOnly = false,
    this.autofocus = false,
    this.textInputAction,
    this.size = .md,
    this.style,
    this.showClearButton = false,
  }) : variant = .password,
       maxLines = 1,
       minLines = null,
       obscureText = true,
       suffix = null,
       suffixIcon = null,
       keyboardType = .visiblePassword,
       inputFormatters = null,
       otpLength = null;

  /// Named constructor for search inputs. Includes search icon and clear button.
  ///
  /// By default, [showClearButton] is set to `true` specifically for this variant,
  /// matching the standard user experience convention for search fields.
  const JustInput.search({
    super.key,
    this.label,
    this.hint = 'Search...',
    this.helper,
    this.errorText,
    this.successText,
    this.controller,
    this.focusNode,
    this.onChanged,
    this.onSubmitted,
    this.onTap,
    this.validator,
    this.suffix,
    this.suffixIcon,
    this.maxLength,
    this.enabled = true,
    this.readOnly = false,
    this.autofocus = false,
    this.textInputAction = .search,
    this.size = .md,
    this.style,
    this.showClearButton = true,
  }) : variant = .search,
       maxLines = 1,
       minLines = null,
       obscureText = false,
       prefix = null,
       prefixIcon = null,
       keyboardType = .text,
       inputFormatters = null,
       otpLength = null;

  /// Named constructor for numeric inputs. Includes stepper buttons (+/-).
  const JustInput.number({
    super.key,
    this.label,
    this.hint,
    this.helper,
    this.errorText,
    this.successText,
    this.controller,
    this.focusNode,
    this.onChanged,
    this.onSubmitted,
    this.onTap,
    this.validator,
    this.prefix,
    this.suffix,
    this.prefixIcon,
    this.suffixIcon,
    this.maxLength,
    this.enabled = true,
    this.readOnly = false,
    this.autofocus = false,
    this.textInputAction,
    this.size = .md,
    this.style,
    this.showClearButton = false,
  }) : variant = .number,
       maxLines = 1,
       minLines = null,
       obscureText = false,
       keyboardType = const .numberWithOptions(decimal: true, signed: true),
       inputFormatters = null,
       otpLength = null;

  /// Named constructor for multi-line textareas. Auto-expands up to [maxLines] (default: 5) and scrolls afterwards.
  const JustInput.textarea({
    super.key,
    this.label,
    this.hint,
    this.helper,
    this.errorText,
    this.successText,
    this.controller,
    this.focusNode,
    this.onChanged,
    this.onSubmitted,
    this.onTap,
    this.validator,
    this.prefix,
    this.suffix,
    this.prefixIcon,
    this.suffixIcon,
    this.maxLength,
    this.maxLines = 5,
    this.minLines = 3,
    this.enabled = true,
    this.readOnly = false,
    this.autofocus = false,
    this.textInputAction,
    this.size = .md,
    this.style,
    this.showClearButton = false,
  }) : variant = .textarea,
       obscureText = false,
       keyboardType = .multiline,
       inputFormatters = null,
       otpLength = null;

  /// Named constructor for segmented OTP inputs. Auto-advances focus and supports paste distribution.
  const JustInput.otp({
    super.key,
    required int length,
    this.errorText,
    this.successText,
    this.controller,
    this.focusNode,
    this.onChanged,
    this.enabled = true,
    this.autofocus = false,
    this.size = .md,
    this.style,
  }) : variant = .otp,
       otpLength = length,
       label = null,
       hint = null,
       helper = null,
       onSubmitted = null,
       onTap = null,
       validator = null,
       prefix = null,
       suffix = null,
       prefixIcon = null,
       suffixIcon = null,
       maxLength = 1,
       maxLines = 1,
       minLines = null,
       obscureText = false,
       readOnly = false,
       keyboardType = .number,
       inputFormatters = null,
       textInputAction = null,
       showClearButton = false;

  @override
  State<JustInput> createState() => _JustInputState();
}

class _JustInputState extends State<JustInput> {
  late TextEditingController _controller;
  late FocusNode _focusNode;

  final ValueNotifier<bool> _isFocused = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isFilled = ValueNotifier<bool>(false);

  // Password visibility state
  final ValueNotifier<bool> _isPasswordObscured = ValueNotifier<bool>(true);

  @override
  void initState() {
    super.initState();
    _controller = widget.controller ?? TextEditingController();
    _focusNode = widget.focusNode ?? FocusNode();

    _focusNode.addListener(_handleFocusChanged);
    _controller.addListener(_handleTextChanged);

    _isFilled.value = _controller.text.isNotEmpty;
  }

  @override
  void didUpdateWidget(covariant JustInput oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller != oldWidget.controller) {
      oldWidget.controller?.removeListener(_handleTextChanged);
      if (widget.controller == null) {
        _controller.dispose();
      }
      _controller = widget.controller ?? TextEditingController();
      _controller.addListener(_handleTextChanged);
      _isFilled.value = _controller.text.isNotEmpty;
    }
    if (widget.focusNode != oldWidget.focusNode) {
      oldWidget.focusNode?.removeListener(_handleFocusChanged);
      if (widget.focusNode == null) {
        _focusNode.dispose();
      }
      _focusNode = widget.focusNode ?? FocusNode();
      _focusNode.addListener(_handleFocusChanged);
      _isFocused.value = _focusNode.hasFocus;
    }
  }

  @override
  void dispose() {
    _focusNode.removeListener(_handleFocusChanged);
    _controller.removeListener(_handleTextChanged);

    if (widget.controller == null) {
      _controller.dispose();
    }
    if (widget.focusNode == null) {
      _focusNode.dispose();
    }

    _isFocused.dispose();
    _isFilled.dispose();
    _isPasswordObscured.dispose();
    super.dispose();
  }

  void _handleFocusChanged() {
    _isFocused.value = _focusNode.hasFocus;
  }

  void _handleTextChanged() {
    _isFilled.value = _controller.text.isNotEmpty;
  }

  void _handleIncrement() {
    if (!widget.enabled || widget.readOnly) return;
    final double val = .tryParse(_controller.text) ?? 0.0;
    final double updated = val + 1.0;
    // Format appropriately
    _controller.text = updated % 1 == 0
        ? updated.toInt().toString()
        : updated.toString();
    widget.onChanged?.call(_controller.text);
  }

  void _handleDecrement() {
    if (!widget.enabled || widget.readOnly) return;
    final double val = .tryParse(_controller.text) ?? 0.0;
    final double updated = val - 1.0;
    _controller.text = updated % 1 == 0
        ? updated.toInt().toString()
        : updated.toString();
    widget.onChanged?.call(_controller.text);
  }

  @override
  Widget build(BuildContext context) {
    if (widget.variant == .otp) {
      return _OtpInputRow(
        length: widget.otpLength ?? 6,
        enabled: widget.enabled,
        autofocus: widget.autofocus,
        size: widget.size,
        style: widget.style,
        errorText: widget.errorText,
        successText: widget.successText,
        onChanged: widget.onChanged,
        controller: _controller,
      );
    }

    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justAnimations;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    final bool isMultiline = widget.maxLines != null && widget.maxLines! > 1;
    final (
      double fieldHeight,
      double fontSize,
      double iconSize,
      double paddingV,
    ) = _inputSizeMetrics(
      widget.size,
      isMultiline,
      spacing,
    );
    final double paddingH = spacing.md; // 12px
    final BorderRadius defaultRadius = presetTokens.resolveBorderRadius(radius);
    final JustInputStyle? themeStyle = context
        .justThemeExtension<JustInputTheme>()
        ?.inputStyle;

    // Custom styles
    final Color finalBg =
        widget.style?.backgroundColor ??
        themeStyle?.backgroundColor ??
        (!widget.enabled || widget.readOnly ? colors.sunken : colors.surface);
    final BorderRadius finalRadius =
        widget.style?.borderRadius ?? themeStyle?.borderRadius ?? defaultRadius;
    final TextStyle finalTextStyle =
        widget.style?.textStyle ??
        themeStyle?.textStyle ??
        typography.bodyMd.copyWith(
          fontSize: fontSize,
          color: widget.enabled ? colors.textPrimary : colors.textDisabled,
        );
    final TextStyle finalLabelStyle =
        widget.style?.labelStyle ??
        themeStyle?.labelStyle ??
        typography.bodySm.copyWith(color: colors.textSecondary);
    final TextStyle finalHelperStyle =
        widget.style?.helperStyle ??
        themeStyle?.helperStyle ??
        typography.caption.copyWith(color: colors.textSecondary);
    final EdgeInsetsGeometry finalPadding =
        widget.style?.contentPadding ??
        themeStyle?.contentPadding ??
        .symmetric(horizontal: paddingH, vertical: paddingV);

    // Resolve state colors
    final Color defaultBorder = presetTokens.resolveControlBorderColor(colors);
    final Color errorBorder = colors.error;
    final Color successColor = colors.textPrimary;

    // Accessibility targets
    final bool needsMinTargetSize =
        fieldHeight < 48.0 && (widget.maxLines == null || widget.maxLines == 1);

    final bool hasSubElements =
        widget.errorText != null ||
        widget.successText != null ||
        widget.helper != null;
    final bool hasCounter = widget.maxLength != null;

    // Error announcement
    if (widget.errorText != null) {
      // ignore: deprecated_member_use
      SemanticsService.announce(widget.errorText!, .ltr);
    }

    return Semantics(
      label: widget.label,
      hint: widget.hint,
      readOnly: widget.readOnly,
      enabled: widget.enabled,
      child: ValueListenableBuilder<bool>(
        valueListenable: _isFocused,
        builder: (BuildContext context, bool isFocused, _) {
          return Column(
            crossAxisAlignment: .start,
            mainAxisSize: .min,
            children: <Widget>[
              if (widget.label != null) ...<Widget>[
                Padding(
                  padding: .only(bottom: spacing.xs),
                  child: Text(
                    widget.label!,
                    style: finalLabelStyle.copyWith(
                      fontSize: fontSize - 1,
                      fontWeight: .w500,
                      color: widget.errorText != null
                          ? errorBorder
                          : finalLabelStyle.color,
                    ),
                  ),
                ),
              ],
              ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: needsMinTargetSize ? 48.0 : fieldHeight,
                ),
                child: ValueListenableBuilder<bool>(
                  valueListenable: _isFilled,
                  builder: (BuildContext context, bool isFilled, _) {
                    final Color border = _resolveBorderColor(
                      isFocused: isFocused,
                      themeStyle: themeStyle,
                      defaultBorder: defaultBorder,
                      errorBorder: errorBorder,
                    );
                    final Widget? leadingWidget = _buildLeading(
                      colors,
                      spacing,
                      iconSize,
                    );
                    final Widget? trailingWidget = _buildTrailing(
                      colors,
                      spacing,
                      iconSize,
                    );

                    // Compute text area / normal text field constraints
                    Widget textInput;
                    if (widget.variant == .password) {
                      textInput = ValueListenableBuilder<bool>(
                        valueListenable: _isPasswordObscured,
                        builder: (BuildContext context, bool obscured, _) {
                          return _buildNativeTextField(
                            obscured,
                            finalTextStyle,
                          );
                        },
                      );
                    } else {
                      textInput = _buildNativeTextField(
                        widget.obscureText,
                        finalTextStyle,
                      );
                    }

                    final String? hint = widget.hint;
                    if (!isFilled && hint != null) {
                      textInput = Stack(
                        alignment: .centerLeft,
                        children: <Widget>[
                          ExcludeSemantics(
                            child: Text(
                              hint,
                              style: finalTextStyle.copyWith(
                                color: colors.textTertiary,
                              ),
                              overflow: .ellipsis,
                            ),
                          ),
                          textInput,
                        ],
                      );
                    }

                    final Row fieldContent = Row(
                      crossAxisAlignment: isMultiline ? .start : .center,
                      children: <Widget>[
                        ?leadingWidget,
                        Expanded(child: textInput),
                        ?trailingWidget,
                      ],
                    );

                    final double borderWidth = widget.errorText != null
                        ? presetTokens.errorBorderWidth
                        : presetTokens.containerBorderWidth;

                    return FocusIndicator(
                      isFocused: isFocused && widget.enabled,
                      borderRadius: finalRadius,
                      child: AnimatedContainer(
                        duration: presetTokens.focusTransitionDuration,
                        curve: animations.defaultCurve,
                        alignment: .centerLeft,
                        padding: finalPadding,
                        decoration: BoxDecoration(
                          color: finalBg,
                          borderRadius: finalRadius,
                          border: .all(color: border, width: borderWidth),
                          boxShadow: shadows.xs,
                        ),
                        child: fieldContent,
                      ),
                    );
                  },
                ),
              ),
              // Sub-elements (Error, Success, Helper texts & Character Counter)
              if (hasSubElements || hasCounter) ...<Widget>[
                SizedBox(height: spacing.xs),
                _InputHelperRow(
                  errorText: widget.errorText,
                  successText: widget.successText,
                  helper: widget.helper,
                  maxLength: widget.maxLength,
                  controller: _controller,
                  style: finalHelperStyle,
                  errorColor: errorBorder,
                  successColor: successColor,
                  neutralColor: colors.textSecondary,
                  gap: spacing.sm,
                ),
              ],
            ],
          );
        },
      ),
    );
  }

  /// Border color for the current validation and focus state.
  Color _resolveBorderColor({
    required bool isFocused,
    required JustInputStyle? themeStyle,
    required Color defaultBorder,
    required Color errorBorder,
  }) {
    if (widget.errorText != null) {
      return widget.style?.errorBorderColor ??
          themeStyle?.errorBorderColor ??
          errorBorder;
    }
    if (isFocused) {
      return widget.style?.focusedBorderColor ??
          themeStyle?.focusedBorderColor ??
          widget.style?.borderColor ??
          themeStyle?.borderColor ??
          defaultBorder;
    }
    return widget.style?.borderColor ??
        themeStyle?.borderColor ??
        defaultBorder;
  }

  /// Prefix icon/widget, or the implicit search icon for [JustInputVariant.search].
  Widget? _buildLeading(
    JustColorScheme colors,
    JustSpacingScheme spacing,
    double iconSize,
  ) {
    Widget? leadingWidget;
    if (widget.prefixIcon != null) {
      leadingWidget = Padding(
        padding: .only(right: spacing.sm),
        child: Icon(
          widget.prefixIcon,
          size: iconSize,
          color: colors.textSecondary,
        ),
      );
    } else if (widget.prefix != null) {
      leadingWidget = Padding(
        padding: .only(right: spacing.sm),
        child: widget.prefix,
      );
    } else if (widget.variant == .search) {
      leadingWidget = Padding(
        padding: .only(right: spacing.sm),
        child: Icon(
          Icons.search_rounded,
          size: iconSize,
          color: colors.textSecondary,
        ),
      );
    }
    return leadingWidget;
  }

  /// Suffix controls: password toggle, number stepper, clear button or a
  /// custom suffix icon/widget.
  Widget? _buildTrailing(
    JustColorScheme colors,
    JustSpacingScheme spacing,
    double iconSize,
  ) {
    Widget? trailingWidget;
    if (widget.variant == .password) {
      trailingWidget = ValueListenableBuilder<bool>(
        valueListenable: _isPasswordObscured,
        builder: (BuildContext context, bool obscured, _) {
          return GestureDetector(
            onTap: () {
              if (widget.enabled) {
                _isPasswordObscured.value = !obscured;
              }
            },
            child: Padding(
              padding: .only(left: spacing.sm),
              child: Icon(
                obscured
                    ? Icons.visibility_off_rounded
                    : Icons.visibility_rounded,
                size: iconSize,
                color: colors.textSecondary,
              ),
            ),
          );
        },
      );
    } else if (widget.variant == .number) {
      trailingWidget = Row(
        mainAxisSize: .min,
        children: <Widget>[
          GestureDetector(
            onTap: _handleDecrement,
            child: Padding(
              padding: .symmetric(horizontal: spacing.xxs),
              child: Icon(
                Icons.remove_rounded,
                size: iconSize,
                color: colors.textSecondary,
              ),
            ),
          ),
          GestureDetector(
            onTap: _handleIncrement,
            child: Padding(
              padding: .symmetric(horizontal: spacing.xxs),
              child: Icon(
                Icons.add_rounded,
                size: iconSize,
                color: colors.textSecondary,
              ),
            ),
          ),
        ],
      );
    } else if (widget.showClearButton) {
      trailingWidget = ValueListenableBuilder<bool>(
        valueListenable: _isFilled,
        builder: (BuildContext context, bool filled, _) {
          if (!filled) {
            if (widget.suffixIcon != null) {
              return Padding(
                padding: .only(left: spacing.sm),
                child: Icon(
                  widget.suffixIcon,
                  size: iconSize,
                  color: colors.textSecondary,
                ),
              );
            } else if (widget.suffix != null) {
              return Padding(
                padding: .only(left: spacing.sm),
                child: widget.suffix,
              );
            }
            return const SizedBox.shrink();
          }
          return GestureDetector(
            onTap: () {
              if (widget.enabled) {
                _controller.clear();
                widget.onChanged?.call('');
              }
            },
            child: Padding(
              padding: .only(left: spacing.sm),
              child: Icon(
                Icons.close_rounded,
                size: iconSize,
                color: colors.textSecondary,
              ),
            ),
          );
        },
      );
    } else if (widget.suffixIcon != null) {
      trailingWidget = Padding(
        padding: .only(left: spacing.sm),
        child: Icon(
          widget.suffixIcon,
          size: iconSize,
          color: colors.textSecondary,
        ),
      );
    } else if (widget.suffix != null) {
      trailingWidget = Padding(
        padding: .only(left: spacing.sm),
        child: widget.suffix,
      );
    }
    return trailingWidget;
  }

  Widget _buildNativeTextField(bool obscure, TextStyle textStyle) {
    final JustColorScheme colors = context.justColors;
    final Widget field = EditableText(
      controller: _controller,
      focusNode: _focusNode,
      obscureText: obscure,
      obscuringCharacter: '\u2022',
      autofocus: widget.autofocus,
      readOnly: widget.readOnly,
      maxLines: widget.maxLines,
      minLines: widget.minLines,
      keyboardType: widget.keyboardType ?? .text,
      textInputAction: widget.textInputAction,
      style: textStyle,
      cursorColor: colors.textPrimary,
      backgroundCursorColor: colors.borderControl,
      onChanged: widget.onChanged,
      onSubmitted: widget.onSubmitted,
      inputFormatters: widget.inputFormatters,
    );
    return widget.enabled
        ? field
        : ExcludeFocus(child: IgnorePointer(child: field));
  }
}

/// Table-driven field height, font size, icon size and vertical padding for
/// each [JustInputSize]. Multi-line fields get a taller default height.
(double, double, double, double) _inputSizeMetrics(
  JustInputSize size,
  bool isMultiline,
  JustSpacingScheme spacing,
) {
  return switch (size) {
    .sm => (isMultiline ? 80.0 : 36.0, 13.0, 16.0, spacing.xs),
    .md => (isMultiline ? 110.0 : 44.0, 14.0, 18.0, spacing.sm),
    .lg => (isMultiline ? 140.0 : 52.0, 16.0, 20.0, spacing.md),
  };
}

/// Error / success / helper message and optional character counter shown
/// below a [JustInput].
class _InputHelperRow extends StatelessWidget {
  final String? errorText;
  final String? successText;
  final String? helper;
  final int? maxLength;
  final TextEditingController controller;
  final TextStyle style;
  final Color errorColor;
  final Color successColor;
  final Color neutralColor;
  final double gap;

  const _InputHelperRow({
    required this.errorText,
    required this.successText,
    required this.helper,
    required this.maxLength,
    required this.controller,
    required this.style,
    required this.errorColor,
    required this.successColor,
    required this.neutralColor,
    required this.gap,
  });

  @override
  Widget build(BuildContext context) {
    final (String? message, Color messageColor) = switch ((
      errorText,
      successText,
    )) {
      (final String error, _) => (error, errorColor),
      (null, final String success) => (success, successColor),
      _ => (helper, neutralColor),
    };

    return Row(
      mainAxisAlignment: .spaceBetween,
      crossAxisAlignment: .start,
      children: <Widget>[
        if (message != null)
          Expanded(
            child: Row(
              crossAxisAlignment: .start,
              children: <Widget>[
                if (errorText != null || successText != null) ...<Widget>[
                  Icon(
                    errorText != null
                        ? Icons.cancel_outlined
                        : Icons.check_circle_outline,
                    color: messageColor,
                    size: style.fontSize ?? 12.0,
                  ),
                  SizedBox(width: gap),
                ],
                Expanded(
                  child: Text(
                    message,
                    style: style.copyWith(color: messageColor),
                  ),
                ),
              ],
            ),
          )
        else
          const Spacer(),
        if (maxLength != null)
          Padding(
            padding: .only(left: gap),
            child: ValueListenableBuilder<TextEditingValue>(
              valueListenable: controller,
              builder: (BuildContext context, TextEditingValue value, _) {
                return Text(
                  '${value.text.length} / $maxLength',
                  style: style.copyWith(color: neutralColor),
                );
              },
            ),
          ),
      ],
    );
  }
}

/// A segmented OTP input row that automatically shifts focus.
class _OtpInputRow extends StatefulWidget {
  final int length;
  final bool enabled;
  final bool autofocus;
  final JustInputSize size;
  final JustInputStyle? style;
  final String? errorText;
  final String? successText;
  final ValueChanged<String>? onChanged;
  final TextEditingController controller;

  const _OtpInputRow({
    required this.length,
    required this.enabled,
    required this.autofocus,
    required this.size,
    this.style,
    this.errorText,
    this.successText,
    this.onChanged,
    required this.controller,
  });

  @override
  State<_OtpInputRow> createState() => _OtpInputRowState();
}

class _OtpInputRowState extends State<_OtpInputRow> {
  late final List<TextEditingController> _controllers;
  late final List<FocusNode> _focusNodes;

  /// Intermediate focus nodes used solely to intercept backspace key events
  /// ahead of each segment's [JustInput]. Created once per segment (not
  /// per-build) so they can be properly disposed alongside [_focusNodes].
  late final List<FocusNode> _keyInterceptFocusNodes;

  @override
  void initState() {
    super.initState();
    _controllers = .generate(widget.length, (_) => TextEditingController());
    _focusNodes = .generate(widget.length, (_) => FocusNode());
    _keyInterceptFocusNodes = .generate(
      widget.length,
      (_) => FocusNode(skipTraversal: true),
    );

    // Initialize values from controller if pre-populated
    final String initial = widget.controller.text;
    for (int i = 0; i < widget.length; i++) {
      if (i < initial.length) {
        _controllers[i].text = initial[i];
      }
    }
  }

  @override
  void dispose() {
    for (TextEditingController c in _controllers) {
      c.dispose();
    }
    for (FocusNode f in _focusNodes) {
      f.dispose();
    }
    for (FocusNode f in _keyInterceptFocusNodes) {
      f.dispose();
    }
    super.dispose();
  }

  void _updateValue() {
    final String code = _controllers
        .map((TextEditingController c) => c.text)
        .join();
    widget.controller.text = code;
    widget.onChanged?.call(code);
  }

  void _handlePaste(String text, int startIndex) {
    final String cleanText = text.replaceAll(RegExp(r'\D'), ''); // Numbers only
    int fillIndex = startIndex;
    for (int i = 0; i < cleanText.length; i++) {
      if (fillIndex < widget.length) {
        _controllers[fillIndex].text = cleanText[i];
        fillIndex++;
      }
    }
    _updateValue();
    final int targetFocus = fillIndex < widget.length
        ? fillIndex
        : widget.length - 1;
    _focusNodes[targetFocus].requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme spacing = context.justSpacing;
    final JustColorScheme colors = context.justColors;

    return Column(
      crossAxisAlignment: .start,
      mainAxisSize: .min,
      children: <Widget>[
        Row(
          mainAxisAlignment: .spaceBetween,
          children: <Widget>[
            for (int i = 0; i < widget.length; i++) ...<Widget>[
              if (i > 0) SizedBox(width: spacing.sm),
              Expanded(
                child: KeyboardListener(
                  focusNode: _keyInterceptFocusNodes[i], // Intermediate node to intercept backspace keys
                  onKeyEvent: (KeyEvent event) {
                    if (event is KeyDownEvent &&
                        event.logicalKey == LogicalKeyboardKey.backspace) {
                      if (_controllers[i].text.isEmpty && i > 0) {
                        _focusNodes[i - 1].requestFocus();
                        _controllers[i - 1].clear();
                        _updateValue();
                      }
                    }
                  },
                  child: Focus(
                    onKeyEvent: (FocusNode node, KeyEvent event) {
                      return KeyEventResult.ignored;
                    },
                    child: JustInput(
                      controller: _controllers[i],
                      focusNode: _focusNodes[i],
                      enabled: widget.enabled,
                      autofocus: i == 0 && widget.autofocus,
                      maxLength: 1,
                      keyboardType: .number,
                      size: widget.size,
                      style: widget.style,
                      errorText: widget.errorText != null
                          ? ''
                          : null, // Color red but no text label
                      successText: widget.successText != null ? '' : null,
                      onChanged: (String val) {
                        if (val.length > 1) {
                          // Handle Paste
                          _handlePaste(val, i);
                          return;
                        }

                        _updateValue();

                        if (val.isNotEmpty && i < widget.length - 1) {
                          _focusNodes[i + 1].requestFocus();
                        }
                      },
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
        if (widget.errorText != null || widget.successText != null) ...<Widget>[
          SizedBox(height: spacing.xs),
          Text(
            widget.errorText ?? widget.successText!,
            style: typographyThemeFallback(context).copyWith(
              color: widget.errorText != null
                  ? colors.error
                  : colors.textPrimary,
            ),
          ),
        ],
      ],
    );
  }

  TextStyle typographyThemeFallback(BuildContext context) {
    final JustInputStyle? themeStyle = context
        .justThemeExtension<JustInputTheme>()
        ?.inputStyle;
    return widget.style?.helperStyle ??
        themeStyle?.helperStyle ??
        context.justTypo.caption;
  }
}

/// A wrapper for [JustInput] to make it compatible with standard Flutter [Form].
class JustFormInput extends FormField<String> {
  /// Creates a [JustFormInput] validator field.
  JustFormInput({
    super.key,
    super.validator,
    super.initialValue,
    super.onSaved,
    super.enabled = true,
    // Forward params to JustInput
    String? label,
    String? hint,
    String? helper,
    TextEditingController? controller,
    FocusNode? focusNode,
    JustInputSize size = .md,
    JustInputStyle? style,
    JustInputVariant variant = .text,
  }) : super(
         builder: (FormFieldState<String> field) {
           void handleChanged(String val) {
             field.didChange(val);
           }

           return _buildFormVariantInput(
             variant: variant,
             label: label,
             hint: hint,
             helper: helper,
             errorText: field.errorText,
             controller: controller,
             focusNode: focusNode,
             enabled: field.widget.enabled,
             onChanged: handleChanged,
             size: size,
             style: style,
           );
         },
       );
}

Widget _buildFormVariantInput({
  required JustInputVariant variant,
  required String? label,
  required String? hint,
  required String? helper,
  required String? errorText,
  required TextEditingController? controller,
  required FocusNode? focusNode,
  required bool enabled,
  required ValueChanged<String> onChanged,
  required JustInputSize size,
  required JustInputStyle? style,
}) {
  return switch (variant) {
    .otp => JustInput.otp(
      length: 6,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    .number || .textarea => _buildSpecializedFormInput(
      variant: variant,
      label: label,
      hint: hint,
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    .text || .password || .search => _buildTextualFormInput(
      variant: variant,
      label: label,
      hint: hint,
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
  };
}

Widget _buildSpecializedFormInput({
  required JustInputVariant variant,
  required String? label,
  required String? hint,
  required String? helper,
  required String? errorText,
  required TextEditingController? controller,
  required FocusNode? focusNode,
  required bool enabled,
  required ValueChanged<String> onChanged,
  required JustInputSize size,
  required JustInputStyle? style,
}) {
  return switch (variant) {
    .number => JustInput.number(
      label: label,
      hint: hint,
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    .textarea => JustInput.textarea(
      label: label,
      hint: hint,
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    _ => throw ArgumentError.value(
      variant,
      'variant',
      'Expected number/textarea',
    ),
  };
}

Widget _buildTextualFormInput({
  required JustInputVariant variant,
  required String? label,
  required String? hint,
  required String? helper,
  required String? errorText,
  required TextEditingController? controller,
  required FocusNode? focusNode,
  required bool enabled,
  required ValueChanged<String> onChanged,
  required JustInputSize size,
  required JustInputStyle? style,
}) {
  return switch (variant) {
    .password => JustInput.password(
      label: label,
      hint: hint,
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    .search => JustInput.search(
      label: label,
      hint: hint ?? 'Search...',
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    .text => JustInput(
      label: label,
      hint: hint,
      helper: helper,
      errorText: errorText,
      controller: controller,
      focusNode: focusNode,
      enabled: enabled,
      onChanged: onChanged,
      size: size,
      style: style,
    ),
    _ => throw ArgumentError.value(
      variant,
      'variant',
      'Expected text/password/search',
    ),
  };
}
