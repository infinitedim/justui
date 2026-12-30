#!/usr/bin/env sh
set -e

NL='
'
CR=$(printf '\r')

is_valid_repo() {
  case "$1" in
    *"$NL"*|""|/*|*/|*/*/*|./*|*/.|../*|*/..) return 1 ;;
  esac
  printf '%s\n' "$1" | LC_ALL=C grep -Eq '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$'
}

is_valid_version() {
  case "$1" in
    *"$NL"*|"") return 1 ;;
  esac
  printf '%s\n' "$1" | LC_ALL=C grep -Eq '^v?(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?(\+[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$'
}

parse_tag_from_json() {
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$1" | jq -r '.tag_name // empty' 2>/dev/null || true
  elif command -v python3 >/dev/null 2>&1; then
    printf '%s' "$1" | python3 -c 'import json, sys; d = json.load(sys.stdin); v = d.get("tag_name"); print(v if isinstance(v, str) else "")' 2>/dev/null || true
  else
    printf '%s\n' "$1" | grep '"tag_name"' | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1 | tr -d '\r' || true
  fi
}

REPO="${JUSTUI_REPO:-infinitedim/justui}"
if ! is_valid_repo "$REPO"; then
  echo "Error: Invalid JUSTUI_REPO value '$REPO'. Expected owner/repo." >&2
  exit 1
fi

BINARY_NAME="justui"
INSTALL_DIR="${JUSTUI_INSTALL_DIR:-$HOME/.local/bin}"

OS=$(uname -s | tr '[:upper:]' '[:lower:]')
ARCH=$(uname -m)

case "$ARCH" in
  x86_64)  ARCH="x86_64" ;;
  aarch64|arm64) ARCH="aarch64" ;;
  *) echo "Unsupported architecture: $ARCH" >&2; exit 1 ;;
esac

case "$OS" in
  linux)  TARGET="${ARCH}-unknown-linux-gnu" ;;
  darwin) TARGET="${ARCH}-apple-darwin" ;;
  *) echo "Unsupported OS: $OS. Use install.ps1 on Windows." >&2; exit 1 ;;
esac

VERSION="${JUSTUI_VERSION:-}"
if [ -n "$VERSION" ] && [ "$VERSION" != "latest" ]; then
  if ! is_valid_version "$VERSION"; then
    echo "Error: Invalid JUSTUI_VERSION value '$VERSION'. Expected semver (e.g. v0.16.0)." >&2
    exit 1
  fi
fi

if [ -z "$VERSION" ] || [ "$VERSION" = "latest" ]; then
  # 1. Primary: 302 redirect resolution (rate-limit free)
  EFFECTIVE_URL=$(curl --proto '=https' --proto-redir '=https' --tlsv1.2 -fsSL -o /dev/null -w "%{url_effective}" \
    "https://github.com/$REPO/releases/latest" 2>/dev/null || true)
  case "$EFFECTIVE_URL" in
    "https://github.com/${REPO}/releases/tag/"*)
      RAW_TAG="${EFFECTIVE_URL#https://github.com/${REPO}/releases/tag/}"
      RAW_TAG=$(printf '%s' "$RAW_TAG" | sed 's#[?#].*##' | sed 's#/$##')
      if is_valid_version "$RAW_TAG"; then
        VERSION="$RAW_TAG"
      else
        VERSION=""
      fi
      ;;
    *)
      VERSION=""
      ;;
  esac

  # 2. Fallback: Authenticated API if GITHUB_TOKEN is set (stdin config avoids cmdline leak; no -L avoids redirect leak)
  if [ -z "$VERSION" ] && [ -n "$GITHUB_TOKEN" ]; then
    case "$GITHUB_TOKEN" in
      *"$NL"*|*"$CR"*|*'"'*|*'\'*)
        echo "Error: GITHUB_TOKEN contains invalid characters." >&2
        exit 1
        ;;
    esac
    API_BODY=$(printf 'header = "Authorization: Bearer %s"\n' "$GITHUB_TOKEN" \
      | curl --proto '=https' --tlsv1.2 -fsS -K - \
        "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null || true)
    if [ -n "$API_BODY" ]; then
      CANDIDATE=$(parse_tag_from_json "$API_BODY")
      if [ -n "$CANDIDATE" ]; then
        if ! is_valid_version "$CANDIDATE"; then
          echo "Error: Release tag '$CANDIDATE' from GitHub API is not valid semver." >&2
          exit 1
        fi
        VERSION="$CANDIDATE"
      fi
    fi
  fi

  # 3. Last resort: Unauthenticated API
  if [ -z "$VERSION" ]; then
    API_BODY=$(curl --proto '=https' --tlsv1.2 -fsS \
      "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null || true)
    if [ -n "$API_BODY" ]; then
      CANDIDATE=$(parse_tag_from_json "$API_BODY")
      if [ -n "$CANDIDATE" ]; then
        if ! is_valid_version "$CANDIDATE"; then
          echo "Error: Release tag '$CANDIDATE' from GitHub API is not valid semver." >&2
          exit 1
        fi
        VERSION="$CANDIDATE"
      fi
    fi
  fi
fi

# Guard assertion: abort if $VERSION is empty, equals "latest", or fails strict semver
if [ -z "$VERSION" ] || [ "$VERSION" = "latest" ] || ! is_valid_version "$VERSION"; then
  echo "Error: Could not determine valid latest version for $REPO." >&2
  echo "Please specify a version manually: JUSTUI_VERSION=vX.Y.Z sh install.sh" >&2
  exit 1
fi

case "$VERSION" in
  v*) ;;
  *) VERSION="v$VERSION" ;;
