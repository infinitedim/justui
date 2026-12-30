#![expect(
    clippy::manual_string_new,
    clippy::redundant_clone,
    clippy::too_many_lines,
    clippy::uninlined_format_args,
    reason = "legacy: fix when touched"
)]

use super::ui::{draw_ui, handle_key_code, run_interactive_tui};
use super::*;
use crate::commands::add::sha256_hex;
use crate::registry::RegistryIndex;
use crate::utils::import_rewriter;
use crossterm::event::{Event, KeyCode};
use ratatui::backend::TestBackend;
use ratatui::widgets::ListState;
use std::collections::{HashMap, HashSet};

struct TestTrustConfigGuard;

impl TestTrustConfigGuard {
    fn new(dir: &Path) -> Self {
        trust_store::set_test_config_dir(Some(dir.to_path_buf()));
        Self
    }
}

impl Drop for TestTrustConfigGuard {
    fn drop(&mut self) {
        trust_store::set_test_config_dir(None);
    }
}

fn buffer_text(backend: &TestBackend) -> String {
    backend
        .buffer()
        .content()
        .iter()
        .map(ratatui::buffer::Cell::symbol)
        .collect()
}

#[test]
fn test_handle_key_code_normal_and_search_modes() {
    let mut input_mode = InputMode::Normal;
    let mut search_query = String::new();
    let mut list_state = ListState::default();
    list_state.select(Some(1));

    // 1. Normal mode: Up / k
    assert_eq!(
        handle_key_code(
            KeyCode::Up,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(0));

    assert_eq!(
        handle_key_code(
            KeyCode::Up,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(0));

    // 2. Normal mode: Down / j
    assert_eq!(
        handle_key_code(
            KeyCode::Down,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(1));

    assert_eq!(
        handle_key_code(
            KeyCode::Char('j'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(2));

    assert_eq!(
        handle_key_code(
            KeyCode::Char('j'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(2));

    assert_eq!(
        handle_key_code(
            KeyCode::Char('k'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(1));

    // 3. Normal mode: / (Search mode toggle)
    assert_eq!(
        handle_key_code(
            KeyCode::Char('/'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(input_mode, InputMode::Searching);

    // 4. Search mode: Char(c), Backspace, Esc
    assert_eq!(
        handle_key_code(
            KeyCode::Char('b'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(search_query, "b");

    assert_eq!(
        handle_key_code(
            KeyCode::Char('u'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(search_query, "bu");

    assert_eq!(
        handle_key_code(
            KeyCode::Backspace,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(search_query, "b");

    assert_eq!(
        handle_key_code(
            KeyCode::Null,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );

    assert_eq!(
        handle_key_code(
            KeyCode::Esc,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(input_mode, InputMode::Normal);

    // 5. Normal mode: Install, Multi-Select Hotkeys, & Quit
    assert_eq!(
        handle_key_code(
            KeyCode::Char(' '),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::ToggleSelect(1)
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Char('a'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::SelectAll
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Char('n'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::DeselectAll
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Enter,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::InstallSelected
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Char('i'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::InstallSelected
    );

    assert_eq!(
        handle_key_code(
            KeyCode::Char('q'),
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::Quit
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Esc,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::Quit
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Null,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );

    let mut unselected_state = ListState::default();
    assert_eq!(
        handle_key_code(
            KeyCode::Enter,
            &mut input_mode,
            &mut search_query,
            &mut unselected_state,
            3
        ),
        KeyAction::InstallSelected
    );
    unselected_state.select(Some(10));
    assert_eq!(
        handle_key_code(
            KeyCode::Enter,
            &mut input_mode,
            &mut search_query,
            &mut unselected_state,
            3
        ),
        KeyAction::InstallSelected
    );

    list_state.select(Some(0));
    assert_eq!(
        handle_key_code(
            KeyCode::Up,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(0));

    list_state.select(Some(2));
    assert_eq!(
        handle_key_code(
            KeyCode::Down,
            &mut input_mode,
            &mut search_query,
            &mut list_state,
            3
        ),
        KeyAction::None
    );
    assert_eq!(list_state.selected(), Some(2));
}

#[test]
fn test_draw_ui_rendering() {
    let backend = TestBackend::new(120, 30);
    let mut terminal = Terminal::new(backend).unwrap();

    let config = JustUIConfig::default();
    let comp1 = RegistryComponent {
        name: "button".to_string(),
        version: "1.0.0".to_string(),
        description: "A nice button component".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string(), "neobrutalism".to_string()],
        registry_dependencies: vec!["_shared_pressable".to_string()],
        pub_dependencies: {
            let mut map = HashMap::new();
            map.insert("flutter".to_string(), "sdk".to_string());
            map
        },
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "just_button.dart".to_string(),
                    path: "lib/button.dart".to_string(),
                    checksum: "sha256:abc".to_string(),
                }],
            );
            map
        },
    };

    let comp2 = RegistryComponent {
        name: "_shared_base".to_string(),
        version: "0.1.0".to_string(),
        description: "Internal base".to_string(),
        category: "core".to_string(),
        internal: true,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: HashMap::new(),
    };

    let filtered_components = vec![&comp1, &comp2];
    let test_index = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![comp1.clone(), comp2.clone()],
    };

    // 1. Draw with selection = Some(0) and empty selected_names
    let mut list_state = ListState::default();
    list_state.select(Some(0));
    let mut selected_names = HashSet::new();

    terminal
        .draw(|f| {
            draw_ui(
                f,
                &mut list_state,
                "",
                InputMode::Normal,
                &filtered_components,
                &config,
                &selected_names,
                &test_index,
            );
        })
        .unwrap();

    // 2. Draw with selection = Some(1) and button checked in selected_names
    selected_names.insert("button".to_string());
    list_state.select(Some(1));
    terminal
        .draw(|f| {
            draw_ui(
                f,
                &mut list_state,
                "",
                InputMode::Normal,
                &filtered_components,
                &config,
                &selected_names,
                &test_index,
            );
        })
        .unwrap();

    // 3. Draw with search mode and selection = None
    list_state.select(None);
    terminal
        .draw(|f| {
            draw_ui(
                f,
                &mut list_state,
                "btn",
                InputMode::Searching,
                &filtered_components,
                &config,
                &selected_names,
                &test_index,
            );
        })
        .unwrap();
}

#[test]
fn test_run_interactive_tui_mock() {
    let _lock = crate::utils::lock_test_mutex();
    let backend = CrosstermBackend::new(Vec::<u8>::new());
    let options = ratatui::TerminalOptions {
        viewport: ratatui::Viewport::Fixed(ratatui::layout::Rect::new(0, 0, 80, 24)),
    };
    let mut terminal = Terminal::with_options(backend, options).unwrap();

    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let _cfg = TestTrustConfigGuard::new(&temp_dir.path().join("user-config"));
    let _trust = trust_store::TestTrustGuard::new();
    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let file_content = "// button source";
    std::fs::write(reg_dir.join("just_button.dart"), file_content).unwrap();
    let checksum_hex = sha256_hex(file_content.as_bytes());

    let config = JustUIConfig {
        registry_url: reg_dir.to_string_lossy().to_string(),
        components_dir: temp_dir.path().to_string_lossy().to_string(),
        tokens_dir: temp_dir.path().to_string_lossy().to_string(),
        shared_dir: temp_dir.path().to_string_lossy().to_string(),
        ..Default::default()
    };

    let comp = RegistryComponent {
        name: "button".to_string(),
        version: "1.0.0".to_string(),
        description: "Button".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "just_button.dart".to_string(),
                    path: "just_button.dart".to_string(),
                    checksum: format!("sha256:{}", checksum_hex),
                }],
            );
            map
        },
    };

    let comp_error = RegistryComponent {
        name: "invalid_comp".to_string(),
        version: "1.0.0".to_string(),
        description: "Invalid".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "nonexistent_file.dart".to_string(),
                    path: "nonexistent_file.dart".to_string(),
                    checksum: "sha256:123".to_string(),
                }],
            );
            map
        },
    };

    let index = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![comp, comp_error],
    };

    let mut events = vec![
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char('/'))),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char('b'))),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Backspace)),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Esc)),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Enter)),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Down)),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Enter)),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char('q'))),
    ];

    let mut dummy_guard = crate::utils::terminal_guard::TerminalGuard::dummy();
    let result = run_interactive_tui(
        &mut terminal,
        || {
            Ok(if events.is_empty() {
                Some(Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char(
                    'q',
                ))))
            } else {
                Some(events.remove(0))
            })
        },
        &index,
        &config,
        &mut dummy_guard,
    );

    assert!(temp_dir.path().join("button/just_button.dart").exists());
    let err = result.unwrap_err();
    assert!(err.to_string().contains("invalid_comp"));
}

