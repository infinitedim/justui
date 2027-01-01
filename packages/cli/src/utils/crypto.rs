//! Ed25519 signature verification and release signing helpers for the `JustUI` registry.

use anyhow::{Context, Result};
use ed25519_compact::{KeyPair, PublicKey, Seed, Signature};

/// Official `JustUI` registry public key (32 bytes).
pub const JUSTUI_REGISTRY_PUBKEY: &[u8; 32] = &[
    0xac, 0x56, 0x7d, 0xdc, 0x64, 0x3c, 0x1a, 0xc5, 0xd8, 0x4c, 0x20, 0x0f, 0x62, 0xe5, 0x8a, 0x6a,
    0x28, 0xc5, 0x3b, 0x63, 0x57, 0xc4, 0xdb, 0xa3, 0x7d, 0x9b, 0x27, 0x02, 0x01, 0xfd, 0x02, 0xe7,
];

/// Derives an Ed25519 `KeyPair` from a 64-character hex seed or a raw 32-byte seed string.
///
/// # Errors
/// Returns an error if the seed is neither 64 hex characters nor exactly 32 raw bytes.
pub fn keypair_from_seed_str(raw: &str) -> Result<KeyPair> {
    let trimmed = raw.trim();
    let seed_bytes: Vec<u8> =
        if trimmed.len() == 64 && trimmed.chars().all(|c| c.is_ascii_hexdigit()) {
            hex::decode(trimmed).context("decoding hex registry signing seed")?
        } else if trimmed.len() == 32 {
            trimmed.as_bytes().to_vec()
        } else {
            anyhow::bail!("registry signing seed must be 64 hex characters or 32 bytes");
        };

    let seed = Seed::from_slice(&seed_bytes).context("invalid Ed25519 signing seed length")?;
    Ok(KeyPair::from_seed(seed))
}

/// Signs content using the given `KeyPair` and returns a 128-character lowercase hex string.
pub fn sign_content(content: &[u8], keypair: &KeyPair) -> String {
    let signature = keypair.sk.sign(content, None);
    hex::encode(signature.as_ref())
}

/// Verifies that content matches an Ed25519 signature in hex format against a public key.
///
/// # Errors
/// Returns an error if the hex signature, public key, or cryptographic verification fails.
pub fn verify_signature(
    content: &[u8],
    signature_str: &str,
    pubkey_bytes: &[u8; 32],
) -> Result<()> {
    let clean_sig = signature_str.trim();
    let sig_bytes = hex::decode(clean_sig)
        .context("Invalid hex in registry signature (expected 128 hex characters)")?;

    let pk = PublicKey::from_slice(pubkey_bytes).context("Invalid Ed25519 public key")?;
    let sig = Signature::from_slice(&sig_bytes)
        .context("Invalid Ed25519 signature format (expected 64 bytes)")?;

    pk.verify(content, &sig).context(
        "Cryptographic signature verification failed! The registry index has been tampered with or is corrupted.",
    )?;

    Ok(())
}

/// Checks whether a registry URL is an official `JustUI` repository URL.
pub fn is_official_registry(url: &str) -> bool {
    let trimmed = url.trim().trim_end_matches('/');
    let Some(rest) = trimmed.strip_prefix("https://raw.githubusercontent.com/infinitedim/justui/")
    else {
        return false;
    };
    if rest.contains("..")
        || rest.contains(['?', '#', '\\', '%'])
        || rest.chars().any(char::is_whitespace)
    {
        return false;
    }
    let Some(tag) = rest
        .strip_prefix('v')
        .and_then(|s| s.strip_suffix("/registry"))
    else {
        return false;
    };
    !tag.is_empty()
        && tag.as_bytes()[0].is_ascii_digit()
        && tag
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_keypair_and_verification() {
        let test_seed = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";
        let keypair = keypair_from_seed_str(test_seed).unwrap();
        let mut pubkey = [0u8; 32];
        pubkey.copy_from_slice(keypair.pk.as_ref());

        let data = b"{\"version\": \"0.15.0\", \"components\": []}";
        let sig_hex = sign_content(data, &keypair);
        assert_eq!(sig_hex.len(), 128);

        // Valid signature verifies
        let verify_res = verify_signature(data, &sig_hex, &pubkey);
        assert!(verify_res.is_ok());

        // Tampered data fails verification
        let tampered_data = b"{\"version\": \"0.15.0\", \"components\": [\"malicious\"]}";
        let fail_res = verify_signature(tampered_data, &sig_hex, &pubkey);
        assert!(fail_res.is_err());
        let err_msg = fail_res.unwrap_err().to_string();
        assert!(err_msg.contains("tampered with"));

        // Invalid seeds fail cleanly
        assert!(keypair_from_seed_str("too-short").is_err());
        assert!(keypair_from_seed_str("z".repeat(64).as_str()).is_err());
        assert!(keypair_from_seed_str("JustUI-Test-32-Byte-Seed-Value!!").is_ok());
    }

    #[test]
    fn test_invalid_signature_formats() {
        let data = b"test payload";

        // Bad hex string
        let bad_hex = verify_signature(data, "not-valid-hex-zzz", JUSTUI_REGISTRY_PUBKEY);
        assert!(bad_hex.is_err());
        assert!(bad_hex.unwrap_err().to_string().contains("Invalid hex"));

        // Hex string but wrong length (not 64 bytes / 128 hex)
        let short_hex = verify_signature(data, "0011223344", JUSTUI_REGISTRY_PUBKEY);
        assert!(short_hex.is_err());
        assert!(
            short_hex
                .unwrap_err()
                .to_string()
                .contains("expected 64 bytes")
        );
    }

    #[test]
    fn test_is_official_registry() {
        assert!(!is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/main/registry"
        ));
        assert!(is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/v0.15.0/registry"
        ));
        assert!(is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/v0.15.0/registry/"
        ));
        assert!(is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/v0.15.0-beta.1/registry"
        ));
        assert!(!is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/vmain/registry"
        ));
        assert!(!is_official_registry("https://evil.com/registry"));
        assert!(!is_official_registry("/tmp/local-registry"));
        assert!(!is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/attacker-branch/registry"
        ));
        assert!(!is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/main/registry/../evil"
        ));
        assert!(!is_official_registry(
            "https://raw.githubusercontent.com/infinitedim/justui/v0.15.0/registry?x=1#y"
        ));
    }
}
