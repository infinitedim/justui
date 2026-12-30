import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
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
      _controller.removeListener(_handleTextChanged);
      if (oldWidget.controller == null) {
        _controller.dispose();
      }
      _controller = widget.controller ?? TextEditingController();
      _controller.addListener(_handleTextChanged);
      _isFilled.value = _controller.text.isNotEmpty;
    }
    if (widget.focusNode != oldWidget.focusNode) {
      _focusNode.removeListener(_handleFocusChanged);
      if (oldWidget.focusNode == null) {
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

  void _handleIncrement() => _stepNumber(1.0);

  void _handleDecrement() => _stepNumber(-1.0);

  void _stepNumber(double delta) {
    if (!widget.enabled || widget.readOnly) return;
    final double? parsed = double.tryParse(_controller.text.trim());
    final double base = (parsed != null && parsed.isFinite) ? parsed : 0.0;
    final double updated = base + delta;
    if (!updated.isFinite) return;
    final String formatted = updated.abs() < 1e15 && updated % 1 == 0
        ? updated.toInt().toString()
        : updated.toString();
    TextEditingValue nextValue = TextEditingValue(
      text: formatted,
      selection: .collapsed(offset: formatted.length),
    );
    final List<TextInputFormatter>? formatters = widget.inputFormatters;
    if (formatters != null) {
      final TextEditingValue oldValue = _controller.value;
      for (final TextInputFormatter formatter in formatters) {
        nextValue = formatter.formatEditUpdate(oldValue, nextValue);
      }
    }
    final int? maxLength = widget.maxLength;
    if (maxLength != null && nextValue.text.length > maxLength) {
      return;
    }
    if (nextValue.text == _controller.text) return;
    _controller.value = nextValue;
    widget.onChanged?.call(nextValue.text);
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
    final JustMotionProfile animations = context.justMotion;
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
                      finalRadius,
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
                        alignment: AlignmentDirectional.centerStart,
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
                        duration: presetTokens.resolveFocusTransitionDuration(
                          animations,
                        ),
                        curve: animations.defaultCurve,
                        alignment: AlignmentDirectional.centerStart,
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
        padding: EdgeInsetsDirectional.only(end: spacing.sm),
        child: Icon(
          widget.prefixIcon,
          size: iconSize,
          color: colors.textSecondary,
        ),
      );
    } else if (widget.prefix != null) {
      leadingWidget = Padding(
        padding: EdgeInsetsDirectional.only(end: spacing.sm),
        child: widget.prefix,
      );
    } else if (widget.variant == .search) {
      leadingWidget = Padding(
        padding: EdgeInsetsDirectional.only(end: spacing.sm),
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
    BorderRadius borderRadius,
  ) {
    Widget? trailingWidget;
    if (widget.variant == .password) {
      trailingWidget = ValueListenableBuilder<bool>(
        valueListenable: _isPasswordObscured,
        builder: (BuildContext context, bool obscured, _) {
          return Padding(
            padding: EdgeInsetsDirectional.only(start: spacing.xs),
            child: _InputActionButton(
              icon: obscured
                  ? Icons.visibility_off_rounded
                  : Icons.visibility_rounded,
              iconSize: iconSize,
              iconColor: widget.enabled
                  ? colors.textSecondary
                  : colors.textDisabled,
              semanticLabel: obscured ? 'Show password' : 'Hide password',
              enabled: widget.enabled,
              borderRadius: borderRadius,
              onPressed: () {
                _isPasswordObscured.value = !obscured;
              },
            ),
          );
        },
      );
    } else if (widget.variant == .number) {
      final bool stepperEnabled = widget.enabled && !widget.readOnly;
      trailingWidget = Padding(
        padding: EdgeInsetsDirectional.only(start: spacing.xs),
        child: Row(
          mainAxisSize: .min,
          children: <Widget>[
            _InputActionButton(
              icon: Icons.remove_rounded,
              iconSize: iconSize,
              iconColor: stepperEnabled
                  ? colors.textSecondary
                  : colors.textDisabled,
              semanticLabel: 'Decrease value',
              enabled: stepperEnabled,
              borderRadius: borderRadius,
              onPressed: _handleDecrement,
            ),
            _InputActionButton(
              icon: Icons.add_rounded,
              iconSize: iconSize,
              iconColor: stepperEnabled
                  ? colors.textSecondary
                  : colors.textDisabled,
              semanticLabel: 'Increase value',
              enabled: stepperEnabled,
              borderRadius: borderRadius,
              onPressed: _handleIncrement,
            ),
          ],
        ),
      );
    } else if (widget.showClearButton) {
      trailingWidget = ValueListenableBuilder<bool>(
        valueListenable: _isFilled,
        builder: (BuildContext context, bool filled, _) {
          if (!filled) {
            if (widget.suffixIcon != null) {
              return Padding(
                padding: EdgeInsetsDirectional.only(start: spacing.sm),
                child: Icon(
                  widget.suffixIcon,
                  size: iconSize,
                  color: colors.textSecondary,
                ),
              );
            } else if (widget.suffix != null) {
              return Padding(
                padding: EdgeInsetsDirectional.only(start: spacing.sm),
                child: widget.suffix,
              );
            }
            return const SizedBox.shrink();
          }
          return Padding(
            padding: EdgeInsetsDirectional.only(start: spacing.xs),
            child: _InputActionButton(
              icon: Icons.close_rounded,
              iconSize: iconSize,
              iconColor: widget.enabled
                  ? colors.textSecondary
                  : colors.textDisabled,
              semanticLabel: 'Clear input',
              enabled: widget.enabled,
              borderRadius: borderRadius,
              onPressed: () {
                _controller.clear();
                widget.onChanged?.call('');
              },
            ),
          );
        },
      );
    } else if (widget.suffixIcon != null) {
      trailingWidget = Padding(
        padding: EdgeInsetsDirectional.only(start: spacing.sm),
        child: Icon(
          widget.suffixIcon,
          size: iconSize,
          color: colors.textSecondary,
        ),
      );
    } else if (widget.suffix != null) {
      trailingWidget = Padding(
        padding: EdgeInsetsDirectional.only(start: spacing.sm),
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

/// Focusable suffix action button used inside [JustInput] for password
/// visibility toggle, number steppers, and clear actions.
class const _InputActionButton({
  required final IconData icon,
  required final double iconSize,
  required final Color iconColor,
  required final String semanticLabel,
  required final bool enabled,
  required final BorderRadius borderRadius,
  required final VoidCallback onPressed,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      enabled: enabled,
      label: semanticLabel,
      excludeSemantics: true,
      child: JustPressable(
        enabled: enabled,
        onTap: enabled ? onPressed : null,
        builder: (BuildContext context, JustInteractionState state) {
          return FocusIndicator(
            isFocused: state.isFocusVisible,
            borderRadius: borderRadius,
            drawInside: true,
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                minWidth: 28.0,
                minHeight: 28.0,
              ),
              child: Center(
                widthFactor: 1.0,
                heightFactor: 1.0,
                child: Icon(icon, size: iconSize, color: iconColor),
              ),
            ),
          );
        },
      ),
    );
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
class const _InputHelperRow({
  required final String? errorText,
  required final String? successText,
  required final String? helper,
  required final int? maxLength,
  required final TextEditingController controller,
  required final TextStyle style,
  required final Color errorColor,
  required final Color successColor,
  required final Color neutralColor,
  required final double gap,
}) extends StatelessWidget {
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
                  child: errorText != null
                      ? Semantics(
                          liveRegion: true,
                          child: Text(
                            message,
                            style: style.copyWith(color: messageColor),
                          ),
                        )
                      : Text(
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
            padding: EdgeInsetsDirectional.only(start: gap),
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
class const _OtpInputRow({
  required final int length,
  required final bool enabled,
  required final bool autofocus,
  required final JustInputSize size,
  final JustInputStyle? style,
  final String? errorText,
  final String? successText,
  final ValueChanged<String>? onChanged,
  required final TextEditingController controller,
}) extends StatefulWidget {
  @override
  State<_OtpInputRow> createState() => _OtpInputRowState();
}

class _OtpInputRowState extends State<_OtpInputRow> {
  late List<TextEditingController> _controllers;
  late List<FocusNode> _focusNodes;

  /// Intermediate focus nodes used solely to intercept backspace key events
  /// ahead of each segment's [JustInput]. Created once per segment (not
  /// per-build) so they can be properly disposed alongside [_focusNodes].
  late List<FocusNode> _keyInterceptFocusNodes;

  int get _safeLength => widget.length < 0 ? 0 : widget.length;

  @override
  void initState() {
    super.initState();
    _controllers = .generate(_safeLength, (_) => TextEditingController());
    _focusNodes = .generate(_safeLength, (_) => FocusNode());
    _keyInterceptFocusNodes = .generate(
      _safeLength,
      (_) => FocusNode(skipTraversal: true),
    );
    _syncFromController();
  }

  @override
  void didUpdateWidget(covariant _OtpInputRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    final int nextLength = _safeLength;
    if (nextLength != _controllers.length) {
      if (nextLength > _controllers.length) {
        final int addCount = nextLength - _controllers.length;
        _controllers.addAll(
          .generate(addCount, (_) => TextEditingController()),
        );
        _focusNodes.addAll(.generate(addCount, (_) => FocusNode()));
        _keyInterceptFocusNodes.addAll(
          .generate(addCount, (_) => FocusNode(skipTraversal: true)),
        );
      } else {
        for (int i = nextLength; i < _controllers.length; i++) {
          _controllers[i].dispose();
          _focusNodes[i].dispose();
          _keyInterceptFocusNodes[i].dispose();
        }
        _controllers.removeRange(nextLength, _controllers.length);
        _focusNodes.removeRange(nextLength, _focusNodes.length);
        _keyInterceptFocusNodes.removeRange(
          nextLength,
          _keyInterceptFocusNodes.length,
        );
      }
      _syncFromController();
    } else if (widget.controller != oldWidget.controller) {
      _syncFromController();
    }
  }

  void _syncFromController() {
    final String text = widget.controller.text;
    for (int i = 0; i < _controllers.length; i++) {
      _controllers[i].text = i < text.length ? text[i] : '';
    }
  }

  @override
  void dispose() {
    for (final TextEditingController c in _controllers) {
      c.dispose();
    }
    for (final FocusNode f in _focusNodes) {
      f.dispose();
    }
    for (final FocusNode f in _keyInterceptFocusNodes) {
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
    if (_focusNodes.isEmpty) return;
    final String cleanText = text.replaceAll(RegExp(r'\D'), ''); // Numbers only
    int fillIndex = startIndex;
    for (int i = 0; i < cleanText.length; i++) {
      if (fillIndex < _controllers.length) {
        _controllers[fillIndex].text = cleanText[i];
        fillIndex++;
      }
    }
    _updateValue();
    final int targetFocus = fillIndex < _focusNodes.length
        ? fillIndex
        : _focusNodes.length - 1;
    _focusNodes[targetFocus].requestFocus();
  }

  JustInputStyle? _resolveDigitStyle(
    BuildContext context,
    JustColorScheme colors,
  ) {
    if (widget.errorText == null) return widget.style;
    final JustInputStyle? themeStyle = context
        .justThemeExtension<JustInputTheme>()
        ?.inputStyle;
    final Color errorColor =
        widget.style?.errorBorderColor ??
        themeStyle?.errorBorderColor ??
        colors.error;
    return JustInputStyle(
      borderColor: errorColor,
      focusedBorderColor: errorColor,
      errorBorderColor: errorColor,
      backgroundColor: widget.style?.backgroundColor,
      borderRadius: widget.style?.borderRadius,
      contentPadding: widget.style?.contentPadding,
      textStyle: widget.style?.textStyle,
      labelStyle: widget.style?.labelStyle,
      helperStyle: widget.style?.helperStyle,
    );
  }

  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme spacing = context.justSpacing;
    final JustColorScheme colors = context.justColors;
    final JustInputStyle? digitStyle = _resolveDigitStyle(context, colors);
    final int count = _controllers.length;

    return Column(
      crossAxisAlignment: .start,
      mainAxisSize: .min,
      children: <Widget>[
        Row(
          mainAxisAlignment: .spaceBetween,
          children: <Widget>[
            for (int i = 0; i < count; i++) ...<Widget>[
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
                      style: digitStyle,
                      onChanged: (String val) {
                        if (val.length > 1) {
                          // Handle Paste
                          _handlePaste(val, i);
                          return;
                        }

                        _updateValue();

                        if (val.isNotEmpty && i < count - 1) {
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
          widget.errorText != null
              ? Semantics(
                  liveRegion: true,
                  child: Text(
                    widget.errorText!,
                    style: typographyThemeFallback(context)
                        .copyWith(color: colors.error),
                  ),
                )
              : Text(
                  widget.successText!,
                  style: typographyThemeFallback(context)
                      .copyWith(color: colors.textPrimary),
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
  /// External controller bound to the field, if supplied.
  final TextEditingController? controller;

  /// Creates a [JustFormInput] validator field.
  JustFormInput({
    super.key,
    super.validator,
    String? initialValue,
    super.onSaved,
    super.enabled = true,
    // Forward params to JustInput
    String? label,
    String? hint,
    String? helper,
    this.controller,
    FocusNode? focusNode,
    JustInputSize size = .md,
    JustInputStyle? style,
    JustInputVariant variant = .text,
  }) : super(
         initialValue: controller != null ? controller.text : initialValue,
         builder: (FormFieldState<String> field) {
           final _JustFormInputFieldState state =
               field as _JustFormInputFieldState;
           void handleChanged(String val) {
             if (field.value != val) {
               field.didChange(val);
             }
           }

           return _buildFormVariantInput(
             variant: variant,
             label: label,
             hint: hint,
             helper: helper,
             errorText: field.errorText,
             controller: state._effectiveController,
             focusNode: focusNode,
             enabled: field.widget.enabled,
             onChanged: handleChanged,
             size: size,
             style: style,
           );
         },
       );

  @override
  FormFieldState<String> createState() => _JustFormInputFieldState();
}

class _JustFormInputFieldState extends FormFieldState<String> {
  TextEditingController? _localController;

  JustFormInput get _formWidget => widget as JustFormInput;

  TextEditingController get _effectiveController =>
      _formWidget.controller ?? _localController!;

  @override
  void initState() {
    super.initState();
    if (_formWidget.controller == null) {
      _localController = TextEditingController(text: widget.initialValue ?? '');
    } else {
      _formWidget.controller!.addListener(_handleControllerChanged);
    }
  }

  @override
  void didUpdateWidget(covariant JustFormInput oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_formWidget.controller != oldWidget.controller) {
      oldWidget.controller?.removeListener(_handleControllerChanged);
      _formWidget.controller?.addListener(_handleControllerChanged);

      if (oldWidget.controller != null && _formWidget.controller == null) {
        _localController = TextEditingController(
          text: oldWidget.controller!.text,
        );
      }
      if (_formWidget.controller != null) {
        setValue(_formWidget.controller!.text);
        if (oldWidget.controller == null) {
          _localController?.dispose();
          _localController = null;
        }
      }
    }
  }

  @override
  void reset() {
    _effectiveController.text = widget.initialValue ?? '';
    super.reset();
  }

  @override
  void dispose() {
    _formWidget.controller?.removeListener(_handleControllerChanged);
    _localController?.dispose();
    super.dispose();
  }

  void _handleControllerChanged() {
    final String text = _effectiveController.text;
    if (text != value) {
      didChange(text);
    }
  }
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