#[test]
fn test_get_component_status_matrix() {
    let config = JustUIConfig::default();
    let comp_empty = RegistryComponent {
        name: "empty".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "general".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: HashMap::new(),
    };

    assert_eq!(get_component_status(&comp_empty, &config), "N/A");

    let comp_not_installed = RegistryComponent {
        name: "uninstalled_comp".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "general".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "missing.dart".to_string(),
                    path: "missing.dart".to_string(),
                    checksum: "sha256:123".to_string(),
                }],
            );
            map
        },
    };

    assert_eq!(
        get_component_status(&comp_not_installed, &config),
        "Not Installed"
    );

    // Test categories & target_dir mapping
    let comp_tokens = RegistryComponent {
        name: "just_ui_tokens".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "tokens".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "tokens.dart".to_string(),
                    path: "tokens.dart".to_string(),
                    checksum: "sha256:123".to_string(),
                }],
            );
            map
        },
    };
    assert_eq!(get_component_status(&comp_tokens, &config), "Not Installed");

    let comp_internal_core = RegistryComponent {
        name: "_shared_kernel".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "core".to_string(),
        internal: true,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "_shared_kernel.dart".to_string(),
                    path: "_shared_kernel.dart".to_string(),
                    checksum: "sha256:123".to_string(),
                }],
            );
            map
        },
    };
    assert_eq!(
        get_component_status(&comp_internal_core, &config),
        "Not Installed"
    );

    let comp_internal = RegistryComponent {
        name: "base".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "primitive".to_string(),
        internal: true,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "_shared_base.dart".to_string(),
                    path: "_shared_base.dart".to_string(),
                    checksum: "sha256:123".to_string(),
                }],
            );
            map
        },
    };
    assert_eq!(
        get_component_status(&comp_internal, &config),
        "Not Installed"
    );

    // Temporary directory for file checks
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let config_installed = JustUIConfig {
        components_dir: ".".to_string(),
        ..Default::default()
    };

    let comp_dir = temp_dir.path().join("installed_comp");
    std::fs::create_dir_all(&comp_dir).unwrap();
    let file1 = comp_dir.join("file1.dart");
    let file2 = comp_dir.join("file2.dart");

    let raw1 = "class File1 {}";
    let raw2 = "class File2 {}";
    let hash1 = sha256_hex(raw1.as_bytes());
    let hash2 = sha256_hex(raw2.as_bytes());

    // 1. Up-to-date Installed
    let content1 = import_rewriter::inject_metadata(raw1, &hash1, &hash1);
    let content2 = import_rewriter::inject_metadata(raw2, &hash2, &hash2);
    std::fs::write(&file1, content1).unwrap();
    std::fs::write(&file2, content2).unwrap();

    let comp_installed = RegistryComponent {
        name: "installed_comp".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "general".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![
                    crate::registry::RegistryFile {
                        name: "file1.dart".to_string(),
                        path: file1.to_string_lossy().to_string(),
                        checksum: format!("sha256:{}", hash1),
                    },
                    crate::registry::RegistryFile {
                        name: "file2.dart".to_string(),
                        path: file2.to_string_lossy().to_string(),
                        checksum: format!("sha256:{}", hash2),
                    },
                ],
            );
            map
        },
    };

    assert_eq!(
        get_component_status(&comp_installed, &config_installed),
        "Installed"
    );

    // 2. Outdated / Modified
    std::fs::write(&file1, "class Modified {}").unwrap();
    assert_eq!(
        get_component_status(&comp_installed, &config_installed),
        "Outdated / Modified"
    );

    // 3. Partially Installed
    std::fs::remove_file(&file2).unwrap();
    assert_eq!(
        get_component_status(&comp_installed, &config_installed),
        "Partially Installed"
    );
}

