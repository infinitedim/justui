import 'dart:math' as math;

import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_table_style.dart';
import 'just_table_theme.dart';
import 'just_table_variants.dart';

/// Data model representing a column definition in the [JustTable].
class JustTableColumn<T> {
  /// The header text displayed at the top of the column.
  final String header;

  /// A builder function to render the cell widget for a given row.
  final Widget Function(T row) cell;

  /// Optional fixed width for the column. If null, the column flexes.
  final double? width;

  /// Whether this column can be sorted by tapping its header.
  final bool sortable;

  /// Alignment of the content within the column. Defaults to [.start].
  final MainAxisAlignment alignment;

  /// Creates a [JustTableColumn].
  const JustTableColumn({
    required this.header,
    required this.cell,
    this.width,
    this.sortable = false,
    this.alignment = .start,
  });
}

/// A premium, customizable data table component built from scratch without Material's [DataTable].
class JustTable<T> extends StatefulWidget {
  /// The column definitions.
  final List<JustTableColumn<T>> columns;

  /// The list of data rows.
  final List<T> rows;

  /// Whether to enable row selection checkboxes.
  final bool selectable;

  /// The set of currently selected row indices.
  final Set<int>? selectedRows;

  /// Callback when the set of selected row indices changes.
  final ValueChanged<Set<int>>? onSelectionChanged;

  /// The index of the column that is currently sorted.
  final int? sortColumnIndex;

  /// Whether the sorted column is in ascending order.
  final bool sortAscending;

  /// Callback when a column header is tapped for sorting.
  final ValueChanged<int>? onSort;

  /// Whether the header row remains fixed at the top while scrolling vertically.
  ///
  /// When set to `false`, the header and body scroll together inside an unbounded
  /// `SingleChildScrollView`. Because the scroll view is unbounded, true viewport
  /// virtualization is disabled; `itemExtent: rowHeight` helps calculate total
  /// extent without eager measurement, but setting `stickyHeader: false` should
  /// only be used with small, bounded datasets. For large datasets requiring full
  /// viewport virtualization, use `stickyHeader: true` (the default).
  final bool stickyHeader;

  /// The height of each row. Defaults to 52px.
  ///
  /// This is also supplied as the row list's `itemExtent`, which lets Flutter
  /// compute the list's total scroll extent arithmetically instead of eagerly
  /// building every row to measure it. This keeps row building lazy -- even
  /// for large [rows] datasets -- regardless of [stickyHeader].
  final double rowHeight;

  /// The visual variant.
  final JustTableVariant variant;

  /// Per-instance style overrides.
  final JustTableStyle? style;

  /// Widget displayed in the center of the table when [rows] is empty.
  final Widget? emptyState;

  /// Creates a [JustTable] component.
  const JustTable({
    super.key,
    required this.columns,
    required this.rows,
    this.selectable = false,
    this.selectedRows,
    this.onSelectionChanged,
    this.sortColumnIndex,
    this.sortAscending = true,
    this.onSort,
    this.stickyHeader = true,
    this.rowHeight = 52.0,
    this.variant = JustTableVariant.default_,
    this.style,
    this.emptyState,
  });

  @override
  State<JustTable<T>> createState() => _JustTableState<T>();
}

class _JustTableState<T> extends State<JustTable<T>> {
  late Set<int> _internalSelectedRows;

  @override
  void initState() {
    super.initState();
    _internalSelectedRows = Set<int>.from(widget.selectedRows ?? <dynamic>{});
  }

