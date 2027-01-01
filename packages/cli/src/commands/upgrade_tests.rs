#![expect(
    clippy::items_after_statements,
    clippy::too_many_lines,
    clippy::uninlined_format_args,
    reason = "legacy: fix when touched"
)]

use super::*;

#[test]
fn upgrade_rejects_archives_with_too_many_entries() {
    use flate2::{Compression, write::GzEncoder};
    use std::io::Write;
    let mut tar = Vec::new();
    for _ in 0..1025 {
        let mut header = [0u8; 512];
        header[..5].copy_from_slice(b"other");
        header[124..136].copy_from_slice(b"00000000000 ");
        tar.extend_from_slice(&header);
    }
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(&tar).unwrap();
    let error = extract_binary_from_tar_gz(&encoder.finish().unwrap(), "justui").unwrap_err();
    assert!(format!("{error:#}").contains("entry limit"));
}

#[tokio::test]
async fn upgrade_rejects_oversized_http_bodies() {
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/large"))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(b"123456".to_vec()))
        .mount(&server)
        .await;
    let response = reqwest::get(format!("{}/large", server.uri()))
        .await
        .unwrap();
    assert!(read_limited_response(response, 5).await.is_err());
}

#[tokio::test]
async fn upgrade_rejects_oversized_chunked_body_without_length() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let server = tokio::spawn(async move {
        let (mut stream, _) = listener.accept().await.unwrap();
        let mut request = [0; 1024];
        let _ = stream.read(&mut request).await.unwrap();
        stream.write_all(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n3\r\n123\r\n3\r\n456\r\n0\r\n\r\n").await.unwrap();
    });
    let response = reqwest::get(format!("http://{addr}/")).await.unwrap();
    assert!(read_limited_response(response, 5).await.is_err());
    server.await.unwrap();
}

#[test]
fn upgrade_rejects_zip_with_too_many_entries() {
    use std::io::Write;
    let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for index in 0..1025 {
        zip.start_file(
            format!("file{index}"),
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
        zip.write_all(b"x").unwrap();
    }
    let bytes = zip.finish().unwrap().into_inner();
    let error = extract_binary_from_zip(&bytes, "justui").unwrap_err();
    assert!(format!("{error:#}").contains("entry limit"));
}

#[test]
fn test_target_triple_not_empty() {
    let triple = get_target_triple();
    assert!(
        !triple.is_empty(),
        "Target triple should be known for this platform"
    );
}

#[test]
fn test_parse_tag_from_location() {
    assert_eq!(
        parse_tag_from_location("https://github.com/infinitedim/justui/releases/tag/v0.15.0"),
        Some("v0.15.0".to_string())
    );
    assert_eq!(
        parse_tag_from_location("/infinitedim/justui/releases/tag/v1.0.0"),
        Some("v1.0.0".to_string())
    );
    assert_eq!(
        parse_tag_from_location("https://github.com/infinitedim/justui/releases/tag/v2.3.4/"),
        Some("v2.3.4".to_string())
    );
    assert_eq!(
        parse_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v2.3.4?source=web"
        ),
        Some("v2.3.4".to_string())
    );
    assert_eq!(
        parse_tag_from_location("https://github.com/infinitedim/justui/releases/tag/v2.3.4#notes"),
        Some("v2.3.4".to_string())
    );
    assert_eq!(
        parse_tag_from_location("https://github.com/infinitedim/justui/releases/latest"),
        None
    );
    assert_eq!(
        parse_tag_from_location("https://github.com/infinitedim/justui/releases/tag/"),
        None
    );
    assert_eq!(parse_tag_from_location(""), None);
}

#[test]
fn test_unpack_raw_binary() {
    let raw_bytes = b"\x7fELF_fake_binary_content";
    let unpacked = unpack_binary_bytes(raw_bytes, "justui").unwrap();
    assert_eq!(unpacked, raw_bytes);
}

#[test]
fn test_unpack_tar_gz_archive() {
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::io::Write;

    let binary_content = b"hello world executable bytes";
    let mut tar_bytes = vec![0u8; 1024];

    tar_bytes[0..6].copy_from_slice(b"justui");
    let octal_size = format!("{:011o} ", binary_content.len());
    tar_bytes[124..136].copy_from_slice(octal_size.as_bytes());
    tar_bytes[156] = b'0';

    tar_bytes[512..512 + binary_content.len()].copy_from_slice(binary_content);

    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(&tar_bytes).unwrap();
    let gz_bytes = encoder.finish().unwrap();

    let extracted = unpack_binary_bytes(&gz_bytes, "justui").unwrap();
    assert_eq!(extracted, binary_content);

    // Subpath match test: "bin/justui"
    let mut tar_bytes_sub = vec![0u8; 1024];
    tar_bytes_sub[0..10].copy_from_slice(b"bin/justui");
    tar_bytes_sub[124..136].copy_from_slice(octal_size.as_bytes());
    tar_bytes_sub[156] = b'0';
    tar_bytes_sub[512..512 + binary_content.len()].copy_from_slice(binary_content);
    let mut encoder_sub = GzEncoder::new(Vec::new(), Compression::default());
    encoder_sub.write_all(&tar_bytes_sub).unwrap();
    let gz_bytes_sub = encoder_sub.finish().unwrap();
    let extracted_sub = unpack_binary_bytes(&gz_bytes_sub, "justui").unwrap();
    assert_eq!(extracted_sub, binary_content);
}

#[test]
fn test_tar_gz_archive_corrupted_or_missing() {
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::io::Write;

    // Tar with size beyond buffer
    let mut tar_bytes = vec![0u8; 512];
    tar_bytes[0..6].copy_from_slice(b"justui");
    let octal_size = format!("{:011o} ", 10000);
    tar_bytes[124..136].copy_from_slice(octal_size.as_bytes());
    tar_bytes[156] = b'0';

    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(&tar_bytes).unwrap();
    let gz_bytes = encoder.finish().unwrap();
    assert!(extract_binary_from_tar_gz(&gz_bytes, "justui").is_err());
}

#[test]
fn test_unpack_zip_archive() {
    let temp_dir = tempfile::tempdir().unwrap();
    let binary_path = temp_dir.path().join("justui");
    std::fs::write(&binary_path, b"zip binary contents").unwrap();

    // Create zip using system zip command if available
    let zip_status = std::process::Command::new("zip")
        .arg("update.zip")
        .arg("justui")
        .current_dir(temp_dir.path())
        .status();

    if let Ok(status) = zip_status
        && status.success()
    {
        let zip_bytes = std::fs::read(temp_dir.path().join("update.zip")).unwrap();
        let extracted = unpack_binary_bytes(&zip_bytes, "justui").unwrap();
        assert_eq!(extracted, b"zip binary contents");

        // Missing binary in zip
        assert!(unpack_binary_bytes(&zip_bytes, "missing_bin").is_err());
    }

    // Invalid zip bytes test
    let invalid_zip = b"PK\x03\x04invalid_zip_header_bytes";
    assert!(extract_binary_from_zip(invalid_zip, "justui").is_err());
}