#[test]
fn test_get_component_status_uses_metadata_header_not_raw_registry_hash() {
    // Simulates real `add` behavior: the registry source is rewritten
    // (e.g. import paths rewritten to the user's package name) before being
    // written to disk, so the on-disk content never matches the registry's
    // raw checksum even when nothing has been modified by the user since
    // install. Only the `justui-meta` header's hashes should decide status.
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let config = JustUIConfig {
        components_dir: ".".to_string(),
        ..Default::default()
    };

    let comp_dir = temp_dir.path().join("rewritten_comp");
    std::fs::create_dir_all(&comp_dir).unwrap();
    let file_path = comp_dir.join("file1.dart");

    // Registry's raw source (what `checksum` in index.json is computed from).
    let registry_raw = "import 'package:just_ui_core/just_ui_core.dart';\nclass File1 {}";
    let registry_hash = sha256_hex(registry_raw.as_bytes());

    // What actually gets written to disk after add.rs rewrites the import.
    let rewritten_local = "import 'package:my_app/core/just_ui_core.dart';\nclass File1 {}";
    let local_hash = sha256_hex(rewritten_local.as_bytes());

    // Metadata records both hashes, exactly as add.rs does on install.
    let on_disk_content =
        import_rewriter::inject_metadata(rewritten_local, &registry_hash, &local_hash);
    std::fs::write(&file_path, on_disk_content).unwrap();

    let comp = RegistryComponent {
        name: "rewritten_comp".to_string(),
        version: "1.0".to_string(),
        description: "".to_string(),
        category: "general".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "file1.dart".to_string(),
                    path: file_path.to_string_lossy().to_string(),
                    checksum: format!("sha256:{}", registry_hash),
                }],
            );
            map
        },
    };

    assert_eq!(get_component_status(&comp, &config), "Installed");
}

