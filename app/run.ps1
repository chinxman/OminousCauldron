param([bool]$Preview,[string]$StopFile,[ValidateRange(0,100)][int]$DelayMultiplier = 0)
$env:FRIEND_STOP = $StopFile
$ErrorActionPreference = 'Stop'
# Selenium Manager emits UTF-8 JSON, including paths with non-ASCII usernames.
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$OutputEncoding = [Text.UTF8Encoding]::new($false)
Set-Location $PSScriptRoot
$delayFlags = @('--delay-multiplier',$DelayMultiplier)
$delayFile = Join-Path $PSScriptRoot 'action-delay-ms.txt'
if (Test-Path -LiteralPath $delayFile -PathType Leaf) {
    $baseDelayMs = 0
    $delayText = ([string](Get-Content -Raw -LiteralPath $delayFile)).Trim()
    if ($delayText -notmatch '^[0-9]+$' -or ![int]::TryParse($delayText, [ref]$baseDelayMs)) {
        throw 'Enter a non-negative whole number of milliseconds in app\action-delay-ms.txt.'
    }
    if ([long]$baseDelayMs * $DelayMultiplier -gt [int]::MaxValue) {
        throw 'The base action delay times the multiplier exceeds the timer limit.'
    }
    $delayFlags += '--delay',$baseDelayMs
}
$urlFile = Join-Path $PSScriptRoot 'ninjaone-url.txt'
$configuredOrigin = $null
$edgeStartPage = 'about:blank'
if (Test-Path -LiteralPath $urlFile -PathType Leaf) {
    $ninjaOneUrl = $null
    $urlText = (Get-Content -Raw -LiteralPath $urlFile).Trim()
    if (![uri]::TryCreate($urlText, [UriKind]::Absolute, [ref]$ninjaOneUrl) -or $ninjaOneUrl.Scheme -ne 'https' -or $ninjaOneUrl.UserInfo) {
        throw 'Enter an HTTPS NinjaOne sign-in URL in app\ninjaone-url.txt.'
    }
    $configuredOrigin = $ninjaOneUrl.GetLeftPart([UriPartial]::Authority)
    $edgeStartPage = $configuredOrigin
}
$bun = $env:FRIEND_BUN_EXE
if (!$bun -or !(Test-Path -LiteralPath $bun -PathType Leaf)) { throw 'Open the app with Start.cmd to set up Bun.' }
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe","$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe","$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (!$edge) { throw 'Install Microsoft Edge first.' }
$data = Join-Path $env:LOCALAPPDATA 'FriendPatchConsole'
$profile = Join-Path $data 'Edge'
$session = Join-Path $data ([guid]::NewGuid().ToString())
$null = New-Item -ItemType Directory -Path $data -Force
$lock = [IO.File]::Open((Join-Path $data 'run.lock'),'OpenOrCreate','ReadWrite','None')
try {
    $null = New-Item -ItemType Directory -Path $session -Force
    $portFile = Join-Path $profile 'DevToolsActivePort'
    $port = $null
    if (Test-Path $portFile) {
        $old = Get-Content $portFile
        try {
            $info = Invoke-RestMethod "http://127.0.0.1:$($old[0])/json/version" -TimeoutSec 1
            if (([uri]$info.webSocketDebuggerUrl).AbsolutePath -eq $old[1]) { $port = $old[0] }
        } catch {}
    }
    if (!$port) {
        Start-Process $edge -ArgumentList @('--remote-debugging-port=0', ('--user-data-dir="' + $profile + '"'), $edgeStartPage)
        for ($i=0; $i -lt 60; $i++) {
            if (Test-Path -LiteralPath $StopFile) { throw 'Stopped by user.' }
            Start-Sleep -Milliseconds 500
            if (Test-Path $portFile) {
                $lines = Get-Content $portFile
                try {
                    $info = Invoke-RestMethod "http://127.0.0.1:$($lines[0])/json/version" -TimeoutSec 1
                    if (([uri]$info.webSocketDebuggerUrl).AbsolutePath -eq $lines[1]) { $port=$lines[0]; break }
                } catch {}
            }
        }
    }
    if (!$port) { throw 'Unable to connect to the patching Edge window.' }
    'Waiting for the NinjaOne Devices page in Edge...'
    $devicesOrigin = $null
    while (!$devicesOrigin) {
        if (Test-Path -LiteralPath $StopFile) { throw 'Stopped by user.' }
        foreach ($tab in (Invoke-RestMethod "http://127.0.0.1:$port/json/list" -TimeoutSec 2)) {
            if ($tab.type -ne 'page') { continue }
            $tabUrl = $null
            if (![uri]::TryCreate($tab.url, [UriKind]::Absolute, [ref]$tabUrl) -or
                $tabUrl.Scheme -ne 'https' -or $tabUrl.Fragment -cne '#/deviceSearch') { continue }
            $origin = $tabUrl.GetLeftPart([UriPartial]::Authority)
            if ($configuredOrigin -and $origin -ne $configuredOrigin) { continue }
            if (!$configuredOrigin -and $tabUrl.Host -notlike '*.rmmservice.com') { continue }
            $devicesOrigin = $origin
            break
        }
        if (!$devicesOrigin) { Start-Sleep -Milliseconds 500 }
    }
    $env:NINJAONE_ORIGIN = $devicesOrigin
    'Set your device filters, then click Start.'
    while (!(Test-Path -LiteralPath "$StopFile.start")) {
        if (Test-Path -LiteralPath $StopFile) { throw 'Stopped by user.' }
        Start-Sleep -Milliseconds 200
    }
    if (Test-Path -LiteralPath $StopFile) { throw 'Stopped by user.' }
    'Checking the Edge driver...'
    $manager = Join-Path $PSScriptRoot 'node_modules\selenium-webdriver\bin\windows\selenium-manager.exe'
    if (!(Test-Path -LiteralPath $manager -PathType Leaf)) { throw 'Close the app and run Start.cmd again to repair dependencies.' }
    $env:SE_CACHE_PATH = Join-Path $data 'drivers'
    $managerOutput = Join-Path $session 'driver.json'
    $managerArgs = @('--browser','MicrosoftEdge','--browser-path',('"' + $edge + '"'),'--cache-path',('"' + $env:SE_CACHE_PATH + '"'),'--avoid-stats','--output','json')
    $setup = Start-Process -FilePath $manager -ArgumentList $managerArgs -WindowStyle Hidden -RedirectStandardOutput $managerOutput -PassThru
    try {
        while (!$setup.WaitForExit(150)) {
            if (Test-Path -LiteralPath $StopFile) {
                if (!$setup.HasExited) { $setup.Kill() }
                throw 'Stopped by user.'
            }
        }
        if ($setup.ExitCode) { throw 'Driver setup failed. Check internet access and retry.' }
        $json = [IO.File]::ReadAllText($managerOutput, [Text.Encoding]::UTF8)
    } finally { $setup.Dispose() }
    $env:EDGE_DRIVER_PATH = ($json | ConvertFrom-Json).result.driver_path
    if (!$env:EDGE_DRIVER_PATH -or !(Test-Path -LiteralPath $env:EDGE_DRIVER_PATH -PathType Leaf)) {
        throw 'The Edge driver could not be found after setup. Check internet access and try again.'
    }
    # Pass an ASCII-only environment value so Windows account names survive the
    # PowerShell-to-Bun boundary without depending on a console code page.
    $env:FRIEND_DRIVER_PATH_BASE64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($env:EDGE_DRIVER_PATH))
    'Driver path prepared (Unicode support v2).'
    $env:FRIEND_SCOPE = Join-Path $session 'scope.json'
    $env:PATCH_RETRY_LEDGER = Join-Path $session 'retry.json'
    [IO.File]::WriteAllText($env:PATCH_RETRY_LEDGER,'[]')
    Set-Location $data
    $reviewCount = 0
    foreach ($pass in 'os','software','unfiltered') {
        if (Test-Path -LiteralPath $StopFile) { throw "Stopped by user." }
        "Pass: $pass"
        $flags = @('--port',$port) + $delayFlags
        if ($pass -eq 'unfiltered') { $flags += '--unfiltered' } else { $flags += '--patches',$pass }
        if (!$Preview) { $flags += '--apply' }
        for ($attempt = 1; $attempt -le 3; $attempt++) {
            $env:FRIEND_PASS_ATTEMPT = [string]$attempt
            if (Test-Path -LiteralPath $StopFile) { throw 'Stopped by user.' }
            # Windows PowerShell jobs can surface native stderr as PowerShell errors.
            # Let the worker finish writing its report and use its exit code for retries.
            try {
                $ErrorActionPreference = 'Continue'
                & $bun "$PSScriptRoot\approve-patches.ts" @flags 2>&1 | ForEach-Object {
                    if ("$_" -like 'Skipped for review:*') { $reviewCount++ }
                    "$_"
                }
                $result = $LASTEXITCODE
            } finally { $ErrorActionPreference = 'Stop' }
            if (Test-Path -LiteralPath $StopFile) { throw 'Stopped by user.' }
            if ($result -eq 0) { break }
            if ($result -ne 75) { throw "$pass stopped. Review the log and reports." }
            if ($attempt -eq 3) { throw "$pass stopped after three patch dialog mismatches. Review the latest report." }
            "Patch dialog mismatch. Retrying the $pass pass (attempt $($attempt + 1) of 3)."
        }
    }
    if ($reviewCount) { "All three passes finished with skipped patches. Check Dossier for details." }
    else { 'All three passes finished.' }
} finally {
    if (Test-Path -LiteralPath $session) { Remove-Item -LiteralPath $session -Recurse -Force -ErrorAction SilentlyContinue }
    $lock.Dispose()
}
