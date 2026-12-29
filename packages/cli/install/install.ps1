$ErrorActionPreference = "Stop"

# Ensure TLS 1.2 is enabled for older PowerShell / .NET Framework versions
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12

$Repo = if ($env:JUSTUI_REPO) { $env:JUSTUI_REPO } else { "infinitedim/justui" }
$BinaryName = "justui.exe"
$InstallDir = if ($env:JUSTUI_INSTALL_DIR) { $env:JUSTUI_INSTALL_DIR } else { "$env:LOCALAPPDATA\justui\bin" }

$OsArch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
if ($OsArch -eq "Arm64") {
    throw "Error: Native Windows ARM64 (aarch64-pc-windows-msvc) binaries are not published yet. Download and run the x86_64-pc-windows-msvc release archive under Windows ARM64 emulation from https://github.com/$Repo/releases/latest."
}
$Arch = "x86_64"
$Target = "$Arch-pc-windows-msvc"

$Version = if ($env:JUSTUI_VERSION) { $env:JUSTUI_VERSION } else {
    $resolvedVersion = $null

    # 1. Primary: HttpWebRequest 302 redirect resolution (no API rate limit)
    try {
        $req = [System.Net.HttpWebRequest]::Create("https://github.com/$Repo/releases/latest")
        $req.AllowAutoRedirect = $false
        $req.Method = "HEAD"
        $req.UserAgent = "justui-cli"
        $resp = $req.GetResponse()
        $loc = $resp.GetResponseHeader("Location")
        $resp.Close()
        if ($loc -and $loc -match "/tag/([^/?#]+)") {
            $resolvedVersion = $matches[1]
        } elseif ($loc -and $loc.Contains('/')) {
            $resolvedVersion = $loc.Substring($loc.LastIndexOf('/') + 1).Trim().Trim('/')
        }
    } catch {
        try {
            $req = [System.Net.HttpWebRequest]::Create("https://github.com/$Repo/releases/latest")
            $req.AllowAutoRedirect = $false
            $req.Method = "GET"
            $req.UserAgent = "justui-cli"
            $resp = $req.GetResponse()
            $loc = $resp.GetResponseHeader("Location")
            $resp.Close()
            if ($loc -and $loc -match "/tag/([^/?#]+)") {
                $resolvedVersion = $matches[1]
            } elseif ($loc -and $loc.Contains('/')) {
                $resolvedVersion = $loc.Substring($loc.LastIndexOf('/') + 1).Trim().Trim('/')
            }
        } catch {
            # Fall through to API strategies
        }
    }

    # 2. Fallback: Authenticated API if GITHUB_TOKEN is set
    if (-not $resolvedVersion -and $env:GITHUB_TOKEN) {
        try {
            $headers = @{
                "Authorization" = "Bearer $env:GITHUB_TOKEN"
                "User-Agent" = "justui-cli"
            }
            $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers
            $resolvedVersion = $rel.tag_name
        } catch {
            # Fall through
        }
    }

    # 3. Last resort: Unauthenticated API
    if (-not $resolvedVersion) {
        try {
            $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ "User-Agent" = "justui-cli" }
            $resolvedVersion = $rel.tag_name
        } catch {
            # Fall through
        }
    }

    $resolvedVersion
}

if ([string]::IsNullOrWhiteSpace($Version) -or $Version -eq "latest") {
    throw "Error: Could not determine latest version for $Repo. Please specify version manually via `$env:JUSTUI_VERSION = 'vX.Y.Z'"
}

if (-not $Version.StartsWith("v")) {
    $Version = "v$Version"
}

$Archive = "justui-$Target.zip"
$Url = "https://github.com/$Repo/releases/download/$Version/$Archive"

Write-Host "Installing JustUI CLI $Version for $Target..."

$Tmp = [System.IO.Path]::GetTempPath() + [System.Guid]::NewGuid().ToString()
New-Item -ItemType Directory -Path $Tmp | Out-Null

try {
    Invoke-WebRequest -Uri $Url -OutFile "$Tmp\$Archive" -UseBasicParsing

    $ManifestUrl = "https://github.com/$Repo/releases/download/$Version/SHA256SUMS"
    try {
        Invoke-WebRequest -Uri $ManifestUrl -OutFile "$Tmp\SHA256SUMS" -UseBasicParsing
    } catch {
        throw "Error: Failed to download checksum manifest (SHA256SUMS) from $ManifestUrl.`nIntegrity verification cannot be bypassed. Aborting installation."
    }

    $ManifestContent = Get-Content -Path "$Tmp\SHA256SUMS"
    $EscapedArchive = [regex]::Escape($Archive)
    $ExpectedHash = $null

    foreach ($line in $ManifestContent) {
        if ($line -match "^\s*([0-9a-fA-F]{64})\s+[*]?([.]?[/\\])?$EscapedArchive\s*$") {
            $ExpectedHash = $matches[1].ToLowerInvariant()
            break
        }
    }

    if (-not $ExpectedHash) {
        throw "Error: Archive `"$Archive`" not found in SHA256SUMS manifest. Aborting installation."
    }

    $ActualHash = (Get-FileHash -Path "$Tmp\$Archive" -Algorithm SHA256).Hash.ToLowerInvariant()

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
        & gh attestation verify "$Tmp\$Archive" --repo "$Repo"
        if ($LASTEXITCODE -ne 0) {
            throw "Security check failed: Attestation verification failed for `"$Archive`".`nThe download might be tampered with. Aborting installation."
        }
        Write-Host "Attestation verified."
    } else {
        Write-Host "Attestation verification skipped (gh CLI not installed or logged in)."
    }

    Expand-Archive "$Tmp\$Archive" -DestinationPath $Tmp -Force

    New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
    Copy-Item "$Tmp\$BinaryName" "$InstallDir\$BinaryName" -Force

    Write-Host "Installed to $InstallDir\$BinaryName"

    $CurrentPath = [System.Environment]::GetEnvironmentVariable("PATH", "User")
    if ($CurrentPath -notlike "*$InstallDir*") {
        $NewPath = if ($CurrentPath) { "$CurrentPath;$InstallDir" } else { $InstallDir }
        [System.Environment]::SetEnvironmentVariable("PATH", $NewPath, "User")
        Write-Host "  Added $InstallDir to PATH (restart terminal to apply)"
    }
} finally {
    Remove-Item -Recurse -Force $Tmp
}