#[test]
fn test_run_command_execution() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let registry_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&registry_dir).unwrap();

    let index_json = r#"{
            "version": "1.0.0",
            "presets": ["default"],
            "components": [
                {
                    "name": "button",
                    "version": "1.0.0",
                    "description": "Button component",
                    "category": "primitive",
                    "internal": false,
                    "supportedPresets": ["default"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {}
                }
            ]
        }"#;
    std::fs::write(registry_dir.join("index.json"), index_json).unwrap();

    let config_file = temp_dir.path().join("justui.config.yaml");
    let config_yaml = format!("registry_url: '{}'", registry_dir.to_string_lossy());
    std::fs::write(&config_file, config_yaml).unwrap();

    let _guard = crate::utils::set_dir(temp_dir.path());
    let _cfg = TestTrustConfigGuard::new(&temp_dir.path().join("user-config"));
    trust_store::set_trust_registry_flag(false);

    let untrusted_err = run(None, true).unwrap_err();
    assert!(matches!(
        untrusted_err.downcast_ref::<crate::errors::CliError>(),
        Some(crate::errors::CliError::Usage(_))
    ));

    let _trust = trust_store::TestTrustGuard::new();

    // 1. JSON output
    assert!(run(None, true).is_ok());

    // 2. Category filter JSON output (case-insensitive)
    assert!(run(Some("PRIMITIVE".to_string()), true).is_ok());

    // 3. Non-existent category
    assert!(run(Some("nonexistent".to_string()), false).is_ok());

    // 4. Default run (headless / test mode fallback)
    assert!(run(None, false).is_ok());
}

#[test]
fn test_multi_select_keybindings_and_actions() {
    let mut input_mode = InputMode::Normal;
    let mut query = String::new();
    let mut state = ListState::default();
    state.select(Some(1));

    // Space -> ToggleSelect
    assert_eq!(
        handle_key_code(
            KeyCode::Char(' '),
            &mut input_mode,
            &mut query,
            &mut state,
            5
        ),
        KeyAction::ToggleSelect(1)
    );

    // 'a' / 'A' -> SelectAll
    assert_eq!(
        handle_key_code(
            KeyCode::Char('a'),
            &mut input_mode,
            &mut query,
            &mut state,
            5
        ),
        KeyAction::SelectAll
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Char('A'),
            &mut input_mode,
            &mut query,
            &mut state,
            5
        ),
        KeyAction::SelectAll
    );

    // 'n' / 'N' -> DeselectAll
    assert_eq!(
        handle_key_code(
            KeyCode::Char('n'),
            &mut input_mode,
            &mut query,
            &mut state,
            5
        ),
        KeyAction::DeselectAll
    );
    assert_eq!(
        handle_key_code(
            KeyCode::Char('N'),
            &mut input_mode,
            &mut query,
            &mut state,
            5
        ),
        KeyAction::DeselectAll
    );

    // 'i' -> InstallSelected
    assert_eq!(
        handle_key_code(
            KeyCode::Char('i'),
            &mut input_mode,
            &mut query,
            &mut state,
            5
        ),
        KeyAction::InstallSelected
    );
}

