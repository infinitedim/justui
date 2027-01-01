//! Path safety, domain types, and atomic persistence guards.
//!
//! # Invariants
//! - `ProjectRelPath` never escapes the project root (`..` segments cannot escape).
//! - `safe_join` normalizes paths lexically and rejects symlinks anywhere in the path.
//! - `atomic_write` writes through a temporary file in the destination directory and persists atomically.

use std::ffi::OsStr;
use std::fmt;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use tempfile::NamedTempFile;
use thiserror::Error;

#[cfg(windows)]
const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;

/// Returns `true` if `segment` matches a Windows reserved device name (case-insensitive)
/// before its first `.` (e.g. `CON`, `nul.dart`, `COM1`, `lpt9.json`).
pub(crate) fn is_windows_reserved_name(segment: &str) -> bool {
    let stem = segment.split('.').next().unwrap_or(segment).trim_end();
    matches!(
        stem.to_ascii_uppercase().as_str(),
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    )
}

fn validate_raw_rel_str(raw: &str, full_path: &Path) -> Result<(), PathGuardError> {
    if raw.contains(['\\', ':', '\0']) {
        return Err(PathGuardError::InvalidPath(full_path.display().to_string()));
    }
    Ok(())
}

fn normalize_native_separators(raw: &str, sep: char) -> String {
    if sep == '\\' {
        raw.replace('\\', "/")
    } else {
        raw.to_string()
    }
}

fn validate_single_segment(segment: &str) -> Result<(), PathGuardError> {
    if segment.is_empty() || segment == "." || segment.contains('/') {
        return Err(PathGuardError::InvalidPath(segment.to_string()));
    }
    if segment == ".." {
        return Err(PathGuardError::PathEscape(segment.to_string()));
    }
    validate_normal_segment(OsStr::new(segment), Path::new(segment))
}

fn validate_normal_segment(seg: &OsStr, full_path: &Path) -> Result<(), PathGuardError> {
    let Some(s) = seg.to_str() else {
        return Err(PathGuardError::InvalidPath(full_path.display().to_string()));
    };
    if s.contains(['\\', ':', '\0']) || s.ends_with(['.', ' ']) || is_windows_reserved_name(s) {
        return Err(PathGuardError::InvalidPath(full_path.display().to_string()));
    }
    Ok(())
}

fn is_symlink_or_reparse_point(meta: &std::fs::Metadata) -> bool {
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt as _;
        if (meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT) != 0 {
            return true;
        }
    }
    false
}