esac

ARCHIVE="justui-${TARGET}.tar.gz"
URL="https://github.com/${REPO}/releases/download/${VERSION}/${ARCHIVE}"

echo "Installing JustUI CLI ${VERSION} for ${TARGET}..."

TMP=$(mktemp -d)
STAGE=""
cleanup() {
  rm -rf "$TMP"
  if [ -n "$STAGE" ]; then
    rm -f "$STAGE"
  fi
}
trap cleanup EXIT

curl --proto '=https' --proto-redir '=https' --tlsv1.2 -fsSL "$URL" -o "$TMP/$ARCHIVE"

MANIFEST_URL="https://github.com/${REPO}/releases/download/${VERSION}/SHA256SUMS"
if ! curl --proto '=https' --proto-redir '=https' --tlsv1.2 -fsSL "$MANIFEST_URL" -o "$TMP/SHA256SUMS"; then
  echo "Error: Failed to download checksum manifest (SHA256SUMS) from $MANIFEST_URL." >&2
  echo "Integrity verification cannot be bypassed. Aborting installation." >&2
  exit 1
fi

EXPECTED_HASHES=$(awk -v target="$ARCHIVE" '
  { gsub(/\r/, "") }
  NF == 2 && ($2 == target || $2 == "*"target || $2 == "./"target || $2 == "*./"target) { print tolower($1) }
' "$TMP/SHA256SUMS")

MATCH_COUNT=$(printf '%s\n' "$EXPECTED_HASHES" | awk 'NF { c++ } END { print c + 0 }')
if [ "$MATCH_COUNT" -eq 0 ]; then
  echo "Error: Archive \"$ARCHIVE\" not found in SHA256SUMS manifest. Aborting installation." >&2
  exit 1
fi
if [ "$MATCH_COUNT" -gt 1 ]; then
  echo "Error: Duplicate entries for \"$ARCHIVE\" in SHA256SUMS manifest. Aborting installation." >&2
  exit 1
fi

EXPECTED_HASH=$(printf '%s\n' "$EXPECTED_HASHES" | awk 'NF { print; exit }')
if ! printf '%s\n' "$EXPECTED_HASH" | LC_ALL=C grep -Eq '^[0-9a-f]{64}$'; then
  echo "Error: Invalid SHA-256 digest for \"$ARCHIVE\" in SHA256SUMS manifest. Aborting installation." >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  ACTUAL_HASH=$(sha256sum "$TMP/$ARCHIVE" | awk '{print $1}')
elif command -v shasum >/dev/null 2>&1; then
  ACTUAL_HASH=$(shasum -a 256 "$TMP/$ARCHIVE" | awk '{print $1}')
elif command -v openssl >/dev/null 2>&1; then
  ACTUAL_HASH=$(openssl dgst -sha256 "$TMP/$ARCHIVE" | sed -e 's/.*= *//' | awk '{print $1}')
else
  echo "Error: No SHA-256 utility found. Please install sha256sum, shasum, or openssl." >&2
  exit 1
fi
ACTUAL_HASH=$(printf '%s' "$ACTUAL_HASH" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')

if ! printf '%s\n' "$ACTUAL_HASH" | LC_ALL=C grep -Eq '^[0-9a-f]{64}$'; then
  echo "Security check failed: Could not compute valid SHA-256 digest for \"$ARCHIVE\"." >&2
  exit 1
fi

if [ "$EXPECTED_HASH" != "$ACTUAL_HASH" ]; then
  echo "Security check failed: Checksum mismatch for downloaded archive \"$ARCHIVE\"." >&2
  echo "  Expected: $EXPECTED_HASH" >&2
  echo "  Got:      $ACTUAL_HASH" >&2
  echo "The download might be corrupted or tampered with. Aborting installation." >&2
  exit 1
fi

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  echo "Verifying build provenance attestation with gh CLI..."
  if ! gh attestation verify "$TMP/$ARCHIVE" --repo "$REPO"; then
    echo "Security check failed: gh attestation verification failed for \"$ARCHIVE\"." >&2
    echo "The download might be tampered with. Aborting installation." >&2
    exit 1
  fi
  echo "Attestation verified."
else
  echo "Attestation verification skipped (gh CLI not installed or logged in)."
fi

TAR_LIST="$TMP/tar_list"
tar -tzf "$TMP/$ARCHIVE" > "$TAR_LIST"
TAR_ENTRY=""
TAR_MATCHES=0
while IFS= read -r entry; do
  case "$entry" in
    /*|../*|*/../*|*/..|..|*\\*)
      echo "Security check failed: Archive contains unsafe path \"$entry\"." >&2
      exit 1
      ;;
    "$BINARY_NAME"|"./$BINARY_NAME")
      TAR_ENTRY="$entry"
      TAR_MATCHES=$((TAR_MATCHES + 1))
      ;;
  esac
