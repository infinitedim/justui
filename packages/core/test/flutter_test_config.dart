import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';

/// Use production font metrics in Flutter's test renderer.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();

  const String fontDir = '../tokens/assets/fonts';
  final FontLoader text = FontLoader('PlusJakartaSans');
  for (final String weight in <String>[
    'Regular',
    'Medium',
    'SemiBold',
    'Bold',
  ]) {
    text.addFont(_readFont(File('$fontDir/PlusJakartaSans-$weight.ttf')));
  }
  await text.load();

  // Core does not include a Material font asset in its pubspec. Use the icon
  // font from the same Flutter SDK that supplied flutter_tester.
  final Directory artifacts = File(Platform.resolvedExecutable)
      .parent
      .parent
      .parent;
  await (FontLoader('MaterialIcons')..addFont(
        _readFont(
          File('${artifacts.path}/material_fonts/MaterialIcons-Regular.otf'),
        ),
      ))
      .load();

  await testMain();
}

Future<ByteData> _readFont(File file) async =>
    ByteData.sublistView(await file.readAsBytes());