fn fake_pe_binary(machine: u16) -> Vec<u8> {
    let mut bytes = vec![0u8; 0x80];
    bytes[0..2].copy_from_slice(b"MZ");
    bytes[0x3c..0x40].copy_from_slice(&0x40u32.to_le_bytes());
    bytes[0x40..0x44].copy_from_slice(b"PE\0\0");
    bytes[0x44..0x46].copy_from_slice(&machine.to_le_bytes());
    bytes
}

#[test]
fn test_validate_pe_amd64() {
    assert!(validate_pe_amd64(&fake_pe_binary(0x8664)).is_ok());

    let arm64_err = validate_pe_amd64(&fake_pe_binary(0xaa64))
        .expect_err("ARM64 PE must be rejected on x86_64 target");
    assert_eq!(crate::errors::exit_code_for_error(&arm64_err), 4);
    assert!(arm64_err.to_string().contains("0xaa64"));

    let x86_err = validate_pe_amd64(&fake_pe_binary(0x014c))
        .expect_err("i386 PE must be rejected on x86_64 target");
    assert_eq!(crate::errors::exit_code_for_error(&x86_err), 4);
    assert!(x86_err.to_string().contains("0x14c"));

    for bad in [b"not_pe".as_slice(), b"MZ_short".as_slice()] {
        let err = validate_pe_amd64(bad).expect_err("invalid PE must fail");
        assert_eq!(crate::errors::exit_code_for_error(&err), 4);
    }

    let mut bad_sig = fake_pe_binary(0x8664);
    bad_sig[0x40..0x44].copy_from_slice(b"PE\0X");
    assert_eq!(
        crate::errors::exit_code_for_error(&validate_pe_amd64(&bad_sig).unwrap_err()),
        4
    );

    // Truncated PE/COFF header (only 10 bytes after e_lfanew, needs 24)
    let mut truncated_pe = vec![0u8; 0x4a];
    truncated_pe[0..2].copy_from_slice(b"MZ");
    truncated_pe[0x3c..0x40].copy_from_slice(&0x40u32.to_le_bytes());
    truncated_pe[0x40..0x44].copy_from_slice(b"PE\0\0");
    truncated_pe[0x44..0x46].copy_from_slice(&0x8664u16.to_le_bytes());
    assert_eq!(
        crate::errors::exit_code_for_error(&validate_pe_amd64(&truncated_pe).unwrap_err()),
        4
    );

    // Invalid e_lfanew inside DOS header
    let mut overlapping_pe = fake_pe_binary(0x8664);
    overlapping_pe[0x3c..0x40].copy_from_slice(&0x10u32.to_le_bytes());
    assert_eq!(
        crate::errors::exit_code_for_error(&validate_pe_amd64(&overlapping_pe).unwrap_err()),
        4
    );

    // Overflowing e_lfanew
    let mut overflow_pe = fake_pe_binary(0x8664);
    overflow_pe[0x3c..0x40].copy_from_slice(&u32::MAX.to_le_bytes());
    assert_eq!(
        crate::errors::exit_code_for_error(&validate_pe_amd64(&overflow_pe).unwrap_err()),
        4
    );
}

fn fake_elf64(ei_class: u8, ei_data: u8, e_type: u16, e_machine: u16) -> Vec<u8> {
    let mut bytes = vec![0u8; 64];
    bytes[0..4].copy_from_slice(b"\x7fELF");
    bytes[4] = ei_class;
    bytes[5] = ei_data;
    bytes[6] = 1;
    bytes[16..18].copy_from_slice(&e_type.to_le_bytes());
    bytes[18..20].copy_from_slice(&e_machine.to_le_bytes());
    bytes
}

fn fake_macho64(cputype: u32, filetype: u32) -> Vec<u8> {
    let mut bytes = vec![0u8; 32];
    bytes[0..4].copy_from_slice(&[0xcf, 0xfa, 0xed, 0xfe]);
    bytes[4..8].copy_from_slice(&cputype.to_le_bytes());
    bytes[12..16].copy_from_slice(&filetype.to_le_bytes());
    bytes
}

fn fake_fat_macho(slices: &[(u32, Vec<u8>)]) -> Vec<u8> {
    let header_len = 8 + slices.len() * 20;
    let mut bytes = vec![0u8; header_len];
    bytes[0..4].copy_from_slice(&[0xca, 0xfe, 0xba, 0xbe]);
    let count = u32::try_from(slices.len()).unwrap();
    bytes[4..8].copy_from_slice(&count.to_be_bytes());
    for (i, (cputype, payload)) in slices.iter().enumerate() {
        let offset = u32::try_from(bytes.len()).unwrap();
        let size = u32::try_from(payload.len()).unwrap();
        let entry = 8 + i * 20;
        bytes[entry..entry + 4].copy_from_slice(&cputype.to_be_bytes());
        bytes[entry + 8..entry + 12].copy_from_slice(&offset.to_be_bytes());
        bytes[entry + 12..entry + 16].copy_from_slice(&size.to_be_bytes());
        bytes.extend_from_slice(payload);
    }
    bytes
}

#[test]
fn test_validate_binary_executable() {
    assert_eq!(
        crate::errors::exit_code_for_error(&validate_binary_executable(&[]).unwrap_err()),
        4
    );

    // Short bytes < 20
    assert_eq!(
        crate::errors::exit_code_for_error(
            &validate_binary_executable(b"\x7fELF_short").unwrap_err()
        ),
        4
    );

    #[cfg(target_os = "linux")]
    {
        // Invalid ELF header
        assert!(validate_binary_executable(b"not_an_elf_binary_file_header_long_enough").is_err());

        // Invalid architecture (e_machine mismatch)
        let bad_arch_elf = fake_elf64(2, 1, 3, 0x00);
        assert!(validate_binary_executable(&bad_arch_elf).is_err());

        #[cfg(target_arch = "x86_64")]
        let valid_elf = fake_elf64(2, 1, 3, 0x3e);
        #[cfg(target_arch = "aarch64")]
        let valid_elf = fake_elf64(2, 1, 3, 0xb7);
        assert!(validate_binary_executable(&valid_elf).is_ok());
    }

    #[cfg(target_os = "windows")]
    {
        assert!(validate_binary_executable(b"not_pe").is_err());
        assert!(validate_binary_executable(&fake_pe_binary(0xaa64)).is_err());
        assert!(validate_binary_executable(b"MZ_truncated").is_err());
        assert!(validate_binary_executable(&fake_pe_binary(0x8664)).is_ok());
    }

    #[cfg(target_os = "macos")]
    {
        assert!(validate_binary_executable(b"not_macho").is_err());
        #[cfg(target_arch = "x86_64")]
        let valid_macho = fake_macho64(0x0100_0007, 2);
        #[cfg(target_arch = "aarch64")]
        let valid_macho = fake_macho64(0x0100_000c, 2);
        assert!(validate_binary_executable(&valid_macho).is_ok());
    }
}