pub(crate) fn check_not_symlink(path: &Path) -> Result<(), PathGuardError> {
    match std::fs::symlink_metadata(path) {
        Ok(meta) if is_symlink_or_reparse_point(&meta) => {
            Err(PathGuardError::SymlinkForbidden(path.display().to_string()))
        }
        Ok(_) => Ok(()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(source) => Err(PathGuardError::Io {
            path: path.to_path_buf(),
            source,
        }),
    }
}

/// Errors arising from path guard and atomic persistence operations.
#[derive(Debug, Error)]
pub enum PathGuardError {
    /// Attempted path escape via `..` or absolute path.
    #[error("path escapes project root: {0}")]
    PathEscape(String),

    /// Symlinks are strictly forbidden in target paths.
    #[error("symlink detected in path: {0}")]
    SymlinkForbidden(String),

    /// The relative path is empty or invalid.
    #[error("invalid relative path: {0}")]
    InvalidPath(String),

    /// Invalid sha256 hex string.
    #[error("invalid sha256 checksum: {0}")]
    InvalidHash(String),

    /// Underlying IO error.
    #[error("io error on {path}: {source}")]
    Io {
        path: PathBuf,
        #[source]
        source: std::io::Error,
    },
}

/// A validated relative path guaranteed to stay inside a project root.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct ProjectRelPath(PathBuf);

impl ProjectRelPath {
    /// Constructs and validates a slash-only `ProjectRelPath`.
    ///
    /// Rejects `\`, `:`, and `\0` before component parsing so Windows cannot
    /// split backslash-separated inputs into normal segments.
    ///
    /// # Errors
    /// Returns `PathGuardError::PathEscape` or `PathGuardError::InvalidPath` if the path
    /// is absolute, contains forbidden characters, is invalid UTF-8, or escapes via `..`.
    pub fn new(path: impl AsRef<Path>) -> Result<Self, PathGuardError> {
        let path = path.as_ref();
        if path.is_absolute() {
            return Err(PathGuardError::PathEscape(path.display().to_string()));
        }
        let Some(raw) = path.to_str() else {
            return Err(PathGuardError::InvalidPath(path.display().to_string()));
        };
        validate_raw_rel_str(raw, path)?;
        Self::parse_components(path)
    }

    fn parse_components(path: &Path) -> Result<Self, PathGuardError> {
        let mut depth: usize = 0;
        let mut normalized = PathBuf::new();

        for comp in path.components() {
            match comp {
                Component::Normal(c) => {
                    validate_normal_segment(c, path)?;
                    depth += 1;
                    normalized.push(c);
                }
                Component::CurDir => {}
                Component::ParentDir => {
                    if depth == 0 {
                        return Err(PathGuardError::PathEscape(path.display().to_string()));
                    }
                    depth -= 1;
                    normalized.pop();
                }
                Component::RootDir | Component::Prefix(_) => {
                    return Err(PathGuardError::PathEscape(path.display().to_string()));
                }
            }
        }

        if normalized.as_os_str().is_empty() {
            return Err(PathGuardError::InvalidPath("empty path".to_string()));
        }

        Ok(Self(normalized))
    }

    /// Constructs a `ProjectRelPath` from a path that may be absolute if it resides within `root`.
    ///
    /// Normalizes the OS path separator only on the `strip_prefix` result of an absolute path;
    /// relative inputs remain strictly slash-only.
    ///
    /// # Errors
    /// Returns `PathGuardError::PathEscape` if the path falls outside `root` or escapes via `..`,
    /// or `PathGuardError::InvalidPath` if the relative path is invalid.
    pub fn from_project_root(
        root: impl AsRef<Path>,
        path: impl AsRef<Path>,
    ) -> Result<Self, PathGuardError> {
        let root = root.as_ref();
        let path = path.as_ref();
        if path.is_absolute() {
            let rel = path
                .strip_prefix(root)
                .map_err(|_| PathGuardError::PathEscape(path.display().to_string()))?;
            let Some(raw) = rel.to_str() else {
                return Err(PathGuardError::InvalidPath(path.display().to_string()));
            };
            let normalized = normalize_native_separators(raw, std::path::MAIN_SEPARATOR);
            return Self::new(normalized);
        }
        Self::new(path)
    }

    /// Constructs a `ProjectRelPath` from a single validated normal path segment.
    ///
    /// # Errors
    /// Returns `PathGuardError::InvalidPath` or `PathGuardError::PathEscape` if `segment`
    /// is not a valid single normal segment.
    pub(crate) fn from_segment(segment: &str) -> Result<Self, PathGuardError> {
        validate_single_segment(segment)?;
        Ok(Self(PathBuf::from(segment)))
    }

    /// Appends a single validated normal path segment to this relative path.
    ///
    /// Rejects `/`, `\`, `:`, `\0`, empty segments, `.`, `..`, trailing `.` or space,
    /// and Windows reserved device names.
    ///
    /// # Errors
    /// Returns `PathGuardError::InvalidPath` or `PathGuardError::PathEscape` if `segment`
    /// is not a valid single normal segment.
    pub(crate) fn join_segment(&self, segment: &str) -> Result<Self, PathGuardError> {
        validate_single_segment(segment)?;
        let mut joined = self.0.clone();
        joined.push(segment);
        Ok(Self(joined))
    }

    /// Appends `suffix` to the final path segment (e.g. `".bak"`) and re-validates it.
    ///
    /// # Errors
    /// Returns `PathGuardError::InvalidPath` if `suffix` is empty, contains separators or
    /// forbidden characters, or yields an invalid final segment.
    pub(crate) fn with_suffix(&self, suffix: &str) -> Result<Self, PathGuardError> {
        if suffix.is_empty() || suffix.contains(['/', '\\', ':', '\0']) {
            return Err(PathGuardError::InvalidPath(suffix.to_string()));
        }
        let Some(file_name) = self.0.file_name().and_then(OsStr::to_str) else {
            return Err(PathGuardError::InvalidPath(self.0.display().to_string()));
        };
        let next_name = format!("{file_name}{suffix}");
        let mut updated = self.0.clone();
        updated.set_file_name(&next_name);
        validate_normal_segment(OsStr::new(&next_name), &updated)?;
        Ok(Self(updated))
    }

    /// Returns the underlying normalized `Path`.
    #[must_use]
    pub fn as_path(&self) -> &Path {
        &self.0
    }
}

impl AsRef<Path> for ProjectRelPath {
    fn as_ref(&self) -> &Path {
        &self.0
    }
}

impl fmt::Display for ProjectRelPath {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.0.display())
    }
}

