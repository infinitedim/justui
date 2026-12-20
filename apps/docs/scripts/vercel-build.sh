#!/usr/bin/env bash
# Vercel build for apps/docs: the Flutter bridge bundle, then Next.js.
#
# Vercel has no Flutter SDK. The SDK release comes from .fvmrc ("stable" or
# an exact version) resolved through Flutter's official releases_linux.json
# (scripts/flutter-release.ts), which also lists the archive's SHA-256. The
# script reuses a cached bundle when the release and the bundle inputs did
# not change (scripts/flutter-cache-key.ts); otherwise it downloads the
# archive, checks its SHA-256, builds apps/showcase into public/flutter/
# and stores the result in the build cache. Any failure fails the deploy
# (owner decision): a deploy never ships silently without the bundle.
# Red zone: see .agents/rules/security.md.
set -euo pipefail

DOCS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUNDLE_DIR="${DOCS_DIR}/public/flutter"
# Vercel restores .next/cache between builds of the same project.
CACHE_ROOT="${DOCS_DIR}/.next/cache/flutter-bundle"
SDK_PARENT="${TMPDIR:-/tmp}/justui-flutter-sdk"

log() { printf 'vercel-build: %s\n' "$*"; }

ensure_tools() {
  local missing=()
  for tool in curl tar xz git unzip sha256sum; do
    command -v "${tool}" >/dev/null 2>&1 || missing+=("${tool}")
  done
  if [ "${#missing[@]}" -gt 0 ]; then
    if command -v dnf >/dev/null 2>&1; then
      log "installing ${missing[*]}"
      dnf install -y "${missing[@]}"
    else
      log "missing tools: ${missing[*]}"
      exit 1
    fi
  fi
}

# install_sdk <version> <url> <sha256>
install_sdk() {
  local root
  root="$(bash scripts/install-flutter.sh "${SDK_PARENT}" "$1" "$2" "$3")"
  # As root (Vercel), tar keeps the archive's owner, so git sees a checkout
  # owned by another user. The exception goes through the environment, so
  # no git config file is written.
  export GIT_CONFIG_COUNT=1
  export GIT_CONFIG_KEY_0="safe.directory"
  export GIT_CONFIG_VALUE_0="${root}"
  export FLUTTER_BIN="${root}/bin/flutter"
  "${FLUTTER_BIN}" --disable-analytics >/dev/null
  "${FLUTTER_BIN}" --version
}

# Pinned SHA-256 checksums from official oven-sh/bun bun-v1.5.0 SHASUMS256.txt.
BUN_PINNED_VERSION="1.5.0"
BUN_SHA256_X64="a88270d43012c3dd0bf41f1977af753851c383b179c889ae1dba822c43533b8e"
BUN_SHA256_AARCH64="24f0230bcb70747cf48920197a22ba4e057d67636381a3a764b6a77f7062f159"
BUN_TMP_DIR=""
BUN_RUN_DIR=""

cleanup_bun_tmp() {
  if [ -n "${BUN_TMP_DIR}" ]; then
    rm -rf "${BUN_TMP_DIR}"
  fi
  if [ -n "${BUN_RUN_DIR}" ]; then
    rm -rf "${BUN_RUN_DIR}"
  fi
}
trap cleanup_bun_tmp EXIT