#[test]
fn test_print_fallback_instructions_and_zip_unpack_error() {
    print_fallback_instructions();

    let binary_content = b"hello";
    let mut tar_bytes = vec![0u8; 1024];
    tar_bytes[0..10].copy_from_slice(b"other_file");
    let octal_size = format!("{:011o} ", binary_content.len());
    tar_bytes[124..136].copy_from_slice(octal_size.as_bytes());
    tar_bytes[156] = b'0';

    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::io::Write;
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(&tar_bytes).unwrap();
    let gz_bytes = encoder.finish().unwrap();
    assert!(extract_binary_from_tar_gz(&gz_bytes, "justui").is_err());

    // Test ZIP magic header with invalid zip data
    let invalid_zip_header = b"PK\x03\x04invalid_zip_content";
    assert!(unpack_binary_bytes(invalid_zip_header, "justui").is_err());
}

#[test]
fn test_replace_executable_at() {
    let temp_dir = tempfile::tempdir().unwrap();
    let fake_exe = temp_dir.path().join("fake_justui");
    std::fs::write(&fake_exe, b"old_exe_content").unwrap();

    let new_bytes = b"new_exe_content";
    assert!(replace_executable_at(&fake_exe, new_bytes).is_ok());
    assert_eq!(std::fs::read(&fake_exe).unwrap(), new_bytes);
}

#[cfg(unix)]
#[test]
fn test_upgrade_does_not_follow_preexisting_staging_symlink() {
    use std::os::unix::fs::symlink;

    let dir = tempfile::tempdir().unwrap();
    let executable = dir.path().join("justui");
    let unrelated = dir.path().join("unrelated");
    std::fs::write(&executable, b"old executable").unwrap();
    std::fs::write(&unrelated, b"keep this data").unwrap();
    symlink(&unrelated, executable.with_extension("tmp_new")).unwrap();

    replace_executable_at(&executable, b"new executable").unwrap();
    assert_eq!(std::fs::read(&unrelated).unwrap(), b"keep this data");
    assert_eq!(std::fs::read(&executable).unwrap(), b"new executable");
}

#[test]
fn test_plan_upgrade_matrix() {
    // 1. Up-to-date version with force=false
    let up_to_date_release = GitHubRelease {
        tag_name: "v0.15.0".to_string(),
        html_url: "https://example.com/rel".to_string(),
        body: Some("Release notes".to_string()),
        assets: vec![],
    };
    let action = plan_upgrade("0.15.0", &up_to_date_release, false, false).unwrap();
    assert_eq!(action, UpgradeAction::AlreadyUpToDate);

    // 1b. Up-to-date version with force=true
    let action_force = plan_upgrade("0.15.0", &up_to_date_release, false, true).unwrap();
    assert_eq!(
        action_force,
        UpgradeAction::NoMatchingAsset {
            target_version: "0.15.0".to_string()
        }
    );

    // 2. Newer version check_only = true with long release notes body (>10 lines)
    let long_body = (0..15)
        .map(|i| format!("Line {}", i))
        .collect::<Vec<_>>()
        .join("\n");
    let new_release = GitHubRelease {
        tag_name: "v9.9.9".to_string(),
        html_url: "https://example.com/rel9".to_string(),
        body: Some(long_body),
        assets: vec![
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-x86_64-unknown-linux-gnu.tar.gz".to_string(),
            },
            GitHubAsset {
                name: "justui-aarch64-apple-darwin.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-aarch64-apple-darwin.tar.gz".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-pc-windows-msvc.zip".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-x86_64-pc-windows-msvc.zip".to_string(),
            },
            GitHubAsset {
                name: "justui-linux-amd64.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-linux-amd64.tar.gz".to_string(),
            },
            GitHubAsset {
                name: "justui-darwin-arm64.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-darwin-arm64.tar.gz".to_string(),
            },
        ],
    };
    let action_check = plan_upgrade("0.15.0", &new_release, true, false).unwrap();
    assert_eq!(
        action_check,
        UpgradeAction::CheckOnly {
            target_version: "9.9.9".to_string()
        }
    );

    // 3. Newer version download flow with matching asset
    let action_dl = plan_upgrade("0.15.0", &new_release, false, false).unwrap();
    assert!(matches!(action_dl, UpgradeAction::PerformDownload { .. }));

    // 4. Newer version without matching asset
    let no_asset_release = GitHubRelease {
        tag_name: "v9.9.9".to_string(),
        html_url: "https://example.com/rel9".to_string(),
        body: None,
        assets: vec![GitHubAsset {
            name: "other-platform-asset.tar.gz".to_string(),
            browser_download_url: "https://example.com/dl_other".to_string(),
        }],
    };
    let action_no_asset = plan_upgrade("0.15.0", &no_asset_release, false, false).unwrap();
    assert_eq!(
        action_no_asset,
        UpgradeAction::NoMatchingAsset {
            target_version: "9.9.9".to_string()
        }
    );

    // 4b. Asset list containing checksum .sha256 should choose the real archive
    let release_with_checksum = GitHubRelease {
        tag_name: "v9.9.9".to_string(),
        html_url: "https://example.com/rel9".to_string(),
        body: None,
        assets: vec![
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.tar.gz.sha256".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-x86_64-unknown-linux-gnu.tar.gz.sha256".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-x86_64-unknown-linux-gnu.tar.gz".to_string(),
            },
            GitHubAsset {
                name: "justui-aarch64-apple-darwin.tar.gz.sha256".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-aarch64-apple-darwin.tar.gz.sha256".to_string(),
            },
            GitHubAsset {
                name: "justui-aarch64-apple-darwin.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-aarch64-apple-darwin.tar.gz".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-pc-windows-msvc.zip.sha256".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-x86_64-pc-windows-msvc.zip.sha256".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-pc-windows-msvc.zip".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v9.9.9/justui-x86_64-pc-windows-msvc.zip".to_string(),
            },
        ],
    };
    let action_checksum = plan_upgrade("0.15.0", &release_with_checksum, false, false).unwrap();
    match action_checksum {
        UpgradeAction::PerformDownload { download_url, .. } => {
            assert!(
                !download_url.contains("checksum"),
                "Should not select checksum file"
            );
        }
        other => panic!("Expected PerformDownload, got {:?}", other),
    }

    // 5. Invalid semver tag
    let invalid_semver_release = GitHubRelease {
        tag_name: "invalid_tag_123".to_string(),
        html_url: "https://example.com/rel".to_string(),
        body: None,
        assets: vec![],
    };
    let action_invalid = plan_upgrade("0.15.0", &invalid_semver_release, false, false).unwrap();
    assert_eq!(
        action_invalid,
        UpgradeAction::InvalidVersion {
            raw_tag: "invalid_tag_123".to_string()
        }
    );

    // 6. Invalid local version
    assert!(plan_upgrade("invalid_local_version", &new_release, false, false).is_err());
}

