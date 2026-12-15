import 'dart:convert';
import 'dart:io';

import '../generate_checksums.dart' as generator;

void main() {
  final Directory project = Directory.systemTemp.createTempSync(
    'justui-identical-preset-',
  );

  try {
    final File defaultFile = File(
      '${project.path}/registry/components/example/default/just_example.dart',
    );
    final File neoFile = File(
      '${project.path}/registry/components/example/neobrutalism/just_example.dart',
    );
    defaultFile.createSync(recursive: true);
    neoFile.createSync(recursive: true);
    defaultFile.writeAsStringSync('class Example {}\n');
    neoFile.writeAsStringSync('class Example {}\n');

    final List<dynamic> components = <dynamic>[
      <String, dynamic>{
        'name': 'example',
        'internal': true,
        'files': <String, dynamic>{
          'default': <dynamic>[
            <String, String>{
              'name': 'just_example.dart',
              'path': 'components/example/default/just_example.dart',
            },
          ],
          'neobrutalism': <dynamic>[
            <String, String>{
              'name': 'just_example.dart',
              'path': 'components/example/neobrutalism/just_example.dart',
            },
          ],
        },
      },
    ];

    final File indexFile = File('${project.path}/registry/index.json');
    indexFile.writeAsStringSync(
      jsonEncode(<String, dynamic>{
        'version': '0.0.0',
        'components': components,
      }),
    );
    final File script = File('${project.path}/tools/generate_checksums.dart');
    script.createSync(recursive: true);
    File('tools/generate_checksums.dart').copySync(script.path);
    final String packageConfig =
        '${Directory.current.path}/.dart_tool/package_config.json';
    final ProcessResult run = Process.runSync(
      Platform.resolvedExecutable,
      <String>['--packages=$packageConfig', script.path, '--dry-run'],
      workingDirectory: project.path,
    );
    if (run.exitCode == 0 ||
        !(run.stderr as String).contains('just_example.dart')) {
      throw StateError('The generator must reject the identical preset file.');
    }

    final List<String> identical = generator.findIdenticalPresetFiles(
      components: components,
      projectRoot: project.path,
    );
    if (identical.length != 1 ||
        !identical.single.contains('just_example.dart')) {
      throw StateError('Expected the identical preset file to be rejected.');
    }

    neoFile.writeAsStringSync('class DifferentExample {}\n');
    final List<String> distinct = generator.findIdenticalPresetFiles(
      components: components,
      projectRoot: project.path,
    );
    if (distinct.isNotEmpty) {
      throw StateError('Distinct preset files must be accepted: $distinct');
    }

    stdout.writeln('Identical preset guard passed.');
  } finally {
    project.deleteSync(recursive: true);
  }
}
