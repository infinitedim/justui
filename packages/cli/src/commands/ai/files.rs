//! Fixed output names, guarded project reads and edit-aware atomic publication.

use crate::errors::CliError;
use crate::utils::path_guard::{ProjectRelPath, Sha256Hex, atomic_write, safe_join};
use anyhow::{Context, Result, ensure};
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};

pub(super) fn path(name: &str) -> Result<PathBuf> {
    Ok(safe_join(Path::new("."), &ProjectRelPath::new(name)?)?)
}

const LIMIT: u64 = 2 * 1024 * 1024;

pub(super) fn read(file: &Path) -> Result<Option<String>> {
    let meta = match file.symlink_metadata() {
        Ok(meta) => meta,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error.into()),
    };
    ensure!(
        meta.is_file(),
        "expected a regular file at {}",
        file.display()
    );

    let mut body = String::new();
    std::fs::File::open(file)?
        .take(LIMIT + 1)
        .read_to_string(&mut body)?;
    ensure!(
        body.len() as u64 <= LIMIT,
        "file too large: {}",
        file.display()
    );
    Ok(Some(body))
}

#[derive(serde::Serialize)]
pub(super) struct Outcome {
    pub path: &'static str,
    pub status: &'static str,
}

const MARKER: &str = "<!-- justui-ai v1 sha256=";

fn managed(content: &str) -> bool {
    let Some((header, body)) = content.split_once('\n') else {
        return false;
    };
    let Some(digest) = header
        .strip_prefix(MARKER)
        .and_then(|s| s.strip_suffix(" -->"))
    else {
        return false;
    };
    Sha256Hex::from_bytes(body.as_bytes()).as_str() == digest
}

fn conflict(dest: &Path) -> anyhow::Error {
    CliError::Conflict {
        path: dest.file_name().map(PathBuf::from).unwrap_or_default(),
        message: "preserved user content. Back it up and move it before regenerating".to_owned(),
    }
    .into()
}

pub(in crate::commands) struct Output {
    outcome: Outcome,
    previous: Option<String>,
    rendered: String,
}

impl Output {
    fn prepare(name: &'static str, body: &str, bootstrap: bool) -> Result<Self> {
        let dest = path(name)?;
        let hash = Sha256Hex::from_bytes(body.as_bytes());
        let rendered = format!("{MARKER}{} -->\n{body}", hash.as_str());
        ensure!(
            rendered.len() as u64 <= LIMIT,
            "{name} exceeds the reference size limit"
        );
        if dest.is_dir() && !bootstrap {
            return Err(conflict(&dest));
        }
        let previous = read(&dest)?;
        let status = match previous.as_deref() {
            None => "created",
            Some(old) if old == rendered => "unchanged",
            Some(_) if bootstrap => "skipped",
            Some(old) if managed(old) => "updated",
            Some(_) => return Err(conflict(&dest)),
        };
        Ok(Self {
            outcome: Outcome { path: name, status },
            previous,
            rendered,
        })
    }

    fn persist(self) -> Result<Outcome> {
        let dest = path(self.outcome.path)?;
        match self.outcome.status {
            "created" => {
                let mut temp = tempfile::NamedTempFile::new_in(".")?;
                temp.write_all(self.rendered.as_bytes())?;
                temp.flush()?;
                temp.persist_noclobber(&dest).map_err(|error| {
                    if error.error.kind() == ErrorKind::AlreadyExists {
                        conflict(&dest)
                    } else {
                        error.error.into()
                    }
                })?;
            }
            "updated" => {
                if read(&dest)? != self.previous {
                    return Err(conflict(&dest));
                }
                atomic_write(&dest, self.rendered)?;
            }
            _ => {}
        }
        Ok(self.outcome)
    }
}

pub(super) fn prepare(
    outputs: impl IntoIterator<Item = (&'static str, String)>,
    bootstrap: bool,
) -> Result<Vec<Output>> {
    // Preflight all files before changing any of them. An interrupted batch can be retried.
    outputs
        .into_iter()
        .map(|(name, body)| Output::prepare(name, &body, bootstrap))
        .collect()
}

pub(super) fn publish(pending: Vec<Output>) -> Result<Vec<Outcome>> {
    pending
        .into_iter()
        .map(|file| {
            let name = file.outcome.path;
            file.persist().with_context(|| format!("writing {name}"))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn include_the_management_header_in_the_output_limit() {
        let body = "x".repeat(usize::try_from(LIMIT).expect("test limit fits usize"));
        assert!(Output::prepare("llms-full.txt", &body, false).is_err());
    }
}