/// Builds a `.tar.gz` holding a minimal executable for the host platform.
/// Returns `(archive_bytes, binary_bytes, binary_name)`.
fn fake_release_archive() -> (Vec<u8>, Vec<u8>, &'static str) {
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::io::Write;

    let fake_binary = if cfg!(target_os = "linux") {
        #[cfg(target_arch = "x86_64")]
        let b = fake_elf64(2, 1, 3, 0x3e);
        #[cfg(target_arch = "aarch64")]
        let b = fake_elf64(2, 1, 3, 0xb7);
        b
    } else if cfg!(target_os = "windows") {
        fake_pe_binary(0x8664)
    } else {
        #[cfg(target_arch = "x86_64")]
        let b = fake_macho64(0x0100_0007, 2);
        #[cfg(not(target_arch = "x86_64"))]
        let b = fake_macho64(0x0100_000c, 2);
        b
    };

    let bin_name = if cfg!(target_os = "windows") {
        "justui.exe"
    } else {
        "justui"
    };
    let mut tar_bytes = vec![0u8; 1024];
    tar_bytes[0..bin_name.len()].copy_from_slice(bin_name.as_bytes());
    let octal_size = format!("{:011o} ", fake_binary.len());
    tar_bytes[124..136].copy_from_slice(octal_size.as_bytes());
    tar_bytes[156] = b'0';
    tar_bytes[512..512 + fake_binary.len()].copy_from_slice(&fake_binary);

    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(&tar_bytes).unwrap();
    (encoder.finish().unwrap(), fake_binary, bin_name)
}

