use super::*;
use proptest::prelude::*;
use tempfile::tempdir;

#[test]
fn test_project_rel_path_valid() {
    assert!(ProjectRelPath::new("lib/widgets/button.dart").is_ok());
    assert!(ProjectRelPath::new("foo/./bar/baz.dart").is_ok());
    assert!(ProjectRelPath::new(".gitignore").is_ok());
    assert!(ProjectRelPath::new("console.dart").is_ok());
    assert!(ProjectRelPath::new("com10.dart").is_ok());
    assert_eq!(
        ProjectRelPath::new("foo/./bar/../baz.dart")
            .unwrap()
            .as_path(),
        Path::new("foo/baz.dart")
    );
}

#[test]
fn test_project_rel_path_rejects_escapes_and_absolute() {
    assert!(ProjectRelPath::new("/etc/passwd").is_err());
    assert!(ProjectRelPath::new("../escaping.dart").is_err());
    assert!(ProjectRelPath::new("foo/../../escaping.dart").is_err());
    assert!(ProjectRelPath::new("").is_err());
}

#[test]
fn test_project_rel_path_rejects_windows_and_special_segments() {
    let invalid = [
        "foo\\bar.dart",
        "C:evil.dart",
        "file.dart:stream",
        "dir./file.dart",
        "file.",
        "dir /file.dart",
        "file ",
        "CON",
        "con.dart",
        "PRN",
        "AUX.txt",
        "NUL",
        "COM1",
        "com9.dart",
        "LPT1",
        "lpt9.json",
        "nested/CON.dart",
        "nested/nul",
    ];
    for candidate in invalid {
        assert!(
            matches!(
                ProjectRelPath::new(candidate),
                Err(PathGuardError::InvalidPath(_) | PathGuardError::PathEscape(_))
            ),
            "expected rejection for {candidate:?}"
        );
    }
}

