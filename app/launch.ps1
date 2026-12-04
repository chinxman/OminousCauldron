$ErrorActionPreference = 'Stop'

function Get-Sha256([string]$Path) {
    $stream = [IO.File]::OpenRead((Resolve-Path -LiteralPath $Path).Path)
    try {
        $sha = [Security.Cryptography.SHA256]::Create()
        try { [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','') }
        finally { $sha.Dispose() }
    } finally { $stream.Dispose() }
}

# Update the version and archive checksum together using the official Bun release.
$bunVersion = '1.4.5'
$archiveHash = '3c081c73865e7a3453a9d514cc2ba3d699880621bcf67bb17241ff5194cb1d4b'
$runtimeDir = Join-Path $env:LOCALAPPDATA 'FriendPatchConsole\runtime'
$bun = Join-Path $runtimeDir "bun-$bunVersion-$($archiveHash.Substring(0,12)).exe"
try {
    $null = New-Item -ItemType Directory -Path $runtimeDir -Force
    $setupLock = [IO.File]::Open((Join-Path $runtimeDir 'setup.lock'),'OpenOrCreate','ReadWrite','None')
    try {
        if (!(Test-Path -LiteralPath $bun -PathType Leaf)) {
            Write-Host "Downloading Bun $bunVersion..."
            $zip = Join-Path $runtimeDir 'bun-download.zip'
            $stagedBun = Join-Path $runtimeDir 'bun-download.exe'
            try {
                $url = "https://github.com/oven-sh/bun/releases/download/bun-v$bunVersion/bun-windows-x64-baseline.zip"
                & curl.exe --fail --location --silent --show-error --connect-timeout 15 --max-time 120 --output $zip $url
                if ($LASTEXITCODE) { throw "Could not download Bun (curl exit $LASTEXITCODE)." }
                if ((Get-Sha256 $zip) -ne $archiveHash) {
                    throw 'The Bun download failed its SHA-256 verification.'
                }
                Add-Type -AssemblyName System.IO.Compression.FileSystem
                $archive = [IO.Compression.ZipFile]::OpenRead($zip)
                try {
                    $entry = $archive.GetEntry('bun-windows-x64-baseline/bun.exe')
                    if (!$entry) { throw 'The Bun archive is missing bun.exe.' }
                    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$stagedBun,$true)
                } finally { $archive.Dispose() }
                Move-Item -LiteralPath $stagedBun -Destination $bun
            } finally {
                Remove-Item -LiteralPath $zip,$stagedBun -ErrorAction SilentlyContinue
            }
        }

        Set-Location -LiteralPath $PSScriptRoot
        $lockHash = Get-Sha256 'bun.lock'
        $manifestHash = Get-Sha256 'package.json'
        $expected = "$bunVersion $archiveHash $lockHash $manifestHash"
        $stamp = 'node_modules\.installed-with'
        $driverHelper = 'node_modules\selenium-webdriver\bin\windows\selenium-manager.exe'
        $selenium = 'node_modules\selenium-webdriver\index.js'
        if (!(Test-Path -LiteralPath $stamp -PathType Leaf) -or
            (Get-Content -Raw -LiteralPath $stamp).Trim() -ne $expected -or
            !(Test-Path -LiteralPath $driverHelper -PathType Leaf) -or
            !(Test-Path -LiteralPath $selenium -PathType Leaf)) {
            Write-Host 'Installing app dependencies...'
            if (Test-Path -LiteralPath $stamp) { Remove-Item -LiteralPath $stamp }
            & $bun install --frozen-lockfile --force
            if ($LASTEXITCODE) { throw "Bun dependency installation failed (exit $LASTEXITCODE)." }
            if (!(Test-Path -LiteralPath $driverHelper -PathType Leaf) -or !(Test-Path -LiteralPath $selenium -PathType Leaf)) {
                throw 'The dependency install did not produce the Selenium files the app needs.'
            }
            Set-Content -LiteralPath $stamp -Value $expected -Encoding Ascii
        }
        $null = [IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot 'reports'))
    } finally { $setupLock.Dispose() }

    $env:FRIEND_BUN_EXE = $bun
    $window = Join-Path $PSScriptRoot 'window.ps1'
    Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WindowStyle Hidden -ArgumentList @(
        '-NoProfile','-STA','-ExecutionPolicy','Bypass','-File',('"' + $window + '"')
    )
} catch {
    [Console]::Error.WriteLine("App setup failed. $($_.Exception.Message)")
    exit 1
}