/// Serves the archive and its `SHA256SUMS` manifest for exactly two requests.
fn spawn_release_server(archive: Vec<u8>, manifest: String) -> (u16, std::thread::JoinHandle<()>) {
    use std::io::{Read, Write};
    use std::net::TcpListener;

    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    let handle = std::thread::spawn(move || {
        for _ in 0..2 {
            let Ok((mut stream, _)) = listener.accept() else {
                return;
            };
            let mut buf = [0u8; 1024];
            let n = stream.read(&mut buf).unwrap_or(0);
            let request = String::from_utf8_lossy(&buf[..n]);
            let body: &[u8] = if request.starts_with("GET /SHA256SUMS ") {
                manifest.as_bytes()
            } else {
                &archive
            };
            let header = format!(
                "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                body.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(body);
            let _ = stream.flush();
        }
    });
    (port, handle)
}

#[test]
fn test_execute_upgrade_to_path() {
    use sha2::{Digest, Sha256};

    let (archive_bytes, fake_binary, bin_name) = fake_release_archive();
    let manifest = format!(
        "{}  justui-other.tar.gz\n{}  justui.tar.gz\n",
        "0".repeat(64),
        hex::encode(Sha256::digest(&archive_bytes))
    );
    let (port, server_thread) = spawn_release_server(archive_bytes, manifest);

    let client = http_client::make_client().unwrap();
    let download_url = format!("http://127.0.0.1:{}/justui.tar.gz", port);

    let temp_dir = tempfile::tempdir().unwrap();
    let target_exe = temp_dir.path().join(bin_name);
    std::fs::write(&target_exe, b"old_binary_content").unwrap();

    let res = execute_upgrade_to_path(&client, &download_url, "9.9.9", &target_exe);
    assert!(res.is_ok(), "execute_upgrade_to_path failed: {:?}", res);

    let replaced_content = std::fs::read(&target_exe).unwrap();
    assert_eq!(replaced_content, fake_binary);

    server_thread.join().unwrap();
}

#[test]
fn test_execute_upgrade_rejects_checksum_mismatch() {
    let (archive_bytes, _, bin_name) = fake_release_archive();
    let manifest = format!("{}  justui.tar.gz\n", "ab".repeat(32));
    let (port, server_thread) = spawn_release_server(archive_bytes, manifest);

    let client = http_client::make_client().unwrap();
    let download_url = format!("http://127.0.0.1:{}/justui.tar.gz", port);

    let temp_dir = tempfile::tempdir().unwrap();
    let target_exe = temp_dir.path().join(bin_name);
    std::fs::write(&target_exe, b"old_binary_content").unwrap();

    let res = execute_upgrade_to_path(&client, &download_url, "9.9.9", &target_exe);
    let err = format!(
        "{:#}",
        res.expect_err("mismatched checksum must abort the upgrade")
    );
    assert!(
        err.contains("Checksum mismatch"),
        "unexpected error: {}",
        err
    );
    assert_eq!(std::fs::read(&target_exe).unwrap(), b"old_binary_content");

    server_thread.join().unwrap();
}

#[test]
fn test_checksum_manifest_location() {
    let (manifest, name) = checksum_manifest_location(
        "https://github.com/o/r/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
    )
    .unwrap();
    assert_eq!(
        manifest,
        "https://github.com/o/r/releases/download/v1.2.3/SHA256SUMS"
    );
    assert_eq!(name, "justui-x86_64-unknown-linux-gnu.tar.gz");

    let (manifest, name) =
        checksum_manifest_location("http://127.0.0.1:1/a/justui.zip?x=1").unwrap();
    assert_eq!(manifest, "http://127.0.0.1:1/a/SHA256SUMS");
    assert_eq!(name, "justui.zip");

    assert!(checksum_manifest_location("http://host/dir/").is_err());
}

#[test]
fn test_verify_sha256() {
    use sha2::{Digest, Sha256};

    let data = b"archive-bytes";
    let hash = hex::encode(Sha256::digest(data));

    let plain = format!("{}  justui.tar.gz\n", hash);
    assert!(verify_sha256(data, &plain, "justui.tar.gz").is_ok());

    let binary_mode_upper = format!("{} *justui.tar.gz\n", hash.to_uppercase());
    assert!(verify_sha256(data, &binary_mode_upper, "justui.tar.gz").is_ok());

    let dot_slash = format!("{}  ./justui.tar.gz\n", hash);
    assert!(verify_sha256(data, &dot_slash, "justui.tar.gz").is_ok());

    let err = verify_sha256(b"tampered", &plain, "justui.tar.gz").unwrap_err();
    assert!(err.to_string().contains("Checksum mismatch"));

    let err = verify_sha256(data, &plain, "justui.zip").unwrap_err();
    assert!(err.to_string().contains("not listed"));

    assert!(verify_sha256(data, "", "justui.tar.gz").is_err());
}

#[test]
#[ignore = "hits live github.com/releases/latest"]
fn test_run_command_execution() {
    let _lock = crate::utils::lock_test_mutex();
    assert!(run(true, false).is_ok());
    assert!(run(false, false).is_ok());
}

#[test]
fn test_replace_executable_at_path() {
    let temp_dir = tempfile::tempdir().unwrap();
    let exe_path = temp_dir.path().join("dummy_binary");
    std::fs::write(&exe_path, b"old_binary_content").unwrap();

    let res = replace_executable_at_path(&exe_path, b"new_binary_content");
    assert!(res.is_ok());

    let new_content = std::fs::read(&exe_path).unwrap();
    assert_eq!(new_content, b"new_binary_content");
}

#[test]
fn test_windows_arm64_is_rejected_with_x64_guidance() {
    assert_eq!(target_triple_for("windows", "aarch64"), "");
    assert_eq!(
        target_triple_for("windows", "x86_64"),
        "x86_64-pc-windows-msvc"
    );

    let release = GitHubRelease {
        tag_name: "v9.9.9".to_string(),
        html_url: "https://example.com/rel9".to_string(),
        body: None,
        assets: vec![GitHubAsset {
            name: "justui-aarch64-pc-windows-msvc.zip".to_string(),
            browser_download_url: "https://example.com/win_arm64".to_string(),
        }],
    };
    let err = plan_upgrade_for_target("0.1.0", &release, false, false, "windows", "aarch64")
        .expect_err("windows arm64 upgrade must be rejected");
    let msg = err.to_string();
    assert!(
        msg.contains("aarch64-pc-windows-msvc") && msg.contains("x86_64-pc-windows-msvc"),
        "unexpected windows arm64 error: {msg}"
    );
}

#[test]
fn test_is_offline_reads_env_flag() {
    assert!(is_offline_value(Some("1")));
    assert!(is_offline_value(Some("true")));
    assert!(is_offline_value(Some(" yes ")));
    assert!(!is_offline_value(Some("0")));
    assert!(!is_offline_value(Some("false")));
    assert!(!is_offline_value(Some("   ")));
    assert!(!is_offline_value(Some("")));
    assert!(!is_offline_value(None));
}

#[tokio::test]
async fn test_resolve_latest_version_skips_requests_when_offline() {
    use wiremock::matchers::any;
    use wiremock::{Mock, MockServer, ResponseTemplate};

    let server = MockServer::start().await;
    Mock::given(any())
        .respond_with(ResponseTemplate::new(200))
        .mount(&server)
        .await;

    let client = reqwest::Client::builder().build().unwrap();
    let opts = VersionCheckOptions {
        web_base: &server.uri(),
        api_base: &server.uri(),
        timeout: std::time::Duration::from_secs(10),
        token: None,
        offline: true,
    };
    let err = resolve_latest_version_with_options(&client, &opts)
        .await
        .expect_err("offline version check must fail without contacting server");
    assert!(
        err.to_string().contains("JUSTUI_OFFLINE"),
        "unexpected offline error: {err}"
    );
    assert_eq!(
        server.received_requests().await.unwrap().len(),
        0,
        "offline mode must make zero HTTP requests"
    );
}

#[tokio::test]
async fn test_resolve_latest_version_times_out_strategy_2() {
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    let server = MockServer::start().await;
    // Force Strategy 1 redirect lookup to fail so execution enters Strategy 2.
    Mock::given(method("HEAD"))
        .and(path("/infinitedim/justui/releases/latest"))
        .respond_with(ResponseTemplate::new(500))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/infinitedim/justui/releases/latest"))
        .respond_with(ResponseTemplate::new(500))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/repos/infinitedim/justui/releases/latest"))
        .respond_with(
            ResponseTemplate::new(200)
                .set_delay(std::time::Duration::from_millis(500))
                .set_body_json(serde_json::json!({
                    "tag_name": "v9.9.9",
                    "html_url": "https://example.com/rel9",
                    "assets": []
                })),
        )
        .mount(&server)
        .await;

    let client = reqwest::Client::builder().build().unwrap();
    let opts = VersionCheckOptions {
        web_base: &server.uri(),
        api_base: &server.uri(),
        timeout: std::time::Duration::from_millis(100),
        token: Some("dummy-token"),
        offline: false,
    };
    let res = resolve_latest_version_with_options(&client, &opts).await;
    assert!(
        res.is_err(),
        "Strategy 2 must enforce timeout instead of succeeding after delay"
    );
    let requests = server.received_requests().await.unwrap();
    let hit_strategy_2 = requests.iter().any(|req| {
        req.url.path() == "/repos/infinitedim/justui/releases/latest"
            && req
                .headers
                .get("authorization")
                .and_then(|v| v.to_str().ok())
                == Some("Bearer dummy-token")
    });
    assert!(
        hit_strategy_2,
        "expected Strategy 2 authenticated API request to run before timing out"
    );
}

#[test]
fn test_version_check_timeout_is_ten_seconds_and_client_builds() {
    assert_eq!(VERSION_CHECK_TIMEOUT, std::time::Duration::from_secs(10));
    assert!(build_api_client().is_ok());
}

#[test]
fn test_validate_repo_name() {
    assert_eq!(
        validate_repo_name("infinitedim/justui").unwrap(),
        "infinitedim/justui"
    );
    assert_eq!(
        validate_repo_name("org-1/my_repo.rs").unwrap(),
        "org-1/my_repo.rs"
    );
    for invalid in [
        "",
        "owner",
        "owner/",
        "/repo",
        "../repo",
        "owner/..",
        "./repo",
        "owner/.",
        "owner/repo?x=1",
        "owner/repo#frag",
        "owner/repo/extra",
        "owner/repo ",
        " owner/repo",
    ] {
        assert!(
            validate_repo_name(invalid).is_err(),
            "expected invalid JUSTUI_REPO rejection for {invalid:?}"
        );
    }
}

#[tokio::test]
async fn test_strategy_2_does_not_follow_redirect_or_leak_authorization() {
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    let server = MockServer::start().await;
    Mock::given(method("HEAD"))
        .and(path("/infinitedim/justui/releases/latest"))
        .respond_with(ResponseTemplate::new(500))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/infinitedim/justui/releases/latest"))
        .respond_with(ResponseTemplate::new(500))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/repos/infinitedim/justui/releases/latest"))
        .respond_with(
            ResponseTemplate::new(302)
                .insert_header("Location", format!("{}/leaked", server.uri())),
        )
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/leaked"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
            "tag_name": "v9.9.9",
            "html_url": "https://example.com/rel9",
            "assets": []
        })))
        .mount(&server)
        .await;

    let api_client = build_api_client().unwrap();
    let opts = VersionCheckOptions {
        web_base: &server.uri(),
        api_base: &server.uri(),
        timeout: std::time::Duration::from_secs(2),
        token: Some("secret-test-token"),
        offline: false,
    };
    let res = resolve_latest_version_with_options(&api_client, &opts).await;
    assert!(res.is_err(), "redirect response must not be followed");
    let requests = server.received_requests().await.unwrap();
    assert!(
        requests.iter().all(|req| req.url.path() != "/leaked"),
        "authenticated API client must not follow redirects to /leaked"
    );
}

