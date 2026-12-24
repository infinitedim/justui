#!/usr/bin/env bash
# Installs the Flutter SDK that .fvmrc names into <dest> and prints the SDK
# root on stdout (progress goes to stderr).
#
#   install-flutter.sh <dest> [<version> <url> <sha256>]
#
# Without a release, it resolves .fvmrc ("stable" or an exact version)
# through Flutter's official releases_linux.json (flutter-release.ts). The
# archive must match the SHA-256 the index lists, or the script fails. Used
# by vercel-build.sh and by CI (third-party setup actions are not usable
# under the repo's full-SHA pinning policy). If FLUTTER_ARCHIVE_CACHE_DIR is
# set, the verified archive is cached there and copied to a private directory
# for SHA-256 verification before extraction.
# Red zone: security.md.
set -euo pipefail

DEST="${1:?usage: install-flutter.sh <dest> [<version> <url> <sha256>]}"
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CACHE_DIR="${FLUTTER_ARCHIVE_CACHE_DIR:-}"
stage_archive=""
archive=""
private_dir=""

log() { printf 'install-flutter: %s\n' "$*" >&2; }

cleanup() {
  if [ -n "${stage_archive}" ]; then
    rm -f -- "${stage_archive}"
  fi
  if [ -n "${archive}" ]; then
    rm -f -- "${archive}"
  fi
  if [ -n "${private_dir}" ]; then
    rm -rf -- "${private_dir}"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

is_valid_version() {
  local LC_ALL=C
  [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

is_valid_sha256() {
  local LC_ALL=C
  [[ "$1" =~ ^[0-9a-f]{64}$ ]]
}

if [ "$#" -ge 4 ]; then
  version="$2" url="$3" sha="$4"
else
  release="$(bun "${SCRIPTS_DIR}/flutter-release.ts")"
  read -r version url sha <<<"${release}"
fi
if [ -z "${sha:-}" ]; then
  log "could not resolve the Flutter release"
  exit 1
fi
if ! is_valid_version "${version}"; then
  log "invalid Flutter version"
  exit 1
fi
if ! is_valid_sha256 "${sha}"; then
  log "invalid SHA-256 checksum"
  exit 1
fi
if [[ "${url}" != https://* ]]; then
  log "invalid Flutter release URL scheme (expected https://)"
  exit 1
fi

extract_archive() {
  local src="$1"
  rm -rf -- "${DEST}"
  mkdir -p -- "${DEST}"
  tar -xJf "${src}" -C "${DEST}"
}

cache_archive=""
if [ -n "${CACHE_DIR}" ]; then
  dest_real="$(realpath -m -- "${DEST}")"
  cache_real="$(realpath -m -- "${CACHE_DIR}")"
  if [ "${dest_real}" = "/" ] || [ "${cache_real}" = "/" ] || [ "${cache_real}" = "${dest_real}" ] || [[ "${cache_real}" == "${dest_real}/"* ]] || [[ "${dest_real}" == "${cache_real}/"* ]]; then
    log "DEST and FLUTTER_ARCHIVE_CACHE_DIR must be disjoint non-root paths"
    exit 1
  fi
  cache_archive="${CACHE_DIR}/flutter-${version}-${sha}.tar.xz"
  if [ -L "${cache_archive}" ]; then
    log "warning: cached archive is a symlink; removing and re-downloading"
    rm -f -- "${cache_archive}"
  elif [ -e "${cache_archive}" ] && [ ! -f "${cache_archive}" ]; then
    log "cached archive path is not a regular file"
    exit 1
  elif [ -f "${cache_archive}" ]; then
    private_dir="$(mktemp -d)"
    chmod 0700 -- "${private_dir}"
    private_copy="${private_dir}/flutter.tar.xz"
    cp -- "${cache_archive}" "${private_copy}"
    if printf '%s  %s\n' "${sha}" "${private_copy}" | sha256sum -c - >&2; then
      log "using verified cached archive"
      extract_archive "${private_copy}"
      printf '%s\n' "${DEST}/flutter"
      exit 0
    fi
    rm -rf -- "${private_dir}"
    private_dir=""
    log "warning: cached archive failed SHA-256 verification; removing and re-downloading"
    rm -f -- "${cache_archive}"
  fi
fi

archive="${DEST}/flutter.tar.xz"
rm -rf -- "${DEST}"
mkdir -p -- "${DEST}"
log "downloading Flutter ${version}"
curl --proto '=https' --tlsv1.2 -fsSL -o "${archive}" -- "${url}"
printf '%s  %s\n' "${sha}" "${archive}" | sha256sum -c - >&2

# Extract from the private verified download before publishing to the cache dir
# so a concurrent cache writer cannot swap the archive before tar reads it.
tar -xJf "${archive}" -C "${DEST}"
if [ -n "${cache_archive}" ]; then
  mkdir -p -- "${CACHE_DIR}"
  stage_archive="$(mktemp -- "${CACHE_DIR}/.flutter-${version}-${sha}.XXXXXX")"
  mv -f -- "${archive}" "${stage_archive}"
  archive=""
  mv -Tf -- "${stage_archive}" "${cache_archive}"
  stage_archive=""
else
  rm -f -- "${archive}"
  archive=""
fi
printf '%s\n' "${DEST}/flutter"
