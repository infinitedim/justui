$ErrorActionPreference = "Stop"

# Ensure TLS 1.2 is enabled for older PowerShell / .NET Framework versions
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12

$RepoPattern = '\A[A-Za-z0-9._-]+/[A-Za-z0-9._-]+\z'
$VersionPattern = '\Av?(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?(\+[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?\z'

function Test-ValidRepo {
    param([string]$Value)
    if (-not $Value -or $Value -notmatch $RepoPattern) {
        return $false
    }
    foreach ($seg in $Value.Split('/')) {
        if ($seg -eq '.' -or $seg -eq '..') {
            return $false
        }
    }
    return $true
}

function Test-ValidVersion {
    param([string]$Value)
    return ($Value -and ($Value -match $VersionPattern))
}

function Invoke-HttpsDownload {
    param(
        [string]$Uri,
        [string]$OutFile,
        [int]$MaxRedirects = 10
    )
    $currentUri = [System.Uri]$Uri
    for ($hop = 0; $hop -le $MaxRedirects; $hop++) {
        if ($currentUri.Scheme -ne 'https') {
            throw "Security check failed: Refusing non-HTTPS URI '$currentUri'."
        }
        $req = [System.Net.HttpWebRequest]::Create($currentUri)
        $req.AllowAutoRedirect = $false
        $req.Method = "GET"
        $req.UserAgent = "justui-cli"

        $resp = $null
        try {
            $resp = $req.GetResponse()
        } catch [System.Net.WebException] {
            if ($_.Exception.Response) {
                $resp = $_.Exception.Response
            } else {
                throw
            }
        }

        try {
            $status = [int]$resp.StatusCode
            if ($status -in @(301, 302, 303, 307, 308)) {
                $loc = $resp.GetResponseHeader("Location")
                if (-not $loc) {
                    throw "Error: Redirect response missing Location header from '$currentUri'."
                }
                $nextUri = New-Object System.Uri($currentUri, $loc)
                if ($nextUri.Scheme -ne 'https') {
                    throw "Security check failed: Refusing redirect to non-HTTPS URI '$nextUri'."
                }
                $currentUri = $nextUri
                continue
            }
            if ($status -lt 200 -or $status -ge 300) {
                throw "Error: Download from '$currentUri' failed with HTTP status $status."
            }
            if ($resp.ResponseUri -and $resp.ResponseUri.Scheme -ne 'https') {
                throw "Security check failed: Final response URI '$($resp.ResponseUri)' is not HTTPS."
            }
            $stream = $resp.GetResponseStream()
            $fs = [System.IO.File]::Create($OutFile)
            try {
                $stream.CopyTo($fs)
            } finally {
                $fs.Dispose()
                $stream.Dispose()
            }
            return
        } finally {
            $resp.Close()
        }
    }
    throw "Error: Too many redirects while downloading '$Uri'."
}

function Get-RedirectLocationTag {
    param(
        [string]$Location,
        [string]$ExpectedRepo
    )
    $expectedPrefix = "https://github.com/$ExpectedRepo/releases/tag/"
    $relativePrefix = "/$ExpectedRepo/releases/tag/"
    $raw = $null
    if ($Location -and $Location.StartsWith($expectedPrefix, [System.StringComparison]::Ordinal)) {
        $raw = $Location.Substring($expectedPrefix.Length)
    } elseif ($Location -and $Location.StartsWith($relativePrefix, [System.StringComparison]::Ordinal)) {
        $raw = $Location.Substring($relativePrefix.Length)
    } else {
        return $null
    }
    $raw = ($raw -split '[?#]', 2)[0]
    if ($raw.EndsWith('/')) {
        $raw = $raw.Substring(0, $raw.Length - 1)
    }
    if (Test-ValidVersion $raw) {
        return $raw
    }
    return $null
}

$Repo = if ($env:JUSTUI_REPO) { $env:JUSTUI_REPO } else { "infinitedim/justui" }
if (-not (Test-ValidRepo $Repo)) {
    throw "Error: Invalid JUSTUI_REPO value '$Repo'. Expected owner/repo."
}

$BinaryName = "justui.exe"
$InstallDir = if ($env:JUSTUI_INSTALL_DIR) { $env:JUSTUI_INSTALL_DIR } else { "$env:LOCALAPPDATA\justui\bin" }

$OsArch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
if ($OsArch -eq "Arm64") {
    throw "Error: Native Windows ARM64 (aarch64-pc-windows-msvc) binaries are not published yet. Download and run the x86_64-pc-windows-msvc release archive under Windows ARM64 emulation from https://github.com/$Repo/releases/latest."
}
$Arch = "x86_64"
$Target = "$Arch-pc-windows-msvc"

if ($env:JUSTUI_VERSION -and $env:JUSTUI_VERSION -ne "latest" -and -not (Test-ValidVersion $env:JUSTUI_VERSION)) {
    throw "Error: Invalid JUSTUI_VERSION value '$($env:JUSTUI_VERSION)'. Expected semver (e.g. v0.16.0)."
}