#[test]
fn test_parse_tag_from_location_rejects_traversal_and_control_chars() {
    for bad in [
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0/../evil",
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0/extra",
        "https://github.com/infinitedim/justui/releases/tag//v1.0.0",
        "https://github.com/infinitedim/justui/releases/tag/vv1.0.0",
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0 ",
        "https://github.com/infinitedim/justui/releases/tag/ v1.0.0",
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0\r\n",
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0\0",
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0\\evil",
        "https://github.com/infinitedim/justui/releases/tag/v1.0.0%2f..",
        "https://evil.com/eviltag/v1.0.0",
        "https://github.com/infinitedim/justui/releases/tag/not-semver",
    ] {
        assert_eq!(
            parse_tag_from_location(bad),
            None,
            "expected invalid tag rejection for {bad:?}"
        );
    }
    assert_eq!(
        extract_repo_tag_from_location(
            "https://evil.com/infinitedim/justui/releases/tag/v1.2.3",
            "https://github.com",
            "infinitedim/justui",
        ),
        None
    );
    assert_eq!(
        extract_repo_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.2.3",
            "https://github.com",
            "infinitedim/justui",
        ),
        Some("v1.2.3".to_string())
    );
    assert_eq!(
        extract_repo_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.0.0?next=/tag/v2.0.0",
            "https://github.com",
            "infinitedim/justui",
        ),
        Some("v1.0.0".to_string())
    );
    assert_eq!(
        extract_repo_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.0.0#/tag/v9.9.9",
            "https://github.com",
            "infinitedim/justui",
        ),
        Some("v1.0.0".to_string())
    );
    assert_eq!(
        extract_repo_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.0.0/extra/tag/v2.0.0",
            "https://github.com",
            "infinitedim/justui",
        ),
        None
    );
    assert_eq!(
        parse_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.0.0?next=/tag/v2.0.0",
        ),
        Some("v1.0.0".to_string())
    );
    assert_eq!(
        parse_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.0.0#/tag/v9.9.9",
        ),
        Some("v1.0.0".to_string())
    );
    assert_eq!(
        parse_tag_from_location(
            "https://github.com/infinitedim/justui/releases/tag/v1.0.0/extra/tag/v2.0.0",
        ),
        None
    );
}

#[test]
fn test_pinned_release_url_rejects_unpinned_and_http() {
    let valid = "https://github.com/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz";
    assert!(
        validate_pinned_release_url(
            valid,
            "infinitedim/justui",
            "v1.2.3",
            Some("justui-x86_64-unknown-linux-gnu.tar.gz"),
        )
        .is_ok()
    );

    for bad in [
        "http://github.com/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://evil.com/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://github.com@evil.com/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://github.com:8443/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://github.com/other/repo/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://github.com/infinitedim/justui/releases/download/v1.2.3/other.tar.gz",
        "https://github.com/infinitedim/justui/releases/download/v1.2.3/sub/justui-x86_64-unknown-linux-gnu.tar.gz",
        "https://github.com/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz?x=1",
        "https://github.com/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz#frag",
        "https://github.com/infinitedim/justui/releases/download/v1.2.3/%2e%2e",
        "http://127.0.0.1:8080/infinitedim/justui/releases/download/v1.2.3/justui-x86_64-unknown-linux-gnu.tar.gz",
    ] {
        assert!(
            validate_pinned_release_url(
                bad,
                "infinitedim/justui",
                "v1.2.3",
                Some("justui-x86_64-unknown-linux-gnu.tar.gz"),
            )
            .is_err(),
            "expected pinned URL rejection for {bad}"
        );
    }

    let release = GitHubRelease {
        tag_name: "v9.9.9".to_string(),
        html_url: "https://github.com/infinitedim/justui/releases/tag/v9.9.9".to_string(),
        body: None,
        assets: vec![GitHubAsset {
            name: "justui-x86_64-unknown-linux-gnu.tar.gz".to_string(),
            browser_download_url: "https://evil.example/justui-x86_64-unknown-linux-gnu.tar.gz"
                .to_string(),
        }],
    };
    assert!(
        plan_upgrade_for_repo(
            "0.1.0",
            &release,
            false,
            false,
            "linux",
            "x86_64",
            "infinitedim/justui",
        )
        .is_err()
    );
}

#[tokio::test]
async fn test_download_and_unpack_for_release_rejects_unpinned_url() {
    let client = http_client::make_client().unwrap();
    let err = download_and_unpack_for_release_async(
        &client,
        "http://127.0.0.1:9/justui-x86_64-unknown-linux-gnu.tar.gz",
        "infinitedim/justui",
        "v1.2.3",
    )
    .await
    .expect_err("unpinned http download URL must be rejected");
    assert!(err.to_string().contains("non-https"));
}

#[tokio::test]
async fn test_download_retries_5xx_and_uses_shared_user_agent() {
    use sha2::{Digest, Sha256};
    use std::sync::Arc;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, Request, Respond, ResponseTemplate};

    struct FlakyRespond {
        hits: Arc<AtomicUsize>,
        body: Vec<u8>,
    }
    impl Respond for FlakyRespond {
        fn respond(&self, _request: &Request) -> ResponseTemplate {
            let n = self.hits.fetch_add(1, Ordering::SeqCst);
            if n == 0 {
                ResponseTemplate::new(502)
            } else {
                ResponseTemplate::new(200).set_body_bytes(self.body.clone())
            }
        }
    }

    let (archive_bytes, fake_binary, _) = fake_release_archive();
    let manifest = format!(
        "{}  justui.tar.gz\n",
        hex::encode(Sha256::digest(&archive_bytes))
    );
    let archive_hits = Arc::new(AtomicUsize::new(0));
    let manifest_hits = Arc::new(AtomicUsize::new(0));
    let server = MockServer::start().await;

    Mock::given(method("GET"))
        .and(path("/justui.tar.gz"))
        .respond_with(FlakyRespond {
            hits: Arc::clone(&archive_hits),
            body: archive_bytes,
        })
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/SHA256SUMS"))
        .respond_with(FlakyRespond {
            hits: Arc::clone(&manifest_hits),
            body: manifest.into_bytes(),
        })
        .mount(&server)
        .await;

    let client = http_client::make_client().unwrap();
    let unpacked = download_and_unpack_core_async(
        &client,
        &format!("{}/justui.tar.gz", server.uri()),
        &format!("{}/SHA256SUMS", server.uri()),
        "justui.tar.gz",
    )
    .await
    .expect("5xx responses should be retried and succeed");

    assert_eq!(unpacked, fake_binary);
    assert_eq!(archive_hits.load(Ordering::SeqCst), 2);
    assert_eq!(manifest_hits.load(Ordering::SeqCst), 2);

    let expected_ua = format!("justui/{}", env!("CARGO_PKG_VERSION"));
    let requests = server.received_requests().await.unwrap();
    for req in &requests {
        let ua = req.headers.get("user-agent").and_then(|v| v.to_str().ok());
        assert_eq!(ua, Some(expected_ua.as_str()));
    }
}