#[test]
fn test_sha256_hex_valid() {
    let valid = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    assert!(Sha256Hex::new(valid).is_ok());
    assert_eq!(
        Sha256Hex::from_bytes(b"").as_str(),
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
}

#[test]
fn test_sha256_hex_invalid() {
    assert!(Sha256Hex::new("short").is_err());
    assert!(Sha256Hex::new(&"g".repeat(64)).is_err());
}

#[test]
fn test_atomic_write_creates_and_overwrites() {
    let dir = tempdir().unwrap();
    let target = dir.path().join("nested/folder/file.txt");

    assert!(atomic_write(&target, b"hello world").is_ok());
    assert_eq!(std::fs::read_to_string(&target).unwrap(), "hello world");

    assert!(atomic_write(&target, b"new content").is_ok());
    assert_eq!(std::fs::read_to_string(&target).unwrap(), "new content");
}

#[test]
fn test_atomic_write_bare_filename() {
    let _lock = crate::utils::lock_test_mutex();
    let dir = tempdir().unwrap();
    let _guard = crate::utils::set_dir(dir.path());

    atomic_write(Path::new("bare.txt"), b"bare content").unwrap();
    assert_eq!(
        std::fs::read_to_string(dir.path().join("bare.txt")).unwrap(),
        "bare content"
    );
}

#[test]
fn test_safe_join_normal_and_dot_root() {
    let _lock = crate::utils::lock_test_mutex();
    let dir = tempdir().unwrap();
    let _guard = crate::utils::set_dir(dir.path());

    let rel = ProjectRelPath::new("nested/file.txt").unwrap();
    let joined = safe_join(dir.path(), &rel).unwrap();
    assert_eq!(joined, dir.path().join("nested/file.txt"));

    let dot_joined = safe_join(Path::new("."), &rel).unwrap();
    assert_eq!(dot_joined, Path::new(".").join("nested/file.txt"));
}

#[cfg(unix)]
#[test]
fn test_safe_join_rejects_symlinks_and_surfaces_non_notfound_io() {
    use std::os::unix::fs::symlink;

    let root = tempdir().unwrap();
    let outside = tempdir().unwrap();
    let outside_file = outside.path().join("secret.txt");
    std::fs::write(&outside_file, b"secret").unwrap();

    // Symlinked target file
    symlink(&outside_file, root.path().join("linked.dart")).unwrap();
    let rel_file = ProjectRelPath::new("linked.dart").unwrap();
    assert!(matches!(
        safe_join(root.path(), &rel_file),
        Err(PathGuardError::SymlinkForbidden(_))
    ));

    // Symlinked intermediate directory
    symlink(outside.path(), root.path().join("linked_dir")).unwrap();
    let rel_nested = ProjectRelPath::new("linked_dir/nested.dart").unwrap();
    assert!(matches!(
        safe_join(root.path(), &rel_nested),
        Err(PathGuardError::SymlinkForbidden(_))
    ));

    // Symlinked root itself
    let root_link = outside.path().join("root_link");
    symlink(root.path(), &root_link).unwrap();
    let rel_ok = ProjectRelPath::new("plain.dart").unwrap();
    assert!(matches!(
        safe_join(&root_link, &rel_ok),
        Err(PathGuardError::SymlinkForbidden(_))
    ));

    // Non-NotFound IO error (traversing through a regular file triggers ENOTDIR)
    std::fs::write(root.path().join("not_a_dir"), b"file").unwrap();
    let rel_under_file = ProjectRelPath::new("not_a_dir/child.dart").unwrap();
    assert!(matches!(
        safe_join(root.path(), &rel_under_file),
        Err(PathGuardError::Io { .. })
    ));
}

proptest! {
    #[test]
    fn proptest_valid_rel_paths_stay_under_root(
        segs in proptest::collection::vec("[a-z][a-z0-9_]{0,10}", 1..5)
    ) {
        let segs = segs;
        prop_assume!(!segs.iter().any(|s| is_windows_reserved_name(s)));
        let joined_str = segs.join("/");
        let rel = ProjectRelPath::new(&joined_str).unwrap();
        let root = Path::new("/tmp/justui_proptest_root");
        assert!(rel.as_path().is_relative());
        assert!(!rel.as_path().components().any(|c| matches!(c, Component::ParentDir)));
        let joined = safe_join(root, &rel).unwrap();
        assert!(joined.starts_with(root));
    }

    #[test]
    fn proptest_rejects_backslash_colon_and_trailing_dot_or_space(
        prefix in "[a-z0-9_]{1,8}",
        bad in prop_oneof![Just("\\"), Just(":"), Just("."), Just(" ")],
        suffix in "[a-z0-9_]{0,6}",
    ) {
        let candidate = if matches!(bad, "." | " ") {
            format!("{prefix}{bad}")
        } else {
            format!("{prefix}{bad}{suffix}")
        };
        prop_assert!(ProjectRelPath::new(&candidate).is_err());
    }

    #[test]
    fn proptest_rejects_windows_reserved_device_names(
        base in prop_oneof![
            Just("CON"), Just("PRN"), Just("AUX"), Just("NUL"),
            Just("COM1"), Just("COM2"), Just("COM3"), Just("COM4"), Just("COM5"),
            Just("COM6"), Just("COM7"), Just("COM8"), Just("COM9"),
            Just("LPT1"), Just("LPT2"), Just("LPT3"), Just("LPT4"), Just("LPT5"),
            Just("LPT6"), Just("LPT7"), Just("LPT8"), Just("LPT9"),
        ],
        ext in prop_oneof![Just(""), Just(".dart"), Just(".txt"), Just(".a.b")],
        lower in any::<bool>(),
    ) {
        let name = if lower {
            format!("{}{ext}", base.to_ascii_lowercase())
        } else {
            format!("{base}{ext}")
        };
        prop_assert!(ProjectRelPath::new(&name).is_err());
        let nested = format!("lib/{name}");
        prop_assert!(ProjectRelPath::new(nested).is_err());
    }
}