$Version = if ($env:JUSTUI_VERSION -and $env:JUSTUI_VERSION -ne "latest") { $env:JUSTUI_VERSION } else {
    $resolvedVersion = $null

    # 1. Primary: HttpWebRequest 302 redirect resolution (no API rate limit)
    foreach ($method in @("HEAD", "GET")) {
        try {
            $req = [System.Net.HttpWebRequest]::Create("https://github.com/$Repo/releases/latest")
            $req.AllowAutoRedirect = $false
            $req.Method = $method
            $req.UserAgent = "justui-cli"
            $resp = $req.GetResponse()
            $loc = $resp.GetResponseHeader("Location")
            $resp.Close()
            $candidate = Get-RedirectLocationTag -Location $loc -ExpectedRepo $Repo
            if ($candidate) {
                $resolvedVersion = $candidate
                break
            }
        } catch {
            # Fall through to next method or API strategies
        }
    }

    # 2. Fallback: Authenticated API if GITHUB_TOKEN is set (no redirects to prevent Authorization leak)
    if (-not $resolvedVersion -and $env:GITHUB_TOKEN) {
        try {
            $headers = @{
                "Authorization" = "Bearer $env:GITHUB_TOKEN"
                "User-Agent" = "justui-cli"
            }
            $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers -MaximumRedirection 0
            if ($rel.tag_name) {
                if (-not (Test-ValidVersion $rel.tag_name)) {
                    throw "Error: Release tag '$($rel.tag_name)' from GitHub API is not valid semver."
                }
                $resolvedVersion = $rel.tag_name
            }
        } catch {
            if ($_.Exception.Message -like "Error: Release tag*") {
                throw
            }
            # Fall through
        }
    }

    # 3. Last resort: Unauthenticated API
    if (-not $resolvedVersion) {
        try {
            $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ "User-Agent" = "justui-cli" } -MaximumRedirection 0
            if ($rel.tag_name) {
                if (-not (Test-ValidVersion $rel.tag_name)) {
                    throw "Error: Release tag '$($rel.tag_name)' from GitHub API is not valid semver."
                }
                $resolvedVersion = $rel.tag_name
            }
        } catch {
            if ($_.Exception.Message -like "Error: Release tag*") {
                throw
            }
            # Fall through
        }
    }

    $resolvedVersion
}

if ([string]::IsNullOrWhiteSpace($Version) -or $Version -eq "latest" -or -not (Test-ValidVersion $Version)) {
    throw "Error: Could not determine valid latest version for $Repo. Please specify version manually via `$env:JUSTUI_VERSION = 'vX.Y.Z'"
}

if (-not $Version.StartsWith("v")) {
    $Version = "v$Version"
}

$Archive = "justui-$Target.zip"
$Url = "https://github.com/$Repo/releases/download/$Version/$Archive"

Write-Host "Installing JustUI CLI $Version for $Target..."