# Vercel ignores packageManager for Bun and runs its container's Bun 1.x.
# Cache the official zip, verify its pinned SHA-256 on both cache miss and
# cache hit, then extract to a fresh directory before executing or mutating PATH.
ensure_bun_version() {
  local want have arch asset sha url cache_dir cached_zip extracted
  want="$(bun -e 'const p = await Bun.file("package.json").json(); console.log(String(p.packageManager ?? "").replace(/^bun@/, ""))')"
  have="$(bun --version)"
  log "Bun ${have} (packageManager: bun@${want})"
  if [ -z "${want}" ]; then
    log "missing packageManager bun@<version> in apps/docs/package.json"
    exit 1
  fi
  if [ "${have}" = "${want}" ]; then
    return 0
  fi
  if [ "${want}" != "${BUN_PINNED_VERSION}" ]; then
    log "no pinned SHA-256 checksum configured for bun@${want}"
    exit 1
  fi
  arch="$(uname -m)"
  case "${arch}" in
    x86_64|amd64)
      asset="bun-linux-x64.zip"
      sha="${BUN_SHA256_X64}"
      ;;
    aarch64|arm64)
      asset="bun-linux-aarch64.zip"
      sha="${BUN_SHA256_AARCH64}"
      ;;
    *)
      log "unsupported architecture for pinned Bun bootstrap: ${arch}"
      exit 1
      ;;
  esac
  ensure_tools
  cache_dir="${DOCS_DIR}/.next/cache/bun-${want}-${arch}"
  cached_zip="${cache_dir}/${asset}"
  if [ ! -f "${cached_zip}" ] || ! echo "${sha}  ${cached_zip}" | sha256sum -c - >/dev/null 2>&1; then
    url="https://github.com/oven-sh/bun/releases/download/bun-v${want}/${asset}"
    BUN_TMP_DIR="$(mktemp -d)"
    local stage_zip="${BUN_TMP_DIR}/${asset}"
    log "downloading ${asset} for bun@${want}"
    curl --proto '=https' --tlsv1.2 -fsSL --max-time 120 --max-filesize 157286400 "${url}" -o "${stage_zip}"
    echo "${sha}  ${stage_zip}" | sha256sum -c - >&2
    mkdir -p "${cache_dir}"
    mv -f "${stage_zip}" "${cached_zip}"
    rm -rf "${BUN_TMP_DIR}"
    BUN_TMP_DIR=""
  else
    log "bun zip cache hit (SHA-256 verified): ${cached_zip}"
  fi
  # Re-verify the cached zip immediately before extraction so a corrupted
  # or tampered cache entry can never execute.
  echo "${sha}  ${cached_zip}" | sha256sum -c - >&2
  BUN_RUN_DIR="$(mktemp -d)"
  unzip -q -o "${cached_zip}" -d "${BUN_RUN_DIR}"
  extracted="${BUN_RUN_DIR}/${asset%.zip}/bun"
  if [ ! -f "${extracted}" ] || [ -L "${extracted}" ]; then
    log "expected regular bun binary missing from ${asset}"
    exit 1
  fi
  chmod 0755 "${extracted}"
  export PATH="${BUN_RUN_DIR}/${asset%.zip}:${PATH}"
  have="$(bun --version)"
  log "active Bun ${have}"
  if [ "${have}" != "${want}" ]; then
    log "Bun ${have} still does not match packageManager bun@${want}"
    exit 1
  fi
}

main() {
  cd "${DOCS_DIR}"
  ensure_bun_version
  local version url sha key
  local release
  release="$(bun scripts/flutter-release.ts)"
  read -r version url sha <<<"${release}"
  if [ -z "${sha:-}" ]; then
    log "could not resolve the Flutter release"
    exit 1
  fi
  log "Flutter ${version} (from .fvmrc via releases_linux.json)"
  key="$(bun scripts/flutter-cache-key.ts "${version}")"
  local cached="${CACHE_ROOT}/${key}"
  if [ -f "${cached}/bundle.json" ]; then
    log "cache hit ${key}"
    rm -rf "${BUNDLE_DIR}"
    mkdir -p "$(dirname "${BUNDLE_DIR}")"
    cp -R "${cached}" "${BUNDLE_DIR}"
  else
    log "cache miss ${key}"
    ensure_tools
    install_sdk "${version}" "${url}" "${sha}"
    bun scripts/build-flutter.ts
    rm -rf "${CACHE_ROOT}"
    mkdir -p "${CACHE_ROOT}"
    cp -R "${BUNDLE_DIR}" "${cached}"
  fi
  # Checks the file list, every SHA-256 against bundle.json and the budget,
  # so a corrupted cache entry fails the build too.
  bun scripts/check-flutter-budget.ts
  bun run build
}

main "$@"
