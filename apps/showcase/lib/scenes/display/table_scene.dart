// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/table/just_table.dart';
import 'package:just_ui_core/src/components/table/just_table_variants.dart';

import '../../theme/ink_paper_theme.dart';
import '../playground_props.dart';
import '../scene.dart';

const List<List<String>> _allRows = <List<String>>[
  <String>['button', 'lib/widgets/button'],
  <String>['card', 'lib/widgets/card'],
  <String>['dialog', 'lib/widgets/dialog'],
  <String>['input', 'lib/widgets/input'],
  <String>['table', 'lib/widgets/table'],
];

const TextStyle _mono = TextStyle(
  fontFamily: InkPaperTheme.monoFontFamily,
  fontSize: 12,
);

/// Part 28, table: two columns, two rows of part folders, like `KitPart`
/// `table` (`max-w-62.5`).
///
/// Preserves the exact catalog demo when `scene.props` is empty. Otherwise
/// renders an interactive table with validated playground props.
Widget tableScene(BuildContext context, SceneContext scene) {
  if (scene.props.isEmpty) {
    return ExcludeFocus(
      child: JustTable<List<String>>(
        stickyHeader: false,
        rowHeight: 34,
        variant: .minimal,
        columns: <JustTableColumn<List<String>>>[
          JustTableColumn<List<String>>(
            header: scene.strings.text('part'),
            width: 80,
            cell: (List<String> row) => Text(row[0], style: _mono),
          ),
          JustTableColumn<List<String>>(
            header: scene.strings.text('folder'),
            width: 170,
            cell: (List<String> row) => Text(row[1], style: _mono),
          ),
        ],
        rows: const <List<String>>[
          <String>['button', 'lib/widgets/button'],
          <String>['card', 'lib/widgets/card'],
        ],
      ),
    );
  }
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final JustTableVariant variant = props.choice<JustTableVariant>(
    'variant',
    JustTableVariant.values,
    .minimal,
  );
  final int count = props.integer('count', 2, min: 1, max: _allRows.length);
  final bool selectable = props.flag('selectable');
  final bool sortable = props.flag('sortable');
  final bool stickyHeader = props.flag('stickyHeader');
  final Widget table = _PlaygroundTable(
    variant: variant,
    count: count,
    selectable: selectable,
    sortable: sortable,
    stickyHeader: stickyHeader,
    partHeader: scene.strings.text('part'),
    folderHeader: scene.strings.text('folder'),
  );
  return ConstrainedBox(
    constraints: BoxConstraints(
      maxWidth: 280,
      maxHeight: stickyHeader ? 168 : 280,
    ),
    child: selectable || sortable ? table : ExcludeFocus(child: table),
  );
}

class const _PlaygroundTable({
  required final JustTableVariant variant,
  required final int count,
  required final bool selectable,
  required final bool sortable,
  required final bool stickyHeader,
  required final String partHeader,
  required final String folderHeader,
}) extends StatefulWidget {
  @override
  State<_PlaygroundTable> createState() => _PlaygroundTableState();
}

class _PlaygroundTableState extends State<_PlaygroundTable> {
  Set<int> _selected = <int>{};
  int? _sortColumnIndex;
  bool _sortAscending = true;

  @override
  void didUpdateWidget(covariant _PlaygroundTable oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.count < oldWidget.count) {
      _selected = _selected.where((int i) => i < widget.count).toSet();
    }
  }

  void _handleSort(int columnIndex) {
    setState(() {
      if (_sortColumnIndex == columnIndex) {
        _sortAscending = !_sortAscending;
      } else {
        _sortColumnIndex = columnIndex;
        _sortAscending = true;
      }
    });
  }

  List<List<String>> _visibleRows() {
    final List<List<String>> rows = List<List<String>>.from(
      _allRows.take(widget.count),
    );
    final int? col = _sortColumnIndex;
    if (widget.sortable && col != null) {
      rows.sort((List<String> a, List<String> b) {
        final int cmp = a[col].compareTo(b[col]);
        return _sortAscending ? cmp : -cmp;
      });
    }
    return rows;
  }

  @override
  Widget build(BuildContext context) {
    return JustTable<List<String>>(
      variant: widget.variant,
      stickyHeader: widget.stickyHeader,
      rowHeight: 34,
      selectable: widget.selectable,
      selectedRows: widget.selectable ? _selected : null,
      onSelectionChanged: widget.selectable
          ? (Set<int> next) => setState(() => _selected = next)
          : null,
      sortColumnIndex: widget.sortable ? _sortColumnIndex : null,
      sortAscending: _sortAscending,
      onSort: widget.sortable ? _handleSort : null,
      columns: <JustTableColumn<List<String>>>[
        JustTableColumn<List<String>>(
          header: widget.partHeader,
          width: 96,
          sortable: widget.sortable,
          cell: (List<String> row) => Text(row[0], style: _mono),
        ),
        JustTableColumn<List<String>>(
          header: widget.folderHeader,
          width: 168,
          sortable: widget.sortable,
          cell: (List<String> row) => Text(row[1], style: _mono),
        ),
      ],
      rows: _visibleRows(),
    );
  }
}