  @override
  void didUpdateWidget(covariant JustTable<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.selectedRows != null) {
      _internalSelectedRows = Set<int>.from(widget.selectedRows!);
    } else if (oldWidget.selectedRows != null) {
      _internalSelectedRows = <int>{};
    }
  }

  int _selectedCountInRange() {
    int count = 0;
    for (final int idx in _internalSelectedRows) {
      if (idx >= 0 && idx < widget.rows.length) {
        count++;
      }
    }
    return count;
  }

  void _toggleSelectAll() {
    if (widget.onSelectionChanged == null) return;

    final Set<int> newSelection = <int>{};
    if (_selectedCountInRange() != widget.rows.length) {
      for (int i = 0; i < widget.rows.length; i++) {
        newSelection.add(i);
      }
    }

    if (widget.selectedRows == null) {
      setState(() {
        _internalSelectedRows = newSelection;
      });
    }
    widget.onSelectionChanged!(newSelection);
  }

  void _toggleRow(int index) {
    if (widget.onSelectionChanged == null) return;

    final Set<int> newSelection = Set<int>.from(_internalSelectedRows);
    if (newSelection.contains(index)) {
      newSelection.remove(index);
    } else {
      newSelection.add(index);
    }

    if (widget.selectedRows == null) {
      setState(() {
        _internalSelectedRows = newSelection;
      });
    }
    widget.onSelectionChanged!(newSelection);
  }

  @override
  Widget build(BuildContext context) {
    final JustTableTheme? tableTheme = context
        .justThemeExtension<JustTableTheme>();
    final JustTableStyle? themeStyle = tableTheme?.style;

    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    // Resolve Styles
    final Color headerBg =
        widget.style?.headerBackgroundColor ??
        themeStyle?.headerBackgroundColor ??
        colors.sunken;

    final Color headerText =
        widget.style?.headerTextColor ??
        themeStyle?.headerTextColor ??
        colors.textSecondary;

    final Color rowBg =
        widget.style?.rowBackgroundColor ??
        themeStyle?.rowBackgroundColor ??
        colors.surface;

    final Color alternateRowBg =
        widget.style?.alternateRowBackgroundColor ??
        themeStyle?.alternateRowBackgroundColor ??
        colors.sunken;

    final Color borderColor =
        widget.style?.borderColor ??
        themeStyle?.borderColor ??
        presetTokens.resolveContainerBorderColor(colors);

    final Color hoverBg =
        widget.style?.hoverColor ?? themeStyle?.hoverColor ?? colors.hoverFill;

    final Color selectedBg =
        widget.style?.selectedRowColor ??
        themeStyle?.selectedRowColor ??
        colors.hoverFill;

    final double cellPadding =
        widget.style?.horizontalPadding ??
        themeStyle?.horizontalPadding ??
        spacing.md;

    final TextStyle headerTextStyle =
        widget.style?.headerTextStyle ??
        themeStyle?.headerTextStyle ??
        typography.bodyMd.copyWith(fontWeight: .w600, color: headerText);

    final TextStyle cellTextStyle =
        widget.style?.cellTextStyle ??
        themeStyle?.cellTextStyle ??
        typography.bodySm.copyWith(color: colors.textPrimary);

    final BorderRadius finalRadius = presetTokens.resolveBorderRadius(radius);
    final double dividerThickness = presetTokens.resolveSeparatorThickness(1.0);
    final bool isRtl = Directionality.of(context) == .rtl;
    final double textScale =
        MediaQuery.textScalerOf(context).scale(14.0) / 14.0;
    final double effectiveScale = math.max(1.0, textScale);
    final double effectiveHeaderHeight = 44.0 * effectiveScale;
    final double effectiveRowHeight = widget.rowHeight * effectiveScale;

    // Outer Container Border
    final BoxDecoration tableDecoration = BoxDecoration(
      border: .all(color: borderColor, width: presetTokens.borderWidth),
      borderRadius: finalRadius,
    );

    // Build Column Widgets
    Widget buildCell(
      Widget content,
      double? width,
      MainAxisAlignment alignment, {
      bool isHeader = false,
      double? horizontalPaddingOverride,
    }) {
      final Widget cellChild = Container(
        height: isHeader ? effectiveHeaderHeight : effectiveRowHeight,
        padding: .symmetric(
          horizontal: horizontalPaddingOverride ?? cellPadding,
        ),
        alignment: alignment == .start
            ? AlignmentDirectional.centerStart
            : (alignment == .end ? AlignmentDirectional.centerEnd : .center),
        child: content,
      );

      if (width != null) {
        return SizedBox(width: width, child: cellChild);
      } else {
        return Expanded(child: cellChild);
      }
    }

    // Header Row
    final List<Widget> headerCells = <Widget>[];

    // Optional Checkbox Column
    if (widget.selectable) {
      final int validSelected = _selectedCountInRange();
      final bool? headerCheckboxValue =
          widget.rows.isEmpty || validSelected == 0
          ? false
          : (validSelected == widget.rows.length ? true : null);
      headerCells.add(
        buildCell(
          _CustomCheckbox(
            value: headerCheckboxValue,
            onChanged: (_) => _toggleSelectAll(),
            presetTokens: presetTokens,
            colors: colors,
            semanticLabel: 'Select all',
          ),
          48.0,
          .center,
          isHeader: true,
          horizontalPaddingOverride: 0.0,
        ),
      );
    }

    for (int i = 0; i < widget.columns.length; i++) {
      final JustTableColumn<T> col = widget.columns[i];
      final bool isSorted = widget.sortColumnIndex == i;

      final Widget headerInner = Row(
        mainAxisSize: .min,
        children: <Widget>[
          Flexible(
            child: Text(
              col.header,
              style: headerTextStyle,
              overflow: .ellipsis,
            ),
          ),
          if (col.sortable) ...<Widget>[
            SizedBox(width: spacing.xs),
            Icon(
              isSorted
                  ? (widget.sortAscending
                        ? Icons.arrow_drop_up
                        : Icons.arrow_drop_down)
                  : Icons.unfold_more,
              size: 16,
              color: isSorted ? headerText : colors.textTertiary,
            ),
          ],
        ],
      );

      Widget headerContent = headerInner;
      if (col.sortable && widget.onSort != null) {
        final String sortState = isSorted
            ? (widget.sortAscending ? 'ascending' : 'descending')
            : 'not sorted';
        headerContent = Semantics(
          button: true,
          label: '${col.header}, $sortState',
          excludeSemantics: true,
          child: JustPressable(
            onTap: () => widget.onSort!(i),
            builder: (BuildContext context, JustInteractionState state) =>
                FocusIndicator(
                  isFocused: state.isFocusVisible,
                  borderRadius: finalRadius,
                  drawInside: true,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(
                      minWidth: 24.0,
                      minHeight: 24.0,
                    ),
                    child: Center(
                      widthFactor: 1.0,
                      heightFactor: 1.0,
                      child: headerInner,
                    ),
                  ),
                ),
          ),
        );
      }

      headerCells.add(
        buildCell(headerContent, col.width, col.alignment, isHeader: true),
      );
    }

    final Widget headerRow = Container(
      color: headerBg,
      child: Row(children: headerCells),
    );

    Widget buildBodyList({
      required bool shrinkWrap,
      required ScrollPhysics physics,
    }) {
      return ListView.builder(
        shrinkWrap: shrinkWrap,
        itemExtent: effectiveRowHeight,
        physics: physics,
        itemCount: widget.rows.length,
        itemBuilder: (BuildContext context, int rowIndex) {
          final T rowData = widget.rows[rowIndex];
          final bool isSelected = _internalSelectedRows.contains(rowIndex);
          final bool isAlternate =
              widget.variant == JustTableVariant.striped && rowIndex.isOdd;

          final List<Widget> rowCells = <Widget>[];

          // Optional Checkbox Cell (visual only: row JustPressable handles
          // interaction and focus so selectable rows have a single Tab stop).
          if (widget.selectable) {
            rowCells.add(
              buildCell(
                _CustomCheckbox(
                  value: isSelected,
                  onChanged: (_) => _toggleRow(rowIndex),
                  presetTokens: presetTokens,
                  colors: colors,
                  interactive: false,
                ),
                48.0,
                .center,
                horizontalPaddingOverride: 0.0,
              ),
            );
          }

          // Render Cells
          for (int i = 0; i < widget.columns.length; i++) {
            final JustTableColumn<T> col = widget.columns[i];
            rowCells.add(
              buildCell(
                DefaultTextStyle.merge(
                  style: isSelected
                      ? cellTextStyle.copyWith(fontWeight: .w600)
                      : cellTextStyle,
                  child: col.cell(rowData),
                ),
                col.width,
                col.alignment,
              ),
            );
          }

          final Color currentBg = isSelected
              ? selectedBg
              : (isAlternate ? alternateRowBg : rowBg);

          final BorderSide selectedBar =
              presetTokens.shadowOffset != Offset.zero && isSelected
              ? BorderSide(
                  color: colors.inverse,
                  width: presetTokens.emphasizedBorderWidth,
                )
              : .none;

          Widget rowSurface(bool isHovered) => Container(
            decoration: BoxDecoration(
              color: isHovered && !isSelected ? hoverBg : currentBg,
              border: Border(
                bottom: BorderSide(
                  color: colors.borderSubtle,
                  width: dividerThickness,
                ),
                left: isRtl ? .none : selectedBar,
                right: isRtl ? selectedBar : .none,
              ),
            ),
            child: Row(children: rowCells),
          );

          final Widget rowWidget = widget.selectable
              ? JustPressable(
                  onTap: () => _toggleRow(rowIndex),
                  builder: (BuildContext context, JustInteractionState state) =>
                      FocusIndicator(
                        isFocused: state.isFocusVisible,
                        borderRadius: .zero,
                        drawInside: true,
                        child: rowSurface(state.isHovered),
                      ),
                )
              : _TableHoverRow(builder: rowSurface);

          return Semantics(
            selected: widget.selectable ? isSelected : null,
            label: widget.selectable ? 'Select row ${rowIndex + 1}' : null,
            child: rowWidget,
          );
        },
      );
    }

    // Empty state body
    final Widget emptyBody =
        widget.emptyState ??
        Container(
          height: 150,
          alignment: .center,
          child: Text(
            'No data available',
            style: typography.bodyMd.copyWith(color: colors.textSecondary),
          ),
        );

    // Support horizontal scrolling if table is wider than viewport, and fill
    // wider parents cleanly.
    return Semantics(
      container: true,
      label:
          'Data table with ${widget.columns.length} columns and ${widget.rows.length} rows',
      child: Container(
        decoration: tableDecoration,
        clipBehavior: .antiAlias,
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints constraints) {
            final bool hasBoundedHeight = constraints.maxHeight.isFinite;
            final Widget tableContent;

            if (widget.stickyHeader) {
              final Widget bodySection = widget.rows.isEmpty
                  ? Flexible(child: SingleChildScrollView(child: emptyBody))
                  : (hasBoundedHeight
                        ? Flexible(
                            child: buildBodyList(
                              shrinkWrap: false,
                              physics: const ClampingScrollPhysics(),
                            ),
                          )
                        : buildBodyList(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                          ));
              tableContent = Column(
                mainAxisSize: .min,
                crossAxisAlignment: .stretch,
                children: <Widget>[
                  headerRow,
                  Container(
                    height: dividerThickness,
                    color: colors.borderSubtle,
                  ),
                  bodySection,
                ],
              );
            } else {
              tableContent = SingleChildScrollView(
                child: Column(
                  mainAxisSize: .min,
                  crossAxisAlignment: .stretch,
                  children: <Widget>[
                    headerRow,
                    Container(
                      height: dividerThickness,
                      color: colors.borderSubtle,
                    ),
                    widget.rows.isEmpty
                        ? emptyBody
                        : buildBodyList(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                          ),
                  ],
                ),
              );
            }

            final double estimatedWidth = _estimateTableWidth(
              widget.columns,
              widget.selectable,
            );
            final bool hasFlexColumn = widget.columns.any(
              (JustTableColumn<T> col) => col.width == null,
            );
            final double tableWidth =
                hasFlexColumn && constraints.maxWidth.isFinite
                ? math.max(constraints.maxWidth, estimatedWidth)
                : estimatedWidth;

            return SingleChildScrollView(
              scrollDirection: .horizontal,
              child: SizedBox(width: tableWidth, child: tableContent),
            );
          },
        ),
      ),
    );
  }

  double _estimateTableWidth(
    List<JustTableColumn<T>> columns,
    bool selectable,
  ) {
    double totalWidth = selectable ? 48.0 : 0.0;

    for (final JustTableColumn<T> col in columns) {
      if (col.width != null) {
        totalWidth += col.width!;
      } else {
        totalWidth += 120.0; // Estimate minimum flex column width
      }
    }

    return totalWidth;
  }
}