done < "$TAR_LIST"

if [ "$TAR_MATCHES" -ne 1 ]; then
  echo "Security check failed: Expected exactly one \"$BINARY_NAME\" entry in archive (found $TAR_MATCHES)." >&2
  exit 1
fi

ENTRY_TYPE=$(tar -tvzf "$TMP/$ARCHIVE" "$TAR_ENTRY" | head -n 1 | cut -c1)
if [ "$ENTRY_TYPE" != "-" ]; then
  echo "Security check failed: Archive entry \"$TAR_ENTRY\" is not a regular file (type \"$ENTRY_TYPE\")." >&2
  exit 1
fi

mkdir -p "$TMP/extract"
tar -xzf "$TMP/$ARCHIVE" -C "$TMP/extract" "$TAR_ENTRY"
if [ ! -f "$TMP/extract/$BINARY_NAME" ] || [ -L "$TMP/extract/$BINARY_NAME" ]; then
  echo "Security check failed: Extracted \"$BINARY_NAME\" is missing or not a regular file." >&2
  exit 1
fi

mkdir -p "$INSTALL_DIR"
STAGE=$(mktemp "$INSTALL_DIR/.${BINARY_NAME}.XXXXXX")
cp "$TMP/extract/$BINARY_NAME" "$STAGE"
chmod 0755 "$STAGE"
mv -f "$STAGE" "$INSTALL_DIR/$BINARY_NAME"
STAGE=""

echo "Installed to $INSTALL_DIR/$BINARY_NAME"

case ":$PATH:" in
  *":$INSTALL_DIR:"*) ;;
  *) echo "  Add to PATH: export PATH=\"\$PATH:$INSTALL_DIR\"" ;;
esac