$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ([System.Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $Tmp | Out-Null
$StagePath = $null

try {
    $ArchivePath = Join-Path $Tmp $Archive
    $ManifestPath = Join-Path $Tmp "SHA256SUMS"

    Invoke-HttpsDownload -Uri $Url -OutFile $ArchivePath

    $ManifestUrl = "https://github.com/$Repo/releases/download/$Version/SHA256SUMS"
    try {
        Invoke-HttpsDownload -Uri $ManifestUrl -OutFile $ManifestPath
    } catch {
        throw "Error: Failed to download checksum manifest (SHA256SUMS) from $ManifestUrl.`nIntegrity verification cannot be bypassed. Aborting installation."
    }

    $ManifestContent = Get-Content -Path $ManifestPath
    $EscapedArchive = [regex]::Escape($Archive)
    $MatchesFound = @()

    foreach ($line in $ManifestContent) {
        if ($line -match "^\s*(\S+)\s+[*]?([.]?[/\\])?$EscapedArchive\s*$") {
            $MatchesFound += $matches[1].ToLowerInvariant()
        }
    }

    if ($MatchesFound.Count -eq 0) {
        throw "Error: Archive `"$Archive`" not found in SHA256SUMS manifest. Aborting installation."
    }
    if ($MatchesFound.Count -gt 1) {
        throw "Error: Duplicate entries for `"$Archive`" in SHA256SUMS manifest. Aborting installation."
    }

    $ExpectedHash = $MatchesFound[0]
    if ($ExpectedHash -notmatch '\A[0-9a-f]{64}\z') {
        throw "Error: Invalid SHA-256 digest for `"$Archive`" in SHA256SUMS manifest. Aborting installation."
    }

    $ActualHash = (Get-FileHash -Path $ArchivePath -Algorithm SHA256).Hash.ToLowerInvariant()

    if ($ExpectedHash -ne $ActualHash) {
        throw "Security check failed: Checksum mismatch for downloaded archive `"$Archive`".`n  Expected: $ExpectedHash`n  Got:      $ActualHash`nThe download might be corrupted or tampered with. Aborting installation."
    }

    $ghCli = Get-Command gh -ErrorAction SilentlyContinue
    $ghLoggedIn = $false
    if ($ghCli) {
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'SilentlyContinue'
            & gh auth status *> $null
            $ghLoggedIn = ($LASTEXITCODE -eq 0)
        } catch {
            $ghLoggedIn = $false
        } finally {
            $ErrorActionPreference = $prevEap
        }
    }

    if ($ghCli -and $ghLoggedIn) {
        Write-Host "Verifying build provenance attestation with gh CLI..."
        & gh attestation verify $ArchivePath --repo $Repo
        if ($LASTEXITCODE -ne 0) {
            throw "Security check failed: Attestation verification failed for `"$Archive`".`nThe download might be tampered with. Aborting installation."
        }
        Write-Host "Attestation verified."
    } else {
        Write-Host "Attestation verification skipped (gh CLI not installed or logged in)."
    }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $MaxBinaryBytes = 134217728
    $zip = [System.IO.Compression.ZipFile]::OpenRead($ArchivePath)
    try {
        $matchedEntries = @()
        foreach ($entry in $zip.Entries) {
            $entryName = $entry.FullName
            if (-not $entryName -or $entryName.StartsWith('/') -or $entryName.StartsWith('\') -or $entryName.Contains(':')) {
                throw "Security check failed: Archive contains unsafe entry path '$entryName'."
            }
            $segments = $entryName -split '[/\\]'
            if ($segments -contains '..') {
                throw "Security check failed: Archive contains path traversal entry '$entryName'."
            }
            $normalized = $entryName.Replace('\', '/')
            if ($normalized.StartsWith('./')) {
                $normalized = $normalized.Substring(2)
            }
            if ($normalized -eq $BinaryName) {
                if ($entryName.EndsWith('/') -or $entryName.EndsWith('\')) {
                    throw "Security check failed: Archive entry '$entryName' is a directory."
                }
                $unixMode = ($entry.ExternalAttributes -shr 16) -band 0xF000
                if ($unixMode -eq 0xA000) {
                    throw "Security check failed: Archive entry '$entryName' is a symlink."
                }
                if ($entry.Length -le 0 -or $entry.Length -gt $MaxBinaryBytes) {
                    throw "Security check failed: Archive entry '$entryName' has invalid size ($($entry.Length) bytes)."
                }
                $matchedEntries += $entry
            }
        }
        if ($matchedEntries.Count -ne 1) {
            throw "Security check failed: Expected exactly one '$BinaryName' entry in archive (found $($matchedEntries.Count))."
        }

        New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
        $DestPath = Join-Path $InstallDir $BinaryName
        $UniqueSuffix = "$PID.$([System.Guid]::NewGuid().ToString('N'))"
        $StagePath = Join-Path $InstallDir ".$BinaryName.$UniqueSuffix.tmp"
        $OldPath = Join-Path $InstallDir "$BinaryName.$UniqueSuffix.old"

        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($matchedEntries[0], $StagePath, $true)
    } finally {
        $zip.Dispose()
    }

    if (Test-Path -LiteralPath $DestPath) {
        $destItem = Get-Item -LiteralPath $DestPath -Force
        if ($destItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            throw "Security check failed: Refusing to replace reparse point at '$DestPath'."
        }
        Move-Item -LiteralPath $DestPath -Destination $OldPath -Force
        try {
            Move-Item -LiteralPath $StagePath -Destination $DestPath -Force
            $StagePath = $null
        } catch {
            if (Test-Path -LiteralPath $OldPath) {
                Move-Item -LiteralPath $OldPath -Destination $DestPath -Force -ErrorAction SilentlyContinue
            }
            throw
        }
        Remove-Item -LiteralPath $OldPath -Force -ErrorAction SilentlyContinue
    } else {
        Move-Item -LiteralPath $StagePath -Destination $DestPath -Force
        $StagePath = $null
    }

    Write-Host "Installed to $DestPath"

    $CurrentPath = [System.Environment]::GetEnvironmentVariable("PATH", "User")
    $NormalizedInstall = $InstallDir.Trim().TrimEnd('\', '/')
    $AlreadyInPath = $false
    if ($CurrentPath) {
        foreach ($entry in ($CurrentPath -split ';')) {
            $trimmed = $entry.Trim().TrimEnd('\', '/')
            if ($trimmed -and [string]::Equals($trimmed, $NormalizedInstall, [System.StringComparison]::OrdinalIgnoreCase)) {
                $AlreadyInPath = $true
                break
            }
        }
    }
    if (-not $AlreadyInPath) {
        $NewPath = if ($CurrentPath) { "$CurrentPath;$InstallDir" } else { $InstallDir }
        [System.Environment]::SetEnvironmentVariable("PATH", $NewPath, "User")
        Write-Host "  Added $InstallDir to PATH (restart terminal to apply)"
    }
} finally {
    if ($StagePath -and (Test-Path -LiteralPath $StagePath)) {
        Remove-Item -LiteralPath $StagePath -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $Tmp) {
        Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
    }
}