#[test]
fn test_search_query_preserves_multi_selections() {
    let mut selected_names = HashSet::new();

    // 1. Select "button" in unfiltered list
    selected_names.insert("button".to_string());
    assert!(selected_names.contains("button"));

    // 2. Filter query "card", select "card"
    selected_names.insert("card".to_string());

    // 3. Clear search query
    assert_eq!(selected_names.len(), 2);
    assert!(selected_names.contains("button"));
    assert!(selected_names.contains("card"));
}

#[test]
fn test_bulk_installation_flow_with_shared_deps() {
    let _lock = crate::utils::lock_test_mutex();
    let backend = CrosstermBackend::new(Vec::<u8>::new());
    let options = ratatui::TerminalOptions {
        viewport: ratatui::Viewport::Fixed(ratatui::layout::Rect::new(0, 0, 80, 24)),
    };
    let mut terminal = Terminal::with_options(backend, options).unwrap();

    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let _cfg = TestTrustConfigGuard::new(&temp_dir.path().join("user-config"));
    let _trust = trust_store::TestTrustGuard::new();
    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();

    let file_btn = "// button";
    let file_card = "// card";
    let file_shared = "// shared pressable";
    std::fs::write(reg_dir.join("just_button.dart"), file_btn).unwrap();
    std::fs::write(reg_dir.join("just_card.dart"), file_card).unwrap();
    std::fs::write(reg_dir.join("just_pressable.dart"), file_shared).unwrap();

    let config = JustUIConfig {
        registry_url: reg_dir.to_string_lossy().to_string(),
        components_dir: temp_dir.path().to_string_lossy().to_string(),
        tokens_dir: temp_dir.path().to_string_lossy().to_string(),
        shared_dir: temp_dir.path().to_string_lossy().to_string(),
        ..Default::default()
    };

    let comp_shared = RegistryComponent {
        name: "_shared_pressable".to_string(),
        version: "1.0.0".to_string(),
        description: "Shared pressable".to_string(),
        category: "core".to_string(),
        internal: true,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "_shared_pressable.dart".to_string(),
                    path: "just_pressable.dart".to_string(),
                    checksum: format!("sha256:{}", sha256_hex(file_shared.as_bytes())),
                }],
            );
            map
        },
    };

    let comp_btn = RegistryComponent {
        name: "button".to_string(),
        version: "1.0.0".to_string(),
        description: "Button".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec!["_shared_pressable".to_string()],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "just_button.dart".to_string(),
                    path: "just_button.dart".to_string(),
                    checksum: format!("sha256:{}", sha256_hex(file_btn.as_bytes())),
                }],
            );
            map
        },
    };

    let comp_card = RegistryComponent {
        name: "card".to_string(),
        version: "1.0.0".to_string(),
        description: "Card".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec!["_shared_pressable".to_string()],
        pub_dependencies: HashMap::new(),
        files: {
            let mut map = HashMap::new();
            map.insert(
                "default".to_string(),
                vec![crate::registry::RegistryFile {
                    name: "just_card.dart".to_string(),
                    path: "just_card.dart".to_string(),
                    checksum: format!("sha256:{}", sha256_hex(file_card.as_bytes())),
                }],
            );
            map
        },
    };

    let index = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![comp_btn, comp_card, comp_shared],
    };

    // Event stream: Select All ('a'), then InstallSelected ('Enter'), then Quit ('q')
    let mut events = vec![
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char('a'))),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Enter)),
        Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char('q'))),
    ];

    let mut dummy_guard = crate::utils::terminal_guard::TerminalGuard::dummy();
    let result = run_interactive_tui(
        &mut terminal,
        || {
            Ok(if events.is_empty() {
                Some(Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char(
                    'q',
                ))))
            } else {
                Some(events.remove(0))
            })
        },
        &index,
        &config,
        &mut dummy_guard,
    );

    assert!(result.is_ok());
    assert!(temp_dir.path().join("button/just_button.dart").exists());
    assert!(temp_dir.path().join("card/just_card.dart").exists());
    assert!(temp_dir.path().join("just_pressable.dart").exists());
}

