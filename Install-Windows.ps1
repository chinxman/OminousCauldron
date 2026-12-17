$ErrorActionPreference = 'Stop'
$repoUrl = 'https://github.com/chinxman/OminousCauldron.git'
$installDir = Join-Path $env:LOCALAPPDATA 'FriendPatchConsole\checkout'
try {
    if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) {
        throw 'Git for Windows is required. Install Git, reopen PowerShell, and try again.'
    }
    if (Test-Path -LiteralPath $installDir) {
        if (!(Test-Path -LiteralPath (Join-Path $installDir '.git'))) {
            throw "The install folder already exists but is not a Git checkout: $installDir"
        }
        $changes = & git.exe -C $installDir status --porcelain 2>&1
        if ($LASTEXITCODE) { throw "Could not check the installation: $($changes -join ' ')" }
        if ($changes) { throw "The installation has local changes. Save or commit them before updating: $installDir" }
        $remote = & git.exe -C $installDir remote get-url origin 2>&1
        if ($LASTEXITCODE -or $remote -ne $repoUrl) { throw "The installation has an unexpected Git remote: $installDir" }
        $branch = & git.exe -C $installDir branch --show-current 2>&1
        if ($LASTEXITCODE -or $branch -ne 'main') { throw "The installation is not on the main branch: $installDir" }
        Write-Host 'Checking for updates...'
        & git.exe -C $installDir pull --ff-only origin main
        if ($LASTEXITCODE) { throw 'Update failed. Check the Git message above and try again.' }
    } else {
        Write-Host 'Downloading Friend Patch Console...'
        $null = New-Item -ItemType Directory -Path (Split-Path -Parent $installDir) -Force
        & git.exe clone --branch main $repoUrl $installDir
        if ($LASTEXITCODE) { throw "Download failed. Check the Git message above. If needed, remove the incomplete folder: $installDir" }
    }
    Write-Host 'Opening Friend Patch Console...'
    & (Join-Path $installDir 'Start.cmd')
    if ($LASTEXITCODE) { throw 'App setup failed. Check the startup message above.' }
} catch {
    Write-Error $_
    exit 1
}