/// Keeps read-only rows hoverable without creating a keyboard focus stop.
class const _TableHoverRow({
  required final Widget Function(bool isHovered) builder,
}) extends StatefulWidget {
  @override
  State<_TableHoverRow> createState() => _TableHoverRowState();
}

class _TableHoverRowState extends State<_TableHoverRow> {
  bool _isHovered = false;

  @override
  Widget build(BuildContext context) {
    return MouseRegion(
      onEnter: (_) => setState(() => _isHovered = true),
      onExit: (_) => setState(() => _isHovered = false),
      child: widget.builder(_isHovered),
    );
  }
}

/// A lightweight checkbox for selecting table rows.
class const _CustomCheckbox({
  required final bool? value,
  required final ValueChanged<bool?> onChanged,
  required final JustPresetTokens presetTokens,
  required final JustColorScheme colors,
  final String? semanticLabel,
  final bool interactive = true,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final BorderRadius radius = presetTokens.resolveBorderRadius(
      context.justRadius,
    );
    final bool isMixed = value == null;
    final bool isFilled = value == true || isMixed;
    final double borderWidth = presetTokens.containerBorderWidth;
    const double boxSize = 20.0;
    final double iconSize = math.min(
      14.0,
      math.max(10.0, boxSize - 2.0 * borderWidth),
    );

    final Widget box = Container(
      width: boxSize,
      height: boxSize,
      decoration: BoxDecoration(
        color: isFilled ? colors.inverse : colors.surface,
        border: .all(
          color: isFilled
              ? colors.inverse
              : presetTokens.resolveControlBorderColor(colors),
          width: borderWidth,
        ),
        borderRadius: radius,
      ),
      alignment: .center,
      child: isFilled
          ? Icon(
              isMixed ? Icons.remove : Icons.check,
              size: iconSize,
              color: colors.onInverse,
            )
          : null,
    );

    if (!interactive) {
      return ExcludeSemantics(child: box);
    }

    return Semantics(
      checked: value == true,
      mixed: isMixed,
      label: semanticLabel,
      child: JustPressable(
        onTap: () => onChanged(value != true),
        builder: (BuildContext context, JustInteractionState state) {
          return ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 24.0, minHeight: 24.0),
            child: Center(
              widthFactor: 1.0,
              heightFactor: 1.0,
              child: FocusIndicator(
                isFocused: state.isFocusVisible,
                borderRadius: radius,
                child: box,
              ),
            ),
          );
        },
      ),
    );
  }
}
