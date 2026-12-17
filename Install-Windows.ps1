param([string]$InstallDir = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$repoUrl = 'https://github.com/chinxman/OminousCauldron.git'
$staging = $null
try {
    $InstallDir = (Resolve-Path -LiteralPath $InstallDir).Path
    if (!(Test-Path -LiteralPath (Join-Path $InstallDir 'Start.cmd') -PathType Leaf) -or
        !(Test-Path -LiteralPath (Join-Path $InstallDir 'app') -PathType Container)) {
        throw "This is not an app folder: $InstallDir. Run the updater from the folder containing Start.cmd."
    }
    if (Test-Path -LiteralPath (Join-Path $InstallDir '.git')) {
        if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) { throw 'Git for Windows is required to update this checkout.' }
        $changes = & git.exe -C $InstallDir status --porcelain 2>&1
        if ($LASTEXITCODE) { throw "Could not check the installation: $($changes -join ' ')" }
        if ($changes) { throw 'The installation has local changes. Save or commit them before updating.' }
        $remote = & git.exe -C $InstallDir remote get-url origin 2>&1
        if ($LASTEXITCODE -or $remote -ne $repoUrl) { throw 'The installation has an unexpected Git remote.' }
        $branch = & git.exe -C $InstallDir branch --show-current 2>&1
        if ($LASTEXITCODE -or $branch -ne 'main') { throw 'The installation is not on the main branch.' }
        Write-Host 'Checking for updates...'
        & git.exe -C $InstallDir pull --ff-only origin main
        if ($LASTEXITCODE) { throw 'Update failed. Check the Git message above and try again.' }
    } else {
        Write-Host 'Downloading the latest app files...'
        $staging = Join-Path $env:TEMP ('friend-patch-update-' + [guid]::NewGuid().ToString())
        $null = New-Item -ItemType Directory -Path $staging
        $archive = Join-Path $staging 'update.zip'
        Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/chinxman/OminousCauldron/archive/refs/heads/main.zip' -OutFile $archive
        Expand-Archive -LiteralPath $archive -DestinationPath $staging
        $source = Join-Path $staging 'OminousCauldron-main'
        if (!(Test-Path -LiteralPath (Join-Path $source 'Start.cmd') -PathType Leaf) -or
            !(Test-Path -LiteralPath (Join-Path $source 'app\launch.ps1') -PathType Leaf)) {
            throw 'The downloaded update is incomplete.'
        }
        Write-Host 'Updating the app in this folder...'
        foreach ($file in Get-ChildItem -LiteralPath $source -File -Recurse -Force) {
            $relative = $file.FullName.Substring($source.Length).TrimStart('\')
            $destination = Join-Path $InstallDir $relative
            $null = New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force
            Copy-Item -LiteralPath $file.FullName -Destination $destination -Force
        }
    }
    Write-Host 'Opening Friend Patch Console...'
    & (Join-Path $InstallDir 'Start.cmd')
    if ($LASTEXITCODE) { throw 'App setup failed. Check the startup message above.' }
} catch {
    Write-Error $_
    exit 1
} finally {
    if ($staging -and (Test-Path -LiteralPath $staging)) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
}