/// A validated 64-character lowercase SHA-256 hex string.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Sha256Hex(String);

impl Sha256Hex {
    /// Validates and constructs a `Sha256Hex`.
    ///
    /// # Errors
    /// Returns `PathGuardError::InvalidHash` if not 64 valid hex characters.
    pub fn new(s: &str) -> Result<Self, PathGuardError> {
        let clean = s.trim().to_ascii_lowercase();
        if clean.len() != 64 || !clean.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err(PathGuardError::InvalidHash(s.to_string()));
        }
        Ok(Self(clean))
    }

    /// Computes the SHA-256 hash of bytes and returns a `Sha256Hex`.
    #[must_use]
    pub fn from_bytes(data: &[u8]) -> Self {
        use sha2::{Digest, Sha256};
        let mut hasher = Sha256::new();
        hasher.update(data);
        Self(hex::encode(hasher.finalize()))
    }

    /// Returns the hash string slice.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl AsRef<str> for Sha256Hex {
    fn as_ref(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for Sha256Hex {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.0)
    }
}

/// Safely joins a root path with a validated `ProjectRelPath`.
///
/// Ensures lexical normalization, rejects escaping root, and rejects symlinks in any existing path segments.
///
/// # Errors
/// Returns `PathGuardError::SymlinkForbidden` if symlinks are detected, or `PathGuardError::Io` on metadata failure.
pub fn safe_join(root: &Path, rel: &ProjectRelPath) -> Result<PathBuf, PathGuardError> {
    if !root.as_os_str().is_empty() && root != Path::new(".") {
        check_not_symlink(root)?;
    }

    let mut current = root.to_path_buf();

    for component in rel.as_path().components() {
        if let Component::Normal(seg) = component {
            current.push(seg);
            check_not_symlink(&current)?;
        }
    }

    Ok(current)
}

/// Atomically writes content to a destination file.
///
/// Writes through a `NamedTempFile` created in the destination's parent directory,
/// flushes to disk, and atomically persists it to `dest`.
///
/// # Errors
/// Returns `PathGuardError::Io` if temporary file creation, write, flush, or persistence fails.
pub fn atomic_write(dest: &Path, content: impl AsRef<[u8]>) -> Result<(), PathGuardError> {
    let parent = match dest.parent() {
        Some(p) if !p.as_os_str().is_empty() => p,
        _ => Path::new("."),
    };
    if !parent.exists() {
        std::fs::create_dir_all(parent).map_err(|source| PathGuardError::Io {
            path: parent.to_path_buf(),
            source,
        })?;
    }

    let mut temp = NamedTempFile::new_in(parent).map_err(|source| PathGuardError::Io {
        path: parent.to_path_buf(),
        source,
    })?;

    temp.write_all(content.as_ref())
        .map_err(|source| PathGuardError::Io {
            path: temp.path().to_path_buf(),
            source,
        })?;

    temp.flush().map_err(|source| PathGuardError::Io {
        path: temp.path().to_path_buf(),
        source,
    })?;

    temp.as_file()
        .sync_all()
        .map_err(|source| PathGuardError::Io {
            path: temp.path().to_path_buf(),
            source,
        })?;

    temp.persist(dest).map_err(|e| PathGuardError::Io {
        path: dest.to_path_buf(),
        source: e.error,
    })?;

    Ok(())
}

#[cfg(test)]
#[path = "path_guard_tests.rs"]
mod tests;