#[tokio::test]
async fn test_fetch_unauthenticated_api_rejects_invalid_tag() {
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/repos/infinitedim/justui/releases/latest"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
            "tag_name": "v1.0.0/../evil",
            "html_url": "https://github.com/infinitedim/justui/releases/tag/v1.0.0",
            "assets": []
        })))
        .mount(&server)
        .await;

    let client = build_api_client().unwrap();
    let err = fetch_unauthenticated_api(
        &client,
        &format!("{}/repos/infinitedim/justui/releases/latest", server.uri()),
        std::time::Duration::from_secs(2),
    )
    .await
    .expect_err("invalid semver tag from API must fail");
    assert!(err.to_string().contains("not valid semver"));
}

#[test]
fn test_verify_sha256_strict_manifest_validation() {
    use sha2::{Digest, Sha256};

    let data = b"archive-bytes";
    let hash = hex::encode(Sha256::digest(data));

    // Missing entry -> exit code 4
    let missing = verify_sha256(data, "", "justui.tar.gz").unwrap_err();
    assert_eq!(crate::errors::exit_code_for_error(&missing), 4);

    // Mismatch -> exit code 4
    let mismatch = verify_sha256(
        b"tampered",
        &format!("{hash}  justui.tar.gz\n"),
        "justui.tar.gz",
    )
    .unwrap_err();
    assert_eq!(crate::errors::exit_code_for_error(&mismatch), 4);

    // Duplicate entries (same hash and different hash) -> exit code 4
    let dup_same = format!("{hash}  justui.tar.gz\n{hash}  ./justui.tar.gz\n");
    assert_eq!(
        crate::errors::exit_code_for_error(
            &verify_sha256(data, &dup_same, "justui.tar.gz").unwrap_err()
        ),
        4
    );
    let dup_diff = format!("{hash}  justui.tar.gz\n{}  justui.tar.gz\n", "0".repeat(64));
    assert_eq!(
        crate::errors::exit_code_for_error(
            &verify_sha256(data, &dup_diff, "justui.tar.gz").unwrap_err()
        ),
        4
    );

    // Invalid hex lengths and non-hex chars -> exit code 4
    for bad_hash in [
        "a".repeat(63),
        "a".repeat(65),
        format!("{}z", "a".repeat(63)),
    ] {
        let err = verify_sha256(
            data,
            &format!("{bad_hash}  justui.tar.gz\n"),
            "justui.tar.gz",
        )
        .unwrap_err();
        assert_eq!(crate::errors::exit_code_for_error(&err), 4);
    }

    // Trailing field and multiple '*' rejected
    let trailing = format!("{hash}  justui.tar.gz extra\n");
    assert_eq!(
        crate::errors::exit_code_for_error(
            &verify_sha256(data, &trailing, "justui.tar.gz").unwrap_err()
        ),
        4
    );
    let multi_star = format!("{hash} **justui.tar.gz\n");
    assert!(verify_sha256(data, &multi_star, "justui.tar.gz").is_err());
}

#[test]
fn test_find_matching_asset_requires_platform_archive_ext() {
    let release = GitHubRelease {
        tag_name: "v1.0.0".to_string(),
        html_url: "https://github.com/infinitedim/justui/releases/tag/v1.0.0".to_string(),
        body: None,
        assets: vec![
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.tar.gz.sbom.json".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-unknown-linux-gnu.tar.gz.sbom.json".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.jsonl".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-unknown-linux-gnu.jsonl".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.pem".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-unknown-linux-gnu.pem".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.pub".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-unknown-linux-gnu.pub".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-unknown-linux-gnu.zip".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-unknown-linux-gnu.zip".to_string(),
            },
            GitHubAsset {
                name: "justui-x86_64-pc-windows-msvc.tar.gz".to_string(),
                browser_download_url: "https://github.com/infinitedim/justui/releases/download/v1.0.0/justui-x86_64-pc-windows-msvc.tar.gz".to_string(),
            },
        ],
    };
    assert!(find_matching_asset(&release, "linux", "x86_64", "x86_64-unknown-linux-gnu").is_none());
    assert!(find_matching_asset(&release, "windows", "x86_64", "x86_64-pc-windows-msvc").is_none());
}

