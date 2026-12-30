use super::*;

struct TestConfigDirGuard;

impl TestConfigDirGuard {
    fn set(dir: PathBuf) -> Self {
        set_test_config_dir(Some(dir));
        Self
    }
}

impl Drop for TestConfigDirGuard {
    fn drop(&mut self) {
        set_test_config_dir(None);
    }
}

#[test]
fn test_trust_store_lifecycle() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _dir = TestConfigDirGuard::set(temp_dir.path().to_path_buf());

    let mut store = TrustStore::load();
    assert!(!store.is_trusted("https://custom.example.com"));

    store.add_trust("https://custom.example.com").unwrap();
    assert!(store.is_trusted("https://custom.example.com"));
    assert!(store.is_trusted("https://custom.example.com/"));

    let reloaded = TrustStore::try_load().unwrap();
    assert!(reloaded.is_trusted("https://custom.example.com"));
}

#[test]
fn test_ensure_registry_trusted_official() {
    assert!(
        ensure_registry_trusted(
            "https://raw.githubusercontent.com/infinitedim/justui/v0.15.0/registry",
            false
        )
        .is_ok()
    );
}

#[test]
fn test_ensure_registry_trusted_non_interactive_fails() {
    let _lock = crate::utils::lock_test_mutex();
    set_trust_registry_flag(false);
    let temp_dir = tempfile::tempdir().unwrap();
    let _dir = TestConfigDirGuard::set(temp_dir.path().to_path_buf());

    let res = ensure_registry_trusted("https://untrusted.registry.io", false);
    assert!(res.is_err());
    assert!(
        res.unwrap_err()
            .downcast_ref::<crate::errors::CliError>()
            .is_some()
    );

    let res_trusted = ensure_registry_trusted("https://untrusted.registry.io", true);
    assert!(res_trusted.is_ok());
}

#[test]
fn test_resolve_config_dir_errors_without_user_dir() {
    let err = resolve_config_dir(None, |_| None).expect_err("must fail without config dir env");
    assert!(err.to_string().contains("config directory"));

    let blank = resolve_config_dir(None, |_| Some("   ".to_string()))
        .expect_err("blank env values must fail");
    assert!(blank.to_string().contains("config directory"));

    let custom = resolve_config_dir(None, |key| {
        (key == "JUSTUI_CONFIG_DIR").then(|| "/custom/justui".to_string())
    })
    .unwrap();
    assert_eq!(custom, PathBuf::from("/custom/justui"));
}

#[test]
fn test_corrupt_trust_store_errors_and_is_preserved() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _dir = TestConfigDirGuard::set(temp_dir.path().to_path_buf());

    let store_path = temp_dir.path().join(TRUST_STORE_FILE_NAME);
    std::fs::write(&store_path, "{corrupt json").unwrap();

    assert!(TrustStore::try_load().is_err());
    assert!(!is_registry_trusted("https://custom.example.com"));
    assert!(ensure_registry_trusted("https://custom.example.com", true).is_err());

    let mut fallback = TrustStore::load();
    assert!(fallback.add_trust("https://another.example.com").is_err());
    assert!(fallback.save().is_err());
    assert_eq!(
        std::fs::read_to_string(&store_path).unwrap(),
        "{corrupt json"
    );
}

#[test]
fn test_url_normalization_for_storage_and_comparison() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _dir = TestConfigDirGuard::set(temp_dir.path().to_path_buf());

    let mut store = TrustStore::try_load().unwrap();
    store
        .add_trust("HTTPS://Custom.Example.COM:443/reg///")
        .unwrap();
    assert_eq!(
        store.trusted_registries,
        vec!["https://custom.example.com/reg"]
    );
    assert!(store.is_trusted("https://custom.example.com/reg"));
    assert!(store.is_trusted("https://custom.example.com:443/reg/"));
    assert!(store.is_trusted("HTTPS://CUSTOM.EXAMPLE.COM/reg"));
    assert!(!store.is_trusted("https://custom.example.com:8443/reg"));

    store.add_trust("HTTP://LocalHost:80/local/").unwrap();
    assert!(store.is_trusted("http://localhost/local"));
    assert!(!store.is_trusted("http://localhost:8080/local"));
}

#[cfg(unix)]
#[test]
fn test_trust_store_rejects_symlink_target_and_dir() {
    use std::os::unix::fs::symlink;

    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let outside = tempfile::tempdir().unwrap();
    let outside_file = outside.path().join("other.json");
    std::fs::write(&outside_file, r#"{"version":1,"trusted_registries":[]}"#).unwrap();

    // Symlinked trust store file
    let dir_a = temp_dir.path().join("a");
    std::fs::create_dir_all(&dir_a).unwrap();
    symlink(&outside_file, dir_a.join(TRUST_STORE_FILE_NAME)).unwrap();
    let _guard = TestConfigDirGuard::set(dir_a);
    assert!(TrustStore::try_load().is_err());
    let store = TrustStore::default();
    assert!(store.save().is_err());

    // Symlinked config directory
    let link_dir = temp_dir.path().join("link_dir");
    symlink(outside.path(), &link_dir).unwrap();
    set_test_config_dir(Some(link_dir));
    assert!(TrustStore::try_load().is_err());
    assert!(store.save().is_err());
}
