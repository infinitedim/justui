import 'dart:js_interop';
import 'dart:ui_web' as ui_web;

import 'package:flutter/widgets.dart' show FocusManager;

import 'bridge_platform.dart';

@JS('window.addEventListener')
external void _addWindowListener(
  String type,
  JSFunction<Function> listener,
  bool useCapture,
);

extension type _KeyboardEvent._(JSObject _) implements JSObject {
  external String get key;
  external bool get ctrlKey;
  external bool get metaKey;
  external bool get altKey;
}

bool _isFocusKey(String key) =>
    key != 'Shift' &&
    key != 'Control' &&
    key != 'Alt' &&
    key != 'Meta' &&
    key != 'CapsLock';

/// The browser implementation: `initialData` in, `onReady(controller)` out.
final BridgePlatform platform = _WebBridgePlatform();

/// The `initialData` the docs bridge passes to `app.addView`.
extension type _InitialData._(JSObject _) implements JSObject {
  external JSAny? get config;
  external JSAny? get onReady;
}

/// The only object the page receives. It exposes one method, so the page
/// can change a view only through the validated config patch.
@JSExport()
class _ViewController {
  _ViewController(this._update);

  final Future<void> Function(Object? patch) _update;

  /// Applies [patch] (validated in Dart) and resolves after the next frame.
  JSPromise<JSAny?> update(JSAny? patch) => _update(patch.dartify()).toJS;
}

class _WebBridgePlatform implements BridgePlatform {
  bool _modalityInstalled = false;

  void _installFocusModality() {
    if (_modalityInstalled) return;
    _modalityInstalled = true;
    // Capture at window level so clicks on DOM semantics nodes also suppress
    // focus rings, and Tab from the host page restores them before arrival.
    _addWindowListener(
      'pointerdown',
      ((JSAny? _) {
        FocusManager.instance.highlightStrategy = .alwaysTouch;
      }).toJS,
      true,
    );
    _addWindowListener(
      'keydown',
      ((JSAny? raw) {
        if (raw == null || !raw.isA<JSObject>()) return;
        final _KeyboardEvent event = raw as _KeyboardEvent;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (_isFocusKey(event.key)) {
          FocusManager.instance.highlightStrategy = .alwaysTraditional;
        }
      }).toJS,
      true,
    );
  }

  _InitialData? _data(int viewId) {
    final JSAny? data = ui_web.views.getInitialData(viewId);
    if (data == null || !data.isA<JSObject>()) return null;
    return data as _InitialData;
  }

  @override
  Object? initialConfig(int viewId) {
    _installFocusModality();
    return _data(viewId)?.config.dartify();
  }

  @override
  void announce(int viewId, Future<void> Function(Object? patch) update) {
    final JSAny? onReady = _data(viewId)?.onReady;
    if (onReady == null || !onReady.isA<JSFunction<Function>>()) return;
    final JSObject controller = createJSInteropWrapper<_ViewController>(
      _ViewController(update),
    );
    (onReady as JSFunction<Function>).callAsFunction(null, controller);
  }
}