#[test]
fn test_validate_elf_and_macho_headers() {
    // ELF checks
    assert!(validate_elf_for_target(&fake_elf64(2, 1, 2, 0x3e), "x86_64").is_ok());
    assert!(validate_elf_for_target(&fake_elf64(2, 1, 3, 0xb7), "aarch64").is_ok());
    assert!(validate_elf_for_target(&fake_elf64(1, 1, 2, 0x3e), "x86_64").is_err()); // 32-bit
    assert!(validate_elf_for_target(&fake_elf64(2, 2, 2, 0x3e), "x86_64").is_err()); // big-endian
    assert!(validate_elf_for_target(&fake_elf64(2, 1, 1, 0x3e), "x86_64").is_err()); // ET_REL
    assert!(validate_elf_for_target(&fake_elf64(2, 1, 0, 0x3e), "x86_64").is_err()); // ET_NONE
    assert!(validate_elf_for_target(&fake_elf64(2, 1, 3, 0xb7), "x86_64").is_err()); // arch mismatch
    assert!(validate_elf_for_target(&fake_elf64(2, 1, 3, 0x3e)[..32], "x86_64").is_err()); // < 64 bytes

    // PE minimum size check
    assert_eq!(
        crate::errors::exit_code_for_error(
            &validate_pe_amd64(&fake_pe_binary(0x8664)[..96]).unwrap_err()
        ),
        4
    );

    // Mach-O thin checks
    let x64_macho = fake_macho64(0x0100_0007, 2);
    let arm_macho = fake_macho64(0x0100_000c, 2);
    assert!(validate_macho_for_target(&x64_macho, "x86_64").is_ok());
    assert!(validate_macho_for_target(&arm_macho, "aarch64").is_ok());
    assert!(validate_macho_for_target(&arm_macho, "x86_64").is_err());
    assert!(validate_macho_for_target(&x64_macho, "aarch64").is_err());
    assert!(validate_macho_for_target(&fake_macho64(0x0100_0007, 6), "x86_64").is_err()); // MH_DYLIB
    assert!(validate_macho_for_target(&x64_macho[..16], "x86_64").is_err()); // truncated
    assert!(validate_macho_for_target(&[0xfe, 0xed, 0xfa, 0xcf, 0, 0, 0, 0], "x86_64").is_err());
    assert!(validate_macho_for_target(&[0xbe, 0xba, 0xfe, 0xca, 0, 0, 0, 1], "x86_64").is_err());

    // Java .class file colliding with FAT_MAGIC (0xcafebabe, minor=0, major=61)
    let mut java_class = vec![0u8; 64];
    java_class[0..4].copy_from_slice(&[0xca, 0xfe, 0xba, 0xbe]);
    java_class[4..8].copy_from_slice(&61u32.to_be_bytes());
    assert_eq!(
        crate::errors::exit_code_for_error(
            &validate_macho_for_target(&java_class, "x86_64").unwrap_err()
        ),
        4
    );

    // Valid fat binary with both slices
    let fat_both = fake_fat_macho(&[(0x0100_0007, x64_macho), (0x0100_000c, arm_macho.clone())]);
    assert!(validate_macho_for_target(&fat_both, "x86_64").is_ok());
    assert!(validate_macho_for_target(&fat_both, "aarch64").is_ok());

    // Fat binary missing target arch slice and empty fat header
    let fat_arm_only = fake_fat_macho(&[(0x0100_000c, arm_macho)]);
    assert!(validate_macho_for_target(&fat_arm_only, "x86_64").is_err());
    assert!(validate_macho_for_target(&fake_fat_macho(&[]), "x86_64").is_err());
}

#[test]
fn test_tar_rejects_non_regular_invalid_octal_and_traversal() {
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::io::Write;

    let pack = |entries: &[(&str, &[u8], u8, &[u8])]| -> Vec<u8> {
        let mut tar = Vec::new();
        for (name, size_field, typeflag, body) in entries {
            let mut header = [0u8; 512];
            header[..name.len()].copy_from_slice(name.as_bytes());
            header[124..124 + size_field.len()].copy_from_slice(size_field);
            header[156] = *typeflag;
            tar.extend_from_slice(&header);
            if !body.is_empty() {
                tar.extend_from_slice(body);
                let pad = (512 - (body.len() % 512)) % 512;
                tar.extend(std::iter::repeat_n(0u8, pad));
            }
        }
        tar.extend(std::iter::repeat_n(0u8, 1024));
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(&tar).unwrap();
        encoder.finish().unwrap()
    };

    for typeflag in *b"1256" {
        let gz = pack(&[("justui", b"00000000000 ", typeflag, b"")]);
        assert!(
            extract_binary_from_tar_gz(&gz, "justui").is_err(),
            "tar typeflag {typeflag:#x} must be rejected"
        );
    }

    for bad_size in [
        b"notoctal    ".as_slice(),
        b"           ".as_slice(),
        b"\x80\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x01".as_slice(),
    ] {
        let gz = pack(&[("justui", bad_size, b'0', b"")]);
        assert!(extract_binary_from_tar_gz(&gz, "justui").is_err());
    }

    for bad_name in ["../justui", "/justui", "a/../justui", "dir\\justui"] {
        assert!(!is_matching_archive_binary(bad_name, "justui"));
    }
    assert!(is_matching_archive_binary("justui", "justui"));
    assert!(is_matching_archive_binary("./justui", "justui"));
    assert!(is_matching_archive_binary("bin/justui", "justui"));
}

#[test]
fn test_handle_upgrade_action_propagates_errors() {
    let bad_tag_release = GitHubRelease {
        tag_name: "bad".to_string(),
        html_url: "https://github.com/infinitedim/justui/releases/tag/bad".to_string(),
        body: None,
        assets: vec![],
    };
    assert!(
        handle_upgrade_action(
            "0.1.0",
            &bad_tag_release,
            UpgradeAction::InvalidVersion {
                raw_tag: "bad".to_string(),
            },
        )
        .is_err()
    );
    assert!(
        handle_upgrade_action(
            "0.1.0",
            &bad_tag_release,
            UpgradeAction::NoMatchingAsset {
                target_version: "9.9.9".to_string(),
            },
        )
        .is_err()
    );
}

#[cfg(unix)]
#[test]
fn test_replace_executable_unix_atomic_and_preserves_mode() {
    use std::os::unix::fs::PermissionsExt;

    let dir = tempfile::tempdir().unwrap();
    let exe = dir.path().join("justui");
    std::fs::write(&exe, b"v1").unwrap();
    std::fs::set_permissions(&exe, std::fs::Permissions::from_mode(0o750)).unwrap();

    replace_executable_at(&exe, b"v2").unwrap();
    assert_eq!(std::fs::read(&exe).unwrap(), b"v2");
    assert_eq!(
        std::fs::metadata(&exe).unwrap().permissions().mode() & 0o777,
        0o750
    );
    assert!(!exe.with_extension("old").exists());

    // Replacing a directory fails and leaves it intact (no temp file left behind).
    let target_dir = dir.path().join("not_a_file");
    std::fs::create_dir(&target_dir).unwrap();
    assert!(replace_executable_at(&target_dir, b"v3").is_err());
    assert!(target_dir.is_dir());
    let leftovers: Vec<_> = std::fs::read_dir(dir.path())
        .unwrap()
        .filter_map(Result::ok)
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(leftovers.len(), 2);
}

#[test]
fn test_windows_old_exe_path_is_unique_sibling() {
    let p0 = windows_old_exe_path(std::path::Path::new("bin/justui.exe"), 4242, 0);
    assert_eq!(p0, std::path::PathBuf::from("bin/justui.exe.4242.old"));
    let p1 = windows_old_exe_path(std::path::Path::new("bin/justui.exe"), 4242, 1);
    assert_eq!(p1, std::path::PathBuf::from("bin/justui.exe.4242.1.old"));
}

#[tokio::test(flavor = "current_thread")]
async fn test_run_async_blocking_safe_on_current_thread_runtime() {
    let value = run_async_blocking(async { Ok::<_, anyhow::Error>(42) }).unwrap();
    assert_eq!(value, 42);
}
