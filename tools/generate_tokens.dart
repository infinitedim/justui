import 'dart:io';

import 'tokens/render.dart';
import 'tokens/source.dart';

const String tokenSourcePath =
    'packages/tokens/design/ink_and_paper.tokens.json';

void main(List<String> arguments) {
  final List<String> flags = arguments
      .where((String argument) => argument.startsWith('--'))
      .toList();
  if (flags.length != arguments.length ||
      flags.where((String argument) => argument == '--check').length > 1 ||
      flags.where((String argument) => argument == '--dry-run').length > 1 ||
      flags.where((String argument) => argument.startsWith('--only=')).length >
          1 ||
      flags.any(
        (String argument) =>
            argument != '--check' &&
            argument != '--dry-run' &&
            !argument.startsWith('--only='),
      ) ||
      flags.contains('--check') && flags.contains('--dry-run')) {
    stderr.writeln(
      'Usage: dart run tools/generate_tokens.dart '
      '[--check | --dry-run] [--only=dart|css|ts]',
    );
    exitCode = 2;
    return;
  }
  final Iterable<String> onlyFlags = flags.where(
    (String argument) => argument.startsWith('--only='),
  );
  final String? only = onlyFlags.isEmpty ? null : onlyFlags.single.substring(7);
  if (only != null && !<String>{'dart', 'css', 'ts'}.contains(only)) {
    stderr.writeln('Unknown target: $only');
    exitCode = 2;
    return;
  }
  try {
    final TokenSource source = TokenSource.parse(
      File(tokenSourcePath).readAsStringSync(),
    );
    source.validate();
    final Map<String, String> outputs = <String, String>{
      'packages/tokens/lib/src/colors/brand_palette.dart': renderPalette(
        source,
      ),
      'packages/tokens/lib/src/colors/color_semantic.dart': renderSemantic(
        source,
      ),
      'packages/core/lib/src/theme/ink_paper_roles.g.dart': renderFlutterRoles(
        source,
      ),
      'packages/core/lib/src/theme/ink_paper_parts.g.dart': renderFlutterParts(
        source,
      ),
      'packages/tokens/test/contrast_contract_generated.dart': renderContract(
        source,
      ),
      'apps/docs/src/app/tokens.generated.css': renderCss(source),
      'apps/docs/src/lib/tokens.generated.ts': renderTs(source),
    };
    for (final MapEntry<String, String> entry in outputs.entries) {
      final String target = entry.key.endsWith('.css')
          ? 'css'
          : entry.key.endsWith('.ts')
          ? 'ts'
          : 'dart';
      if (only != null && only != target) continue;
      final File file = File(entry.key);
      final String? current = file.existsSync()
          ? file.readAsStringSync()
          : null;
      if (current == entry.value) continue;
      if (flags.contains('--check')) {
        stderr.writeln('Token output drift: ${entry.key}');
        exitCode = 1;
      } else if (flags.contains('--dry-run')) {
        stdout.writeln('Would update ${entry.key}');
      } else {
        file.parent.createSync(recursive: true);
        file.writeAsStringSync(entry.value);
        stdout.writeln('Updated ${entry.key}');
      }
    }
    if (exitCode == 0) stdout.writeln('Token outputs are current.');
  } on TokenFailure catch (error) {
    stderr.writeln(error);
    exitCode = 1;
  } on FormatException catch (error) {
    stderr.writeln('Invalid token JSON: $error');
    exitCode = 1;
  } on TypeError catch (error) {
    stderr.writeln('Invalid token source shape: $error');
    exitCode = 1;
  } on FileSystemException catch (error) {
    stderr.writeln('Token file error: $error');
    exitCode = 1;
  }
}
