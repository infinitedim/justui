// justui-meta: registry=d0261ac951ad142de546482f2f35b5d18206515844fa352e49cb47ca8176a267 local=60aa076574a5cb51faf76fa6d069adc5fae74cfad3f7c582966373999a21d0f4
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import '../shared/just_focus_indicator.dart';
import '../shared/just_pressable.dart';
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
    }
  }

  void _toggleSelectAll() {
    if (widget.onSelectionChanged == null) return;

    final Set<int> newSelection = Set<int>.from(_internalSelectedRows);
    if (newSelection.length == widget.rows.length) {
      newSelection.clear();
    } else {
      newSelection.clear();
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

    final BorderRadius defaultBorderRadius = presetTokens.resolveBorderRadius(
      radius,
    );
    final BorderRadius finalRadius = defaultBorderRadius;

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
    }) {
      final Widget cellChild = Container(
        height: isHeader ? 44.0 : widget.rowHeight,
        padding: .symmetric(horizontal: cellPadding),
        alignment: alignment == .start
            ? .centerLeft
            : (alignment == .end ? .centerRight : .center),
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
      final bool isAllSelected =
          widget.rows.isNotEmpty &&
          _internalSelectedRows.length == widget.rows.length;
      headerCells.add(
        buildCell(
          _CustomCheckbox(
            value: isAllSelected,
            onChanged: (_) => _toggleSelectAll(),
            presetTokens: presetTokens,
            colors: colors,
          ),
          48.0,
          .center,
          isHeader: true,
        ),
      );
    }

    for (int i = 0; i < widget.columns.length; i++) {
      final JustTableColumn<T> col = widget.columns[i];
      final bool isSorted = widget.sortColumnIndex == i;

      Widget headerContent = Row(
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

      if (col.sortable && widget.onSort != null) {
        headerContent = GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => widget.onSort!(i),
          child: headerContent,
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

    // Body Rows
    Widget bodyContent;

    if (widget.rows.isEmpty) {
      bodyContent =
          widget.emptyState ??
          Container(
            height: 150,
            alignment: .center,
            child: Text(
              'No data available',
              style: typography.bodyMd.copyWith(color: colors.textSecondary),
            ),
          );
    } else {
      bodyContent = ListView.builder(
        shrinkWrap: true,
        // Every row is built at a fixed widget.rowHeight (see buildCell
        // above), so itemExtent lets the sliver layout compute the list's
        // total scroll extent as `itemCount * rowHeight` without needing to
        // build every row first. Without this, a shrink-wrapped list nested
        // in an unbounded ancestor (the stickyHeader: false path below) has
        // no other way to size itself and must eagerly build every row,
        // which can freeze the UI thread for large datasets.
        itemExtent: widget.rowHeight,
        physics: widget.stickyHeader
            ? const ClampingScrollPhysics()
            : const NeverScrollableScrollPhysics(),
        itemCount: widget.rows.length,
        itemBuilder: (BuildContext context, int rowIndex) {
          final T rowData = widget.rows[rowIndex];
          final bool isSelected = _internalSelectedRows.contains(rowIndex);
          final bool isAlternate =
              widget.variant == JustTableVariant.striped && rowIndex.isOdd;

          final List<Widget> rowCells = <Widget>[];

          // Optional Checkbox Cell
          if (widget.selectable) {
            rowCells.add(
              buildCell(
                _CustomCheckbox(
                  value: isSelected,
                  onChanged: (_) => _toggleRow(rowIndex),
                  presetTokens: presetTokens,
                  colors: colors,
                ),
                48.0,
                .center,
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

          Widget rowSurface(bool isHovered) => Container(
            decoration: BoxDecoration(
              color: isHovered && !isSelected ? hoverBg : currentBg,
              border: Border(
                bottom: BorderSide(color: colors.borderSubtle),
                left: presetTokens.shadowOffset != Offset.zero && isSelected
                    ? BorderSide(
                        color: colors.inverse,
                        width: presetTokens.emphasizedBorderWidth,
                      )
                    : .none,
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
            child: rowWidget,
          );
        },
      );
    }

    Widget tableContent;

    if (widget.stickyHeader) {
      tableContent = Column(
        mainAxisSize: .min,
        crossAxisAlignment: .stretch,
        children: <Widget>[
          headerRow,
          Container(height: 1.0, color: colors.borderSubtle),
          Flexible(child: SingleChildScrollView(child: bodyContent)),
        ],
      );
    } else {
      tableContent = SingleChildScrollView(
        child: Column(
          mainAxisSize: .min,
          crossAxisAlignment: .stretch,
          children: <Widget>[
            headerRow,
            Container(height: 1.0, color: colors.borderSubtle),
            bodyContent,
          ],
        ),
      );
    }

    // Support horizontal scrolling if table is wider than the viewport
    return Semantics(
      container: true,
      label:
          'Data table with ${widget.columns.length} columns and ${widget.rows.length} rows',
      child: Container(
        decoration: tableDecoration,
        clipBehavior: .antiAlias,
        child: SingleChildScrollView(
          scrollDirection: .horizontal,
          child: SizedBox(
            // Estimate total table width
            width: _estimateTableWidth(widget.columns, widget.selectable),
            child: tableContent,
          ),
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
class _TableHoverRow extends StatefulWidget {
  final Widget Function(bool isHovered) builder;

  const _TableHoverRow({required this.builder});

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
class _CustomCheckbox extends StatelessWidget {
  final bool value;
  final ValueChanged<bool?> onChanged;
  final JustPresetTokens presetTokens;
  final JustColorScheme colors;

  const _CustomCheckbox({
    required this.value,
    required this.onChanged,
    required this.presetTokens,
    required this.colors,
  });

  @override
  Widget build(BuildContext context) {
    final BorderRadius radius = presetTokens.resolveBorderRadius(
      context.justRadius,
    );
    return Semantics(
      checked: value,
      child: JustPressable(
        onTap: () => onChanged(!value),
        builder: (BuildContext context, JustInteractionState state) {
          final Widget box = Container(
            width: 18,
            height: 18,
            decoration: BoxDecoration(
              color: value ? colors.inverse : colors.surface,
              border: .all(
                color: value
                    ? colors.inverse
                    : presetTokens.resolveControlBorderColor(colors),
                width: presetTokens.containerBorderWidth,
              ),
              borderRadius: radius,
            ),
            alignment: .center,
            child: value
                ? Icon(Icons.check, size: 14, color: colors.onInverse)
                : null,
          );
          return FocusIndicator(
            isFocused: state.isFocusVisible,
            borderRadius: radius,
            child: box,
          );
        },
      ),
    );
  }
}