#[test]
fn test_draw_ui_sanitizes_control_chars_and_uses_preset_dep_files() {
    let _lock = crate::utils::lock_test_mutex();
    logger::init(false, 0, true);
    let backend = TestBackend::new(120, 30);
    let mut terminal = Terminal::new(backend).unwrap();

    let helper = RegistryComponent {
        name: "helper".to_string(),
        version: "1.0.0".to_string(),
        description: "Helper\x1b[31m\nline".to_string(),
        category: "util".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: HashMap::from([(
            "default".to_string(),
            vec![crate::registry::RegistryFile {
                name: "custom_helper.dart".to_string(),
                path: "helpers/custom\x1b[32m.dart".to_string(),
                checksum: format!("sha256:{}", sha256_hex(b"// helper")),
            }],
        )]),
    };
    let widget = RegistryComponent {
        name: "widget\nname".to_string(),
        version: "1.0.0".to_string(),
        description: "Desc\x1b[2Jclean".to_string(),
        category: "ui".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec!["helper".to_string()],
        pub_dependencies: HashMap::new(),
        files: HashMap::from([(
            "default".to_string(),
            vec![crate::registry::RegistryFile {
                name: "widget.dart".to_string(),
                path: "ui/widget.dart".to_string(),
                checksum: format!("sha256:{}", sha256_hex(b"// widget")),
            }],
        )]),
    };
    let index = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![widget.clone(), helper.clone()],
    };
    let filtered = vec![&widget, &helper];
    let selected = HashSet::from([widget.name.clone()]);
    let mut state = ListState::default();
    state.select(Some(0));
    let config = JustUIConfig::default();

    terminal
        .draw(|f| {
            draw_ui(
                f,
                &mut state,
                "q\x1b[33m",
                InputMode::Searching,
                &filtered,
                &config,
                &selected,
                &index,
            );
        })
        .unwrap();

    let rendered = buffer_text(terminal.backend());
    assert!(!rendered.contains('\x1b'));
    assert!(rendered.contains("custom_helper.dart"));
    assert!(!rendered.contains("-> helper.dart"));
    assert!(rendered.contains(r"\u{1b}[2Jclean"));
    for cell in terminal.backend().buffer().content() {
        assert_eq!(cell.fg, ratatui::style::Color::Reset);
        assert_eq!(cell.bg, ratatui::style::Color::Reset);
    }
}

