import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:material_ui/material_ui.dart'
    show DataCell, DataColumn, DataRow, DataTable, Material, Slider, Theme;

import '../theme/ink_paper_theme.dart';
import '../theme/ink_paper_tokens.dart';
import 'just_preview.dart';

/// Inspect generated colors and adjust the neutral tint in the widget previewer.
@JustScenePreview(group: 'Tokens', name: 'Ink and Paper', size: Size(620, 720))
Widget inkPaperTokensPreview() => const _TokenPreview();

class _TokenPreview extends StatefulWidget {
  const _TokenPreview();

  @override
  State<_TokenPreview> createState() => _TokenPreviewState();
}

class _TokenPreviewState extends State<_TokenPreview> {
  double _hue = JustTint.warm.hue;
  double _chroma = JustTint.warm.chroma;

  @override
  Widget build(BuildContext context) {
    final JustThemeData theme = JustThemeData.inkAndPaper(
      brightness: Theme.of(context).brightness,
      preset: context.justPreset,
      tint: JustTint(hue: _hue, chroma: _chroma),
    );
    final JustColorScheme colors = theme.colors;
    final double minimum = <Color>[
      colors.textPrimary,
      colors.textSecondary,
      colors.textTertiary,
    ].map((Color c) => c.contrastRatioWith(colors.canvas)).reduce(math.min);

    return Theme(
      data: theme.toThemeData(),
      child: Material(
        color: colors.canvas,
        child: ListView(
          padding: const .all(16),
          children: <Widget>[
            Text('Hue: ${_hue.toStringAsFixed(0)} degrees'),
            Slider(
              value: _hue,
              max: 359,
              divisions: 359,
              semanticFormatterCallback: (double value) =>
                  'Hue: ${value.round()} degrees',
              onChanged: (double value) => setState(() => _hue = value),
            ),
            Text('Chroma: ${_chroma.toStringAsFixed(4)}'),
            Slider(
              value: _chroma,
              max: 0.010,
              divisions: 100,
              semanticFormatterCallback: (double value) =>
                  'Chroma: ${value.toStringAsFixed(4)}',
              onChanged: (double value) => setState(() => _chroma = value),
            ),
            Text('Lowest text contrast on canvas: ${_ratio(minimum)}'),
            _RoleTable(colors: colors),
          ],
        ),
      ),
    );
  }
}

class _RoleTable extends StatelessWidget {
  const _RoleTable({required this.colors});

  final JustColorScheme colors;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: .horizontal,
    child: DataTable(
      columns: const <DataColumn>[
        DataColumn(label: Text('Role')),
        DataColumn(label: Text('Swatch')),
        DataColumn(label: Text('Hex')),
        DataColumn(label: Text('Contrast on canvas'), numeric: true),
      ],
      rows: inkPaperRoleColors(colors).entries.map(_row).toList(),
    ),
  );

  DataRow _row(MapEntry<String, Color> role) {
    final Color swatch = Color.alphaBlend(role.value, colors.canvas);
    final String argb = role.value.toARGB32().toRadixString(16).padLeft(8, '0');
    final String hex = role.value.a == 1.0
        ? argb.substring(2)
        : '${argb.substring(2)}${argb.substring(0, 2)}';
    return DataRow(
      cells: <DataCell>[
        DataCell(Text(role.key, style: _code)),
        DataCell(
          DecoratedBox(
            decoration: BoxDecoration(
              color: swatch,
              border: .all(color: colors.borderControl),
            ),
            child: const SizedBox(width: 28, height: 20),
          ),
        ),
        DataCell(Text('#$hex', style: _code)),
        DataCell(Text(_ratio(swatch.contrastRatioWith(colors.canvas)))),
      ],
    );
  }
}

const TextStyle _code = TextStyle(
  fontFamily: InkPaperTheme.monoFontFamily,
  fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
);

String _ratio(double value) => '${value.toStringAsFixed(2)}:1';