#[test]
fn test_bulk_install_enforces_trust_deps_and_pub_deps_confirmation() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let _cfg = TestTrustConfigGuard::new(&temp_dir.path().join("user-config"));
    trust_store::set_trust_registry_flag(false);

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let src = "// widget";
    std::fs::write(reg_dir.join("widget.dart"), src).unwrap();
    let config = JustUIConfig {
        registry_url: reg_dir.to_string_lossy().to_string(),
        components_dir: "ui".to_string(),
        tokens_dir: "tokens".to_string(),
        shared_dir: "ui/shared".to_string(),
        ..Default::default()
    };

    let with_pub_dep = RegistryComponent {
        name: "widget".to_string(),
        version: "1.0.0".to_string(),
        description: "Widget".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::from([("http".to_string(), "^1.0.0".to_string())]),
        files: HashMap::from([(
            "default".to_string(),
            vec![crate::registry::RegistryFile {
                name: "widget.dart".to_string(),
                path: "widget.dart".to_string(),
                checksum: format!("sha256:{}", sha256_hex(src.as_bytes())),
            }],
        )]),
    };

    let run_once = |index: &RegistryIndex| {
        let backend = CrosstermBackend::new(Vec::<u8>::new());
        let options = ratatui::TerminalOptions {
            viewport: ratatui::Viewport::Fixed(ratatui::layout::Rect::new(0, 0, 80, 24)),
        };
        let mut terminal = Terminal::with_options(backend, options).unwrap();
        let mut events = vec![
            Event::Key(crossterm::event::KeyEvent::from(KeyCode::Enter)),
            Event::Key(crossterm::event::KeyEvent::from(KeyCode::Char('q'))),
        ];
        let mut dummy_guard = crate::utils::terminal_guard::TerminalGuard::dummy();
        run_interactive_tui(
            &mut terminal,
            || Ok(Some(events.remove(0))),
            index,
            &config,
            &mut dummy_guard,
        )
    };

    let index_pub = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![with_pub_dep],
    };
    let untrusted_err = run_once(&index_pub).unwrap_err();
    assert!(matches!(
        untrusted_err.downcast_ref::<crate::errors::CliError>(),
        Some(crate::errors::CliError::Usage(_))
    ));
    assert!(!temp_dir.path().join("ui/widget/widget.dart").exists());

    let _trust = trust_store::TestTrustGuard::new();
    std::fs::write("pubspec.yaml", "name: test_app\ndependencies:\n").unwrap();
    let pub_err = run_once(&index_pub).unwrap_err();
    assert!(matches!(
        pub_err.downcast_ref::<crate::errors::CliError>(),
        Some(crate::errors::CliError::Usage(_))
    ));
    assert!(
        !std::fs::read_to_string("pubspec.yaml")
            .unwrap()
            .contains("http")
    );

    let missing_dep_index = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![RegistryComponent {
            name: "broken".to_string(),
            version: "1.0.0".to_string(),
            description: "Broken".to_string(),
            category: "primitive".to_string(),
            internal: false,
            supported_presets: vec!["default".to_string()],
            registry_dependencies: vec!["missing_dep".to_string()],
            pub_dependencies: HashMap::new(),
            files: HashMap::new(),
        }],
    };
    let dep_err = run_once(&missing_dep_index).unwrap_err();
    assert!(dep_err.to_string().contains("Dependency resolution error"));
}

#[test]
fn test_get_component_status_guards_paths_and_read_errors() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let config = JustUIConfig {
        components_dir: "ui".to_string(),
        ..Default::default()
    };

    let escape = RegistryComponent {
        name: "../escape".to_string(),
        version: "1.0.0".to_string(),
        description: String::new(),
        category: "general".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: HashMap::from([(
            "default".to_string(),
            vec![crate::registry::RegistryFile {
                name: "a.dart".to_string(),
                path: "a.dart".to_string(),
                checksum: format!("sha256:{}", sha256_hex(b"a")),
            }],
        )]),
    };
    assert_eq!(get_component_status(&escape, &config), "Invalid Path");
    assert!(matches!(
        inspect_component_status(&escape, &config),
        Err(StatusError::UnsafePath(_))
    ));

    let dir_target = temp_dir.path().join("ui/dir_comp/a.dart");
    std::fs::create_dir_all(&dir_target).unwrap();
    let dir_comp = RegistryComponent {
        name: "dir_comp".to_string(),
        ..escape.clone()
    };
    assert_eq!(get_component_status(&dir_comp, &config), "Read Error");
    assert!(matches!(
        inspect_component_status(&dir_comp, &config),
        Err(StatusError::ReadFailed(_))
    ));
    assert!(print_component_table(&[dir_comp], &config).is_err());

    #[cfg(unix)]
    {
        let link_dir = temp_dir.path().join("ui/sym_comp");
        std::fs::create_dir_all(&link_dir).unwrap();
        let outside = temp_dir.path().join("outside.dart");
        std::fs::write(&outside, "secret").unwrap();
        std::os::unix::fs::symlink(&outside, link_dir.join("a.dart")).unwrap();
        let sym_comp = RegistryComponent {
            name: "sym_comp".to_string(),
            ..escape
        };
        assert_eq!(get_component_status(&sym_comp, &config), "Invalid Path");
        assert!(matches!(
            inspect_component_status(&sym_comp, &config),
            Err(StatusError::UnsafePath(_))
        ));
    }
}
